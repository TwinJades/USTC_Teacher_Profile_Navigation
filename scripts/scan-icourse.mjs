import {unlink} from 'node:fs/promises';
import {collect} from './collectors/icourse.mjs';
import {records,save,read,pool} from './lib/store.mjs';
import {hash} from './lib/web.mjs';
import {reconcile} from './lib/registry.mjs';
import {check} from './lib/views.mjs';
import {refreshReviews} from './collectors/reviews.mjs';

const root='.task-work/icourse/index';
const groups=Map.groupBy(await records(),t=>t.name);
const refresh=process.argv.includes('--refresh');
let done=0;
const results=await pool([...groups],3,async ([name,teachers])=>{
  const base=`${root}/names/${hash(name)}`;
  const key=hash(JSON.stringify(teachers.map(t=>[t.id,t.sources.filter(s=>s.kind!=='icourse').map(s=>[s.url,s.links])])));
  const saved=await read(base+'.json')??await read(`.task-work/icourse/school/names/${hash(name)}.json`);
  if(!refresh&&saved?.key===key&&!saved.failed){done++;return saved;}
  // Search even previously matched names. A previous teacher link must not short-circuit discovery.
  const input=teachers.map(t=>({...t,sources:t.sources.filter(s=>s.kind!=='icourse')}));
  const file=base+`.${process.pid}.candidates.json`;
  const rows=await collect(input,{candidateFile:file,indexOnly:true});
  const {candidates}=await read(file);
  await unlink(file);
  const failed=candidates.some(c=>c.status==='error');
  const urls=[...new Set(candidates.filter(c=>c.evidence.exact_name).map(c=>c.url))];
  const result={name,key,failed,urls,rows,candidates};
  await save(base+'.json',result);
  if(++done%100===0)console.log('已搜索',done,'/',groups.size);
  return result;
});

// Re-read after the long network pass. Never overwrite concurrent edits or attach a shared identity.
const teachers=await records();
const owners=new Map();
function claim(url,id){if(!owners.has(url))owners.set(url,new Set());owners.get(url).add(id);}
for(const t of teachers)for(const s of t.sources)if(s.kind==='icourse')claim(s.url,t.id);
for(const r of results)if(!r.failed)for(const row of r.rows)claim(row.source.url,row.anchors[1]);
const byId=new Map(teachers.map(t=>[t.id,t]));
const rows=[],issues=[],changed=new Set(),report=[];
for(const r of results){
  const ids=groups.get(r.name).map(t=>t.id);
  const eligible=r.rows.filter(row=>{
    const t=byId.get(row.anchors[1]);
    const original=groups.get(r.name).find(p=>p.id===t?.id);
    return !r.failed&&t?.name===r.name&&JSON.stringify(original)===JSON.stringify(t)&&owners.get(row.source.url)?.size===1&&r.rows.filter(x=>x.anchors[1]===t.id).length===1&&!t.sources.some(s=>s.kind==='icourse');
  });
  for(const row of eligible){rows.push(row);changed.add(row.anchors[1]);}
  const status=r.failed?'error':r.urls.length>1?'multiple':r.urls.length?'exact':r.candidates.some(c=>c.search_course_count>0)?'similar':'none';
  report.push({name:r.name,ids,status,urls:r.urls,added:eligible.map(row=>row.anchors[1]),errors:r.candidates.filter(c=>c.status==='error').map(c=>c.reason)});
}
reconcile(teachers,{icourse:rows},(...args)=>issues.push(args));
if(issues.length){await save(`${root}/conflicts.json`,issues);throw Error('归属冲突，未写档案');}
for(const id of changed){
  const t=byId.get(id);
  await refreshReviews(t,await read(`data/summaries/${id}.json`));
  check(t);
}
await pool([...changed],8,id=>save(`data/teachers/${id}.json`,byId.get(id)));
await save(`${root}/report.json`,report);
console.log('姓名',done,'档案',teachers.length,'新增',changed.size,Object.fromEntries(Object.entries(Object.groupBy(report,r=>r.status)).map(([k,v])=>[k,v.length])));
