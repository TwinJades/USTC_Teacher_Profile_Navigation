import {stage} from './collect.mjs';
import {readdir} from 'node:fs/promises';
import {screen,recover} from './lib/maintenance.mjs';
import {read,records,pool,save} from './lib/store.mjs';
import {absolute,makeSource,probe} from './lib/web.mjs';
import {reconcile,guard} from './lib/registry.mjs';
import {check} from './lib/views.mjs';
import {collect as courses} from './collectors/icourse.mjs';
import {reviewedCourseMetadata} from './lib/course-refresh.mjs';
import {mentors} from './collectors/mentors.mjs';
import {enrich,discover} from './collectors/profile.mjs';
import {refreshReviews} from './collectors/reviews.mjs';
import {teachingPages} from './collectors/teaching.mjs';
import {refreshArchive} from './lib/archive.mjs';

const staged=process.argv.includes('--staged');
const prev=await read('data/maintenance.json',{issues:[],sizes:{}});
const issues=new Map(), sizes={...prev.sizes};
const issueKey=({source,type})=>`${source}:${type}`;
function report(source,type,message) {
  const issue={source,type,message};
  const key=issueKey(issue);
  if(!issues.has(key))issues.set(key,issue);
  else if(issues.get(key).message.length<1500)issues.get(key).message+='\n'+message;
}
const batches={};
await Promise.all(['faculty','colleges','admissions'].map(async key=>{
  try {
    const data=staged?await read(`.task-work/input/${key}.json`,[]):await stage(key);
    if(!guard(data,sizes[key]??0))throw Error(`记录由 ${sizes[key]||0} 变为 ${data.length}`);
    batches[key]=screen(data,key,sizes,report);
    sizes[key]=data.length;
  } catch(e){report(key,'roster',e.message);}
}));
const existing=await records();
const ordered={faculty:batches.faculty??[],admissions:batches.admissions??[],colleges:batches.colleges??[]};
let people=reconcile(existing,ordered,report);
if(!people.length || (!existing.length && !batches.faculty))throw Error('未取得初始名录');
const now=new Date().toISOString();
const known=new Map(Object.entries(ordered).map(([k,rows])=>[k,new Set(rows.map(r=>r.source.id))]));
const targets=new Map();
for(const t of people)for(const s of t.sources){
  const ids=known.get(s.collector);
  if(ids?.size && !ids.has(s.id) && s.kind!=='admissions') {
    s.status='missing';report(s.collector,'missing',`${t.id} ${t.name} 未出现在本次名录，保留旧记录`);
  }
  if(!['faculty','colleges'].includes(s.collector))continue;
  const url=s.collector==='faculty'?s.links?.[0]?.url:s.links?.find(l=>l.kind==='college')?.url;
  if(!absolute(url)||!url.includes('.ustc.edu.cn/')||s.kind==='teaching'||/list\.htm|\.jsp\?|\/index\.php/.test(url))continue;
  const target={name:t.name,anchors:[t.id],source:makeSource({url,kind:s.kind,title:s.kind==='faculty'?'教师个人主页':s.title},'')};
  if(targets.has(url)&&targets.get(url)?.anchors[0]!==t.id)targets.set(url,null);
  else if(!targets.has(url))targets.set(url,target);
}
const peopleById=new Map(people.map(t=>[t.id,t]));
const last=target=>peopleById.get(target.anchors[0]).sources.find(s=>s.id===target.source.id)?.fetched_at??'';
const roster=[...targets.values()].filter(Boolean).sort((a,b)=>last(a).localeCompare(last(b)));
const details=await pool(roster.slice(0,staged?roster.length:Number(process.env.PROFILE_BATCH||1200)),6,async row=>{
  const file=`.task-work/details/${row.source.id}.json`;
  const result=staged?await read(file):await enrich(row);
  if(!result?.source.fulltext || result.name!==row.name){
    if(!staged)report(new URL(row.source.url).hostname,'profile',`无法更新 ${row.source.url}`);
    return;
  }
  const s=result.source;
  const facts=s.facts??{};
  for(const k of Object.keys(facts))if(Array.isArray(facts[k]))facts[k]=facts[k].filter(x=>!/(?:jQuery|document\.|function\s*\(|<script|\$\(|\.css\(|javascript:)/i.test(x));
  if(facts.names)facts.names=facts.names.filter(n=>!/[，。；:：]|\d{4}/.test(n));
  if(facts.emails)facts.emails=facts.emails.filter(e=>!/^0\d+-/.test(e));
  if(facts.ids)facts.ids=facts.ids.filter(id=>!/^email:0\d+-/.test(id));
  if(facts.roles)facts.roles=facts.roles.filter(x=>x.length<20&&/导师|博导|硕导/.test(x));
  if(facts.units)facts.units=facts.units.filter(x=>x.length<40&&/院|系|中心|所|部|室|处|馆|站|平台|大学/.test(x));
  if(facts.directions)facts.directions=facts.directions.filter(x=>x.length<=80&&!/Research Focus|DOI:|\.\s*\d{4}\b/i.test(x));
  if(facts.undergraduate){
    const line=facts.undergraduate.split(/(?<=。)/).find(x=>/本科/.test(x)&&/进组|入组|加入|科研|实验室|实习|大研|大创/.test(x)&&!/jQuery|document\./.test(x));
    if(line)facts.undergraduate=line;else delete facts.undergraduate;
  }
  if(s.links)s.links=s.links.filter(l=>absolute(l.url));
  return {...row,source:s};
});
const enriched=details.filter(Boolean);
people=reconcile(people,{detail:enriched},report);
const rotate=(all,limit,index)=>all.length<=limit?all:Array.from({length:limit},(_,i)=>all[(index*limit+i)%all.length]);
const generation=prev.generation??0;
if(!staged){
  const withTeaching=people.filter(t=>t.sources.some(s=>s.fulltext&&s.links?.some(l=>l.kind==='teaching')));
  await pool(rotate(withTeaching,150,generation),3,async teacher=>{
    try{
      for(const s of await teachingPages(teacher)){
        const index=teacher.sources.findIndex(old=>old.id===s.id);
        if(index<0)teacher.sources.push(s);else teacher.sources[index]=s;
      }
    }catch(error){report('faculty','teaching',`${teacher.id} ${error.message}`);}
  });
  const candidates=enriched.filter(r=>r.source.links?.some(l=>l.kind==='personal'));
  await pool(rotate(candidates,30,generation),3,async r=>{
    const extra=await discover(r);
    for(const {source} of extra){
      if(!['personal','lab'].includes(source.kind))continue;
      const t=peopleById.get(r.anchors[0]);
      if(!t.sources.some(s=>s.links?.some(l=>l.url===source.url)))continue;
      const links=source.links?.filter(l=>l.kind==='lab'&&absolute(l.url))??[];
      const parent=t.sources.find(s=>s.id===r.source.id);
      if(parent&&source.kind==='personal'&&links.length)parent.links=[...new Map([...parent.links,...links].map(l=>[l.url,l])).values()];
    }
  });
}
const batch=rotate(people.slice().sort((a,b)=>a.id.localeCompare(b.id)),Math.ceil(people.length/13),generation);
const teaching=staged?await read('.task-work/input/icourse.json',[]):[];
if(!staged){
  const search=[];
  for(const t of batch){
    try{
      const rows=await reviewedCourseMetadata(t,await read(`data/summaries/${t.id}.json`));
      if(rows.length)teaching.push(...rows);else search.push(t);
    }catch(error){report('icourse','metadata',`${t.id} ${error.message}`);}
  }
  teaching.push(...await courses(search,{onDiscovery(t,urls){t.icourse_candidates=urls;}}));
}
people=reconcile(people,{icourse:teaching},report);
try {
  const rows=staged?await read('.task-work/input/mentors.json',[]):await mentors(people);
  if(!guard(rows,sizes.mentors??0))throw Error(`导师页匹配数由 ${sizes.mentors??0} 变为 ${rows.length}`);
  people=reconcile(people,{mentors:rows},report);
  sizes.mentors=rows.length;
}catch(e){report('mentors','roster',e.message);}
for(const t of people){
  if(!t.sources.some(s=>s.kind==='icourse'))continue;
  try {
    await refreshReviews(t,await read(`data/summaries/${t.id}.json`));
  }catch(e){report('icourse','reviews',`${t.id} ${e.message}`);}
}
if(!staged){
  const profiles=people.filter(t=>t.sources.some(s=>['college','faculty'].includes(s.kind))).sort((a,b)=>a.id.localeCompare(b.id));
  await pool(rotate(profiles,40,generation),3,async t=>{
    await refreshArchive(t,{report:message=>report('evidence','fetch',message)});
  });
}
const urls=new Map();
for(const t of people)for(const s of t.sources){
  if(s.review)continue;
  if(!urls.has(s.url))urls.set(s.url,[]);
  urls.get(s.url).push(s);
  for(const link of s.links??[]){if(!urls.has(link.url))urls.set(link.url,[]);urls.get(link.url).push(link);}
}
const files=await readdir('data/summaries').catch(e=>{if(e.code==='ENOENT')return [];throw e;});
for(const file of files.filter(f=>/^t[a-f0-9]{16}\.json$/.test(f))){
  const person=peopleById.get(file.slice(0,-5));
  if(!person)continue;
  const t=await read(`data/summaries/${file}`);
  for(const p of t.library??[]){
    if(!absolute(p.url))continue;
    person.linkChecks??={};
    if(!urls.has(p.url))urls.set(p.url,[]);
    urls.get(p.url).push(person.linkChecks[p.id]??={});
  }
}
const checks=rotate([...urls.keys()].sort(),staged?15:500,generation);
await pool(checks,8,async url=>{
  let code;
  try{code=await probe(url);}catch{code=0;}
  for(const item of urls.get(url)){
    item.checked_at=now;
    if(item.status!=='missing')item.status=code>=200&&code<400?'ok':'error';
  }
  if(!code||code>=400)report(new URL(url).hostname,'link',`${code||'不可达'} ${url}`);
});
for(const t of people)check(t);
await pool(people,20,t=>save(`data/teachers/${t.id}.json`,t));
const recovered=recover(prev.issues,issues,checks);
const reportData={updated_at:now,generation:generation+1,sizes,profiles:enriched.length,records:people.length,checked:checks.length,issues:[...issues.values()],recovered};
await save('data/maintenance.json',reportData);
console.log({...reportData,issues:reportData.issues.map(issueKey),recovered:recovered.length});
