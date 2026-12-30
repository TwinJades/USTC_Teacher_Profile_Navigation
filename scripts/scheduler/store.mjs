import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,watch} from 'node:fs';
import {join} from 'node:path';
import config from '../../config/scheduler.json' with {type:'json'};

export const capacity=config.slots;
export function scheduler(dir='.task-work/scheduler',{slots=capacity,now=Date.now,lease=config.leaseMinutes*60000}={}){
  if(!Number.isSafeInteger(slots)||slots<1||!Number.isSafeInteger(lease)||lease<1)throw Error('invalid capacity or lease');
  mkdirSync(dir,{recursive:true});
  const db=new DatabaseSync(join(dir,'state.sqlite'));
  db.exec(`PRAGMA busy_timeout=10000; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, priority INTEGER, payload TEXT, state TEXT, token TEXT UNIQUE, expires INTEGER);
    CREATE TABLE IF NOT EXISTS roles(job TEXT REFERENCES jobs(id) ON DELETE CASCADE, role TEXT, state TEXT, PRIMARY KEY(job,role));
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,kind TEXT, job TEXT, sent INTEGER DEFAULT 0, UNIQUE(kind,job));`);
  const query=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args).changes;
  const signal=()=>writeFileSync(join(dir,'wake'),String(now()));
  function tx(fn){
    db.exec('BEGIN IMMEDIATE');
    let value,changed;
    try{
      const before=db.prepare('SELECT total_changes() n').get().n;
      for(const {id} of query("SELECT id FROM jobs WHERE state='leased' AND expires<=?",now())){
        run("UPDATE jobs SET state='blocked',token=NULL,expires=NULL WHERE id=?",id);
        run("INSERT OR IGNORE INTO events(kind,job) VALUES('expired',?)",id);
      }
      value=fn();changed=db.prepare('SELECT total_changes() n').get().n!==before;
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e;}
    if(changed)signal();return value;
  }
  function status(){
    const counts=Object.fromEntries(query('SELECT state,count(*) n FROM jobs GROUP BY state').map(x=>[x.state,x.n]));
    const usage=Object.fromEntries(query("SELECT r.state,count(*) n FROM roles r JOIN jobs j ON j.id=r.job WHERE j.state='leased' GROUP BY r.state").map(x=>[x.state,x.n]));
    const active=usage.active??0,reserved=usage.reserved??0;
    return {slots,active,reserved,free:Math.max(0,slots-active-reserved),counts};
  }
  function enqueue(items){return tx(()=>{
    for(const item of items){
      const {id,roles,priority=1}=item;
      if(!id||!Array.isArray(roles)||!roles.length||roles.length>slots||new Set(roles).size!==roles.length)throw Error('invalid job');
      if(run("INSERT OR IGNORE INTO jobs(id,priority,payload,state) VALUES(?,?,?,'pending')",id,priority,JSON.stringify(item)))
        for(const role of roles)run("INSERT INTO roles VALUES(?,?,'reserved')",id,role);
    }
    return status();
  });}
  function claim(){return tx(()=>{
    let {free}=status();const tasks=[];
    if(free)for(const row of query("SELECT id,payload FROM jobs WHERE state='pending' ORDER BY priority,rowid")){
      const item=JSON.parse(row.payload);
      if(item.roles.length>free)continue;
      const token=randomUUID();
      run("UPDATE jobs SET state='leased',token=?,expires=? WHERE id=?",token,now()+lease,row.id);
      tasks.push({...item,token});free-=item.roles.length;
      if(!free)break;
    }
    const events=query('SELECT kind,job FROM events WHERE sent=0');
    if(events.length)run('UPDATE events SET sent=1 WHERE sent=0');
    const state=status();
    return {...state,tasks,events,finished:!state.counts.pending&&!state.counts.leased};
  });}
  function change(action,token,role){return tx(()=>{
    const [job]=query("SELECT id FROM jobs WHERE token=? AND state='leased'",token);
    if(!job)return false;
    const id=job.id;
    if(action==='heartbeat')return !!run('UPDATE jobs SET expires=? WHERE id=?',now()+lease,id);
    if(action==='block'){
      run("UPDATE jobs SET state='blocked',token=NULL,expires=NULL WHERE id=?",id);
      run("INSERT OR IGNORE INTO events(kind,job) VALUES('blocked',?)",id);return true;
    }
    if(!['start','release'].includes(action))throw Error('unknown event');
    const states=action==='start'?['reserved','active']:['active','released'];
    if(!run('UPDATE roles SET state=? WHERE job=? AND role=? AND state=?',states[1],id,role,states[0]))return false;
    run('UPDATE jobs SET expires=? WHERE id=?',now()+lease,id);
    if(!query("SELECT 1 FROM roles WHERE job=? AND state!='released' LIMIT 1",id).length){
      run("UPDATE jobs SET state='done',expires=NULL WHERE id=?",id);
      run("INSERT OR IGNORE INTO events(kind,job) VALUES('completed',?)",id);
    }
    return true;
  });}
  function retry(id){return tx(()=>{
    if(!run("UPDATE jobs SET state='pending' WHERE id=? AND state='blocked'",id))return false;
    run("UPDATE roles SET state='reserved' WHERE job=?",id);run('DELETE FROM events WHERE job=?',id);return true;
  });}
  async function wait(){
    for(;;){
      let notify;
      const signalReceived=new Promise(resolve=>{notify=resolve;});
      const watcher=watch(dir,(_,name)=>{if(!name||name==='wake')notify();});
      watcher.on('error',notify);
      let timer;
      try{
        const result=claim();
        if(result.tasks.length||result.events.length||result.finished)return result;
        const at=query("SELECT min(expires) at FROM jobs WHERE state='leased'")[0].at;
        timer=setTimeout(notify,Math.max(1,Math.min(2147483647,at-now())));
        const error=await signalReceived;if(error)throw error;
      }finally{clearTimeout(timer);watcher.close();}
    }
  }
  function resume(){return tx(()=>query("SELECT id,token,expires,payload FROM jobs WHERE state='leased'").map(({id,token,expires,payload})=>({id,token,expires,task:JSON.parse(payload),roles:query('SELECT role,state FROM roles WHERE job=?',id)})));}
  return {enqueue,claim,wait,change,retry,resume,status:()=>tx(status),close:()=>db.close()};
}
