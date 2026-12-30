import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {scheduler,capacity} from '../scripts/scheduler/store.mjs';
async function fixture(t,opts){
  await mkdir('.task-work',{recursive:true});const dir=await mkdtemp('.task-work/test-slots-');
  const db=scheduler(dir,opts);t.after(async()=>{db.close();await rm(dir,{recursive:true,force:true})});
  const cli=async(...args)=>JSON.parse((await promisify(execFile)(process.execPath,['scripts/scheduler/cli.mjs',...args],{env:{...process.env,SCHEDULER_DIR:dir},timeout:5000})).stdout);
  return {db,cli};
}
test('two simultaneous owners cannot double-book; releasing only authors wakes one waiting owner',async t=>{
  const {db,cli}=await fixture(t);const roles=['lead','k','m','q'];
  const jobs=Array.from({length:6},(_,i)=>({id:'t'+i,roles}));db.enqueue(jobs);db.enqueue(jobs);
  const tasks=(await Promise.all([cli('claim'),cli('claim')])).flatMap(x=>x.tasks);
  assert.equal(tasks.length,Math.floor(capacity/4));assert.equal(new Set(tasks.map(x=>x.id)).size,tasks.length);
  const {token}=tasks[0];for(const role of roles)db.change('start',token,role);
  assert.equal(db.change('release',token,'k'),true);assert.equal(db.change('release',token,'k'),false);
  db.change('release',token,'m');assert.equal(db.claim().tasks.length,0);
  const waiting=db.wait();await cli('release',token,'q');const ready=await waiting;
  assert.equal(ready.tasks.length,1);assert.equal(ready.active,1);assert.equal(ready.free,0);
  assert.equal(db.claim().tasks.length,0);db.change('release',token,'lead');assert.equal(db.claim().events.length,1);assert.equal(db.claim().events.length,0);
});
test('expired worker cannot mutate a reassigned task',async t=>{
 let clock=0;const {db}=await fixture(t,{slots:1,lease:10,now:()=>clock});db.enqueue([{id:'a',roles:['lead']}]);
 const [first]=db.claim().tasks;clock=8;db.change('heartbeat',first.token);clock=14;assert.equal(db.resume().length,1);
 clock=19;assert.equal(db.claim().events[0].kind,'expired');db.retry('a');const [second]=db.claim().tasks;
 assert.notEqual(first.token,second.token);assert.equal(db.change('start',first.token,'lead'),false);assert.equal(db.status().reserved,1);
});
