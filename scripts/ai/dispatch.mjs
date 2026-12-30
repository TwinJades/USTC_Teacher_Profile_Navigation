import {readdir,open,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {read,save} from '../lib/store.mjs';
import config from '../../config/scheduler.json' with {type:'json'};

// Only the first line is a routing command. Never inspect the editor's reasoning or the article.
export function decisionLine(line){
  const command=line.replace(/[#*：:]/g,'').trim();
  if(command==='通过')return {action:'publish'};
  const repair=/^退修(?:\s+(author-[123]))?$/.exec(command);
  if(!repair)throw Error('审核者需在首行给出通过或退修决定');
  return {action:'repair',role:repair[1]??'author-1'};
}
async function route(file){
  const handle=await open(file,'r');
  try{
    const bytes=Buffer.alloc(128);
    const {bytesRead}=await handle.read(bytes);
    return decisionLine(bytes.toString('utf8',0,bytesRead).split('\n',1)[0]);
  }finally{await handle.close();}
}

export async function assignments(items,{flat=false,limit,occupied=0,active=[],dir='.task-work/direct'}={}){
  const slots=config.slots;
  const busy=new Set(active);
  const used=Number(occupied),cap=Number(limit??slots);
  if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(cap)||cap<0)throw Error('槽位数须为非负整数');
  const count=Math.max(0,Math.min(cap,slots-Math.max(used,busy.size)));
  const files=new Set(await readdir(dir).catch(e=>{if(e.code!=='ENOENT')return [];throw e;}));
  const reviewers=[],repairs=[],authors=[];
  for(const {teacher_id:id,name,action,summary_exists,snapshot_hash} of items){
    if(busy.has(id)||!count)continue;
    const task={teacher_id:id,name,action};
    const result=`${id}.result.md`,stateFile=`${id}.round.json`;
    const job=files.has(`${id}.job.json`)?await read(join(dir,`${id}.job.json`)):null;
    if(job&&(files.has(`${id}.published.md`) || (snapshot_hash && snapshot_hash!==job.fingerprint))){
      if(!flat)authors.push({...task,role:'teacher-lead',cost:summary_exists?2:4});
      else for(const role of summary_exists?['author-1']:['author-1','author-2','author-3'])authors.push({...task,role,output:`${id}.${role}.md`});
      continue;
    }
    const roles=(job?.update??summary_exists)?['author-1']:['author-1','author-2','author-3'];
    const state=files.has(stateFile)?await read(join(dir,stateFile)):{round:0,drafts:Object.fromEntries(roles.map(role=>[role,`${id}.${role}.md`]))};
    if(files.has(result)){
      const decision=await route(join(dir,result));
      if(decision.action==='publish')continue;
      if(!roles.includes(decision.role))throw Error(`${id} 本轮没有 ${decision.role}`);
      // Write the next assignment first. A crash before rename reuses the same round.
      if(!state.feedback||files.has(state.feedback)){
        state.round++;
        state.role=decision.role;
        state.previous=state.drafts[state.role];
        state.feedback=`${id}.repair-${state.round}.md`;
        state.drafts[state.role]=`${id}.${state.role}.r${state.round}.md`;
        await save(join(dir,stateFile),state);
      }
      await rename(join(dir,result),join(dir,state.feedback));
    }
    const missing=roles.filter(role=>!files.has(state.drafts[role]));
    const common={...task,round:state.round};
    if(state.round&&missing.includes(state.role)){
      repairs.push({...common,role:flat?state.role:'teacher-lead',action:'repair',author:state.role,previous:state.previous,feedback:state.feedback,output:state.drafts[state.role]});
    }else if(!flat)authors.push({...common,role:'teacher-lead',cost:1+roles.length});
    else if(!missing.length)reviewers.push({...common,role:'verifier',drafts:state.drafts,output:result});
    else for(const role of missing)if(authors.length<count)authors.push({...common,role,output:state.drafts[role]});
  }
  const tasks=[];
  let remaining=count;
  for(const task of [...reviewers,...repairs,...authors]){
    const cost=task.cost??(flat?1:2);
    if(cost>remaining)continue;
    tasks.push({...task,cost});
    remaining-=cost;
    if(!remaining)break;
  }
  return {mode:flat?'flat':'nested',slots,available:count,remaining,tasks};
}
