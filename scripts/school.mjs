import {spawn} from 'node:child_process';
import {readdir} from 'node:fs/promises';
import {records,read,save,pool} from './lib/store.mjs';
import {cardMaterials} from './lib/card-materials.mjs';
import {scoreTeacher} from './score.mjs';
import {storedCard} from './lib/card.mjs';
import {feedbackForScore} from './collectors/reviews.mjs';
import {hash} from './lib/web.mjs';

const root='.task-work/icourse/index';
function run(script){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[`scripts/${script}.mjs`],{stdio:'inherit'});
    child.once('error',reject);
    child.once('exit',code=>code===0?resolve():reject(Error(`${script}: ${code}`)));
  });
}

export function roster(teachers,scored){
  const result=[];
  for(const [name,group] of Map.groupBy(teachers,t=>t.name)){
    const priority=t=>Number(scored.has(t.id))*2+Number(t.sources.some(s=>s.collector==='faculty'&&!s.withdrawn&&!['missing','withdrawn','error'].includes(s.status)));
    const [selected,...others]=group.map(t=>({id:t.id,priority:priority(t),size:group.length>1?cardMaterials(t).length:0}))
      .sort((a,b)=>b.priority-a.priority||b.size-a.size||a.id.localeCompare(b.id));
    result.push({name,id:selected.id,others:others.map(x=>x.id)});
  }
  return result;
}

export async function resumePlan(list,teachers,report){
  const byId=new Map(teachers.map(t=>[t.id,t]));
  const scanned=new Map(report?.map(r=>[r.name,r.ids]));
  if(!list?.length||new Set(list.map(t=>t.name)).size!==list.length||list.some(({id,name})=>byId.get(id)?.name!==name||!scanned.get(name)?.includes(id)))throw Error('原名单与扫描报告或教师档案不匹配，停止续跑');
  const states=await pool(list,12,async ({id})=>{
    const receipt=await read(`data/card-scores/${id}.json`);
    if(!receipt)return 'new';
    const t=byId.get(id),summary=await read(`data/summaries/${id}.json`);
    if(storedCard(t,summary,receipt)?.pending!==false)return 'pending';
    const feedback=await feedbackForScore(t,summary);
    return receipt.feedbackHash===hash(JSON.stringify(feedback))?'reuse':'pending';
  });
  const groups={pending:[],new:[],reuse:[]};
  list.forEach((t,i)=>groups[states[i]].push(t));
  return groups;
}

if(import.meta.main){
  const args=process.argv.slice(2);
  if(args.some(a=>!['--resume','--plan'].includes(a)))throw Error('node scripts/school.mjs [--resume | --plan]');
  const resume=args.includes('--resume')||args.includes('--plan');
  if(!resume)await run('scan-icourse');
  await run('validate');
  const teachers=await records();
  const list=resume?await read(`${root}/roster.json`):roster(teachers,new Set((await readdir('data/card-scores')).map(f=>f.replace(/\.json$/,''))));
  const plan=await resumePlan(list,teachers,await read(`${root}/report.json`));
  console.log('评分名单',list.length,'复用',plan.reuse.length,'待补评',plan.pending.length,'未评',plan.new.length);
  if(args.includes('--plan'))process.exit(0);
  if(!resume)await save(`${root}/roster.json`,list);
  const failures=new Map();
  let completed=plan.reuse.length,paused=false;
  await save(`${root}/progress.json`,{total:list.length,completed,updated:new Date()});
  async function score({name,id}){
    if(paused)return;
    const t=await read(`data/teachers/${id}.json`);
    if(t?.name!==name)throw Error(`档案身份发生变化 ${id}`);
    try{
      await scoreTeacher(t,await read(`data/summaries/${id}.json`));
      failures.delete(id);
    }catch(error){
      if(error.message==='Decision 额度已用尽'||error.cause?.code==='ECONNREFUSED'&&error.cause.port===3425)paused=true;
      failures.set(id,{name,id,error:error.message.slice(0,160)});
      console.error('待补评',id,error.message.slice(0,160));
    }
    if(++completed%25===0){
      console.log('已处理',completed,'待补评',failures.size);
      await save(`${root}/progress.json`,{total:list.length,completed,failed:failures.size,updated:new Date()});
    }
  }
  await pool(plan.pending,3,score);
  if(!paused)await pool(plan.new,3,score);
  await save(`${root}/progress.json`,{total:list.length,completed,paused,failed:failures.size,updated:new Date()});
  await save(`${root}/score-failures.json`,[...failures.values()]);
  await run('validate');
  await run('build');
  const index=await read('dist/data/index.json');
  const valid=new Set((await readdir('dist/data/decisions')).map(f=>f.slice(0,-5)));
  const stale=new Set(await read('.task-work/card-audit/pending.json'));
  const missing=list.filter(t=>!valid.has(t.id)||stale.has(t.id));
  const result={names:list.length,valid:list.length-missing.length,missing:missing.map(t=>t.id),failed:failures.size,paused,scan:resume?'reused':'fulfilled',courses:index.filter(t=>t.has_icourse).length};
  await save(`${root}/outcome.json`,result);
  console.log('批次结束',result);
  if(failures.size||missing.length)process.exitCode=1;
}
