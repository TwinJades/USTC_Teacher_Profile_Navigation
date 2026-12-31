import {mkdir,readFile,writeFile,rename,stat,readdir} from 'node:fs/promises';
import {read,save} from './lib/store.mjs';
import {githubAuthor} from './ai/author.mjs';
import {submission} from './ai/body.mjs';
import {stale,workflowVersion,structuredEvidence,teacherFingerprint} from './ai/version.mjs';
import {absolute,hash} from './lib/web.mjs';
import {reviewAuthorizedFor} from './ai/permissions.mjs';
import {searchUrl} from './collectors/icourse.mjs';
import {library} from './lib/library.mjs';
import {parseModelConfig} from './ai/config.mjs';
import {scoreTeacher} from './score.mjs';

const base='.task-work/direct';
const text=file=>readFile(file,'utf8');
const template=name=>text(`scripts/ai/prompts/${name}.md`);
const fill=(body,values)=>body.replace(/\{\{(\w+)\}\}/g,(_,key)=>values[key]);
export function attest(events,assignment){
  let level,last;
  for(const e of events){
    if(e.type==='thinking_level_change')level=e.thinkingLevel;
    const m=e.message;
    if(m?.role!=='assistant')continue;
    if(level!=='high'||assignment.effort!=='high'||`${m.provider}/${m.model}`!==assignment.model)throw Error('实际模型或强度与分配不符');
    last=m;
  }
  if(!last||last.stopReason!=='stop')throw Error('未得到完整会话结束信号');
  return last.content.filter(c=>c.type==='text').map(c=>c.text).join('').trim();
}
export function planRoles(config,update){
  const authors=update?config.authors.slice(0,1):config.authors;
  return [...authors.map((m,i)=>({...m,role:`author-${i+1}`})),{...config.verifier[0],role:'verifier'}];
}
export async function prepare(t,old,force=false){
  if(!force&&!stale(t,old))return null;
  const id=t.id, update=!!old&&!force;
  const prefix=`${base}/${id}`;
  await mkdir(base,{recursive:true});
  const candidates=await read('.task-work/icourse/candidates.json',{candidates:[]});
  const evidenceUrls=t.evidence?.flatMap(e=>e.sources.map(s=>s.url))??[];
  const urls=[...new Set([...t.sources.flatMap(s=>[s.url,...[...s.links??[],...s.courses??[]].map(l=>l.url)]),...evidenceUrls,...old?.library?.map(s=>s.url)??[]].filter(u=>absolute(u)))];
  const issued=await read(`${prefix}.job.json`);
  if(issued?.fingerprint===teacherFingerprint(t)&&issued.version===workflowVersion()&&issued.previous===old?.verified_at&&issued.update===update)return {teacher:id,agent:'teacher-lead',mode:issued.mode,task:`${prefix}.md`};
  if(issued){
    const archive=`${base}/archive/${id}-${Date.now()}`;
    await mkdir(archive,{recursive:true});
    for(const file of await readdir(base))if(file.startsWith(`${id}.`))await rename(`${base}/${file}`,`${archive}/${file}`);
  }
  const discovered=t.icourse_candidates??(candidates.candidates??[]).filter(c=>c.name===t.name&&['ambiguous','unconfirmed'].includes(c.status)).map(c=>c.url);
  const extra=[...new Set([searchUrl(t.name),...discovered,...old?.identities?.map(c=>c.url)??[],...old?.courses?.map(c=>c.url)??[]].filter(u=>absolute(u)&&!urls.includes(u)))];
  const list=[...urls,...extra];
  const lines=list.map((url,i)=>`[${i+1}] ${extra.includes(url)?'评课候选，需独立核对身份 ':''}${url}`).join('\n');
  const mode=update?'更新，一出一审':'首版，三出一审';
  const values={name:t.name,unit:[...new Set(t.sources.flatMap(s=>s.facts?.units??[]))].join('、'),mode,agents:update?'author-k':'author-k、author-q、author-m',prompt:update?'scripts/ai/prompts/update.md':'scripts/ai/prompts/author.md',links:`${prefix}.md`,urls:lines,scope:await template('scope')};
  const job={id,mode,update,version:workflowVersion(),fingerprint:teacherFingerprint(t),previous:old?.verified_at,urls:list,started:new Date().toISOString()};
  await writeFile(`${prefix}.md`,fill(await template('request'),values));
  await save(`${prefix}.job.json`,job);
  return {teacher:id,agent:'teacher-lead',mode,task:`${prefix}.md`};
}
export async function publish(id){
  const prefix=`${base}/${id}`,target=`data/summaries/${id}.json`;
  const job=await read(`${prefix}.job.json`);
  const t=await read(`data/teachers/${id}.json`),old=await read(target);
  if(!job||job.id!==id||teacherFingerprint(t)!==job.fingerprint||workflowVersion()!==job.version||old?.verified_at!==job.previous)throw Error('任务已失效，请重新派发');
  const config=parseModelConfig(await read('config/teacher-models.json'));
  const models=planRoles(config,job.update);
  const runs=await read(`${prefix}.runs.json`);
  if((await stat(`${prefix}.runs.json`)).mtimeMs<Date.parse(job.started))throw Error('不能复用上轮执行记录');
  if(!Array.isArray(runs)||runs.length!==models.length||!models.every(m=>runs.some(r=>(m.role==='verifier'?r.role==='verifier':r.role?.startsWith('author-'))&&r.effort==='high'&&r.model===m.model)))throw Error('缺少真实模型和 high 强度记录');
  const file=`${prefix}.result.md`;
  const time=await stat(file);
  if(time.mtimeMs<Date.parse(job.started))throw Error('不能使用上轮决定');
  const result=submission(await text(file),{action:'verifier'});
  if(result.verdict!=='pass'){console.log(id,'审核者要求退修，未发布');return;}
  const refFile=`${prefix}.references.json`;
  if((await stat(refFile)).mtimeMs<Date.parse(job.started))throw Error('不能复用上轮来源记录');
  const refs=await read(refFile);
  const {identities=[],courses=[]}=refs;
  const sources=refs.sources.map(({url,title,kind,navigation})=>{
    if(!absolute(url))throw Error('来源网址格式错误');
    const s=t.sources.find(x=>x.url===url);
    if(!s)return {source_id:'s'+hash(url).slice(0,16),url,title:title||new URL(url).hostname,kind,navigation,fetched_at:time.mtime.toISOString(),coverage:'link'};
    return {source_id:s.id,url,title:s.title,fetched_at:s.fetched_at,content_hash:s.content_hash,coverage:s.review&&!reviewAuthorizedFor(process.cwd(),s)?'excluded':s.fulltext?'full':'structured',evidence_hash:structuredEvidence(s)};
  });
  const summary={author:githubAuthor(),overview:result.overview,sections:result.sections,sources,models,generated_at:job.started,verified_at:time.mtime.toISOString(),workflow_version:job.version,source_version:job.fingerprint,...(job.update?{mode:'update',base_verified_at:job.previous}:{})};
  summary.audit=refs.audit;
  summary.library=library(old,sources);
  summary.identities=identities;
  summary.courses=courses;
  await save(target,summary);
  await rename(file,`${prefix}.published.md`);
  console.log(id,'已保存审核者定稿');
  try{
    await scoreTeacher(t,summary);
  }catch(cause){
    throw new Error(`${id} 定稿已保存，评分失败。请单独重试：npm run score -- ${id}`,{cause});
  }
}
if(import.meta.main){
  const args=process.argv.slice(2),ids=[...new Set(args.filter(x=>!x.startsWith('--')))];
  if(!ids.length||ids.some(id=>!/^t[0-9a-f]{16}$/.test(id)))throw Error('请指定教师 ID');
  for(const id of ids){
    if(args.includes('--publish')){
      try{await publish(id);}
      catch(error){console.error(id,error);process.exitCode=1;}
      continue;
    }
    const t=await read(`data/teachers/${id}.json`);
    if(!t)throw Error(`找不到 ${id}`);
    console.log(await prepare(t,await read(`data/summaries/${id}.json`),args.includes('--rebuild'))??`${id} 无变化`);
  }
}
