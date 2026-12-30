import {parseArgs} from 'node:util';
import {assignments} from './dispatch.mjs';
import {spawnSync} from 'node:child_process';
import {buildQueue,writeQueue} from './queue.mjs';
import {authorizeReviews,readReviewAuthorization} from './permissions.mjs';
import {read} from '../lib/store.mjs';
import {readdir} from 'node:fs/promises';
const {values,positionals:[command,...ids]}=parseArgs({allowPositionals:true,options:{flat:{type:'boolean'},occupied:{type:'string'},active:{type:'string',multiple:true},source:{type:'string',multiple:true},basis:{type:'string'},out:{type:'string'},limit:{type:'string'},'no-write':{type:'boolean'}}});
const root=process.cwd();
const print=x=>console.log(JSON.stringify(x,null,2));
if(command==='queue'||command==='next'){
  const queue=buildQueue(root);
  if(!values['no-write'])writeQueue(root,queue,values.out);
  if(command==='queue')print(queue.counts);
  else print(await assignments(queue.items,values));
}else if(command==='status'){
  const dir='.task-work/direct';
  const names=await readdir(dir).catch(e=>{if(e.code!=='ENOENT')return [];throw e;});
  for(const file of names.filter(f=>f.endsWith('.job.json'))){
    const job=await read(`${dir}/${file}`);
    const current=await read(`data/summaries/${job.id}.json`);
    const round=await read(`${dir}/${job.id}.round.json`);
    const phase=round?`第 ${round.round} 轮 · ${names.includes(round.drafts[round.role])?'等待复审':`等待 ${round.role} 修订`}`:'等待统领';
    console.log(job.id,job.mode,current?.generated_at===job.started?'已发布':names.includes(`${job.id}.result.md`)?'已收到决定':phase);
  }
}else if(command==='authorize-reviews')print(authorizeReviews(root,{basis:values.basis,source_ids:values.source}));
else if(command==='reviews-status')print(readReviewAuthorization(root));
else if(command==='advance'||command==='rebuild'){
  const r=spawnSync(process.execPath,['scripts/run-models.mjs',...ids,...command==='rebuild'?['--rebuild']:[]],{stdio:'inherit'});if(r.error)throw r.error;process.exitCode=r.status??1;
}else{console.log('queue | next | status | advance <id> | rebuild <id> | authorize-reviews --basis <许可依据> --source <来源ID> | reviews-status');if(command&&command!=='help')process.exitCode=2;}
