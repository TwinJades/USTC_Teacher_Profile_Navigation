import {spawn} from 'node:child_process';
import {readdir} from 'node:fs/promises';
import {records,read,save,pool} from './lib/store.mjs';
import {cardMaterials} from './lib/card-materials.mjs';
import {scoreTeacher} from './score.mjs';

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

if(import.meta.main){
  const teachers=await records();
  const scored=new Set((await readdir('data/card-scores')).map(f=>f.replace(/\.json$/,'')));
  const list=roster(teachers,scored);
  await save(`${root}/roster.json`,list);
  await save(`${root}/progress.json`,{total:list.length,completed:0});
  const before=await read(`${root}/report.json`,[]);
  console.log('评分名单',list.length,'保留其他档案',teachers.length-list.length);
  const failures=new Map();
  let completed=0,paused=false;
  async function score({name,id}){
    if(paused)return;
    const t=await read(`data/teachers/${id}.json`);
    if(t?.name!==name)throw Error(`档案身份发生变化 ${id}`);
    try{
      await scoreTeacher(t,await read(`data/summaries/${id}.json`));
      failures.delete(id);
    }catch(error){
      if(error.message==='Decision 额度已用尽')paused=true;
      failures.set(id,{name,id,error:error.message.slice(0,160)});
      console.error('待补评',id,error.message.slice(0,160));
    }
    if(++completed%25===0){
      console.log('已处理',completed,'待补评',failures.size);
      await save(`${root}/progress.json`,{total:list.length,completed,failed:failures.size,updated:new Date()});
    }
  }
  await run('scan-icourse');
  await run('validate');
  const changed=new Set([...before,...await read(`${root}/report.json`)].flatMap(r=>r.added).filter(id=>scored.has(id)));
  const pending=new Set(await read('.task-work/card-audit/pending.json',[]));
  const priority=t=>pending.has(t.id)?0:changed.has(t.id)?1:scored.has(t.id)?2:3;
  await pool(list.toSorted((a,b)=>priority(a)-priority(b)),3,score);
  await save(`${root}/progress.json`,{total:list.length,completed,paused,failed:failures.size,updated:new Date()});
  await save(`${root}/score-failures.json`,[...failures.values()]);
  await run('validate');
  await run('build');
  const index=await read('dist/data/index.json');
  const valid=new Set((await readdir('dist/data/decisions')).map(f=>f.slice(0,-5)));
  const stale=new Set(await read('.task-work/card-audit/pending.json'));
  const missing=list.filter(t=>!valid.has(t.id)||stale.has(t.id));
  const result={names:list.length,valid:list.length-missing.length,missing:missing.map(t=>t.id),failed:failures.size,paused,scan:'fulfilled',courses:index.filter(t=>t.has_icourse).length};
  await save(`${root}/outcome.json`,result);
  console.log('批次结束',result);
  if(failures.size||missing.length)process.exitCode=1;
}
