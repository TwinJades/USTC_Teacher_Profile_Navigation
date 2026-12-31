import {records,save} from './lib/store.mjs';
import {project} from './lib/views.mjs';
import {makeSource,absolute} from './lib/web.mjs';
import {reconcile} from './lib/registry.mjs';
import {enrich} from './collectors/profile.mjs';
import {teachingPages} from './collectors/teaching.mjs';
import {collect} from './collectors/icourse.mjs';
import {spawnSync} from 'node:child_process';
import {collectEvidence} from './collectors/evidence.mjs';

const args=process.argv.slice(2);
const [query]=args;
if(!query||query.startsWith('-'))throw Error('用法：npm run teacher -- 姓名或ID [院系] [--source 官方教师页] [--write]');
const unit=args[1]?.startsWith('-')?null:args[1];
const norm=x=>x.normalize('NFKC').replace(/\s/g,'').toLowerCase();
const people=await records();
const matches=people.filter(t=>{
  if(t.id===query)return true;
  const v=project(t);
  return [v.name,...v.names].some(n=>norm(n)===norm(query))&&(!unit||v.units.some(u=>u.includes(unit)));
});
if(matches.length>1){
  for(const t of matches)console.log(t.id,t.name,project(t).units.join(' / '),project(t).links[0]?.url);
  console.log('存在多条同名档案，使用上面的唯一 ID 再运行。未写入数据。');
  process.exitCode=2;
}else{
  const provided=args.includes('--source')?absolute(args[args.indexOf('--source')+1]):null;
  if(args.includes('--source')&&(!provided||!new URL(provided).hostname.endsWith('.ustc.edu.cn')))throw Error('需要公开的中科大教师个人介绍页');
  let t=matches[0];
  if(!t&&!provided)throw Error('未找到该教师。先运行 npm run update，或用 --source 提供学校或学院的公开个人介绍页。');
  const name=t?.name??query;
  const links=provided?[{kind:new URL(provided).hostname==='faculty.ustc.edu.cn'?'faculty':'college',url:provided,title:`${name} · 官方介绍`}]:project(t).links.filter(l=>['faculty','college'].includes(l.kind)&&new URL(l.url).hostname.endsWith('.ustc.edu.cn')&&!/list\d*\.htm|\.jsp/.test(l.url));
  for(const link of links){
    const row=await enrich({name,anchors:[link.url],source:makeSource(link,'')});
    if(!row.source.fulltext){if(provided)throw Error('无法核实页面与教师对应关系，未发布');continue;}
    const same=t?.sources.some(s=>[s,...s.links??[]].some(l=>l.url===link.url));
    if(t&&provided&&!same&&!row.source.facts?.emails?.some(e=>project(t).emails.includes(e)))throw Error('仅姓名相同，缺少已知主页或工作邮箱关联');
    if(t)row.anchors.push(t.id);
    const updated=reconcile(people,{detail:[row]},(_src,_type,message)=>{throw Error(message);});
    t=updated.find(p=>p.sources.some(s=>s.id===row.source.id));
    if(!t)throw Error('未能确定教师身份');
  }
  const sources=new Map(t.sources.map(s=>[s.id,s]));
  for(const s of await teachingPages(t))sources.set(s.id,s);
  for(const row of await collect([t],{onDiscovery(teacher,urls){teacher.icourse_candidates=urls;}}))sources.set(row.source.id,{...row.source,collector:'icourse',anchors:row.anchors});
  t.sources=[...sources.values()];
  const result=await collectEvidence(t);
  if(result.evidence.length||t.evidence)t.evidence=result.evidence;
  project(t);
  await save(`data/teachers/${t.id}.json`,t);
  console.log(t.name,t.id,'来源数',t.sources.length);
  if(args.includes('--write')){
    const run=spawnSync(process.execPath,['scripts/run-models.mjs',t.id],{stdio:'inherit'});
    if(run.error)throw run.error;
    process.exitCode=run.status??1;
  }
}
