import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {load} from 'cheerio';
import {buildQueue} from '../scripts/ai/queue.mjs';
import {parseModelConfig} from '../scripts/ai/config.mjs';
import {authorizeReviews,reviewAuthorizedFor} from '../scripts/ai/permissions.mjs';
import {submission} from '../scripts/ai/body.mjs';
import {planRoles} from '../scripts/run-models.mjs';
import {assignments} from '../scripts/ai/dispatch.mjs';
import {collectReviews} from '../scripts/collectors/reviews.mjs';
import {teachingPages} from '../scripts/collectors/teaching.mjs';
import {workflowVersion} from '../scripts/ai/version.mjs';
import {exportHistory} from '../scripts/lib/history.mjs';
import {catalog,pageKey} from '../site/assets/catalog.mjs';
import {library,integrate} from '../scripts/lib/library.mjs';

test('原帖定位按页归并，保留学期和精确的历史锚点',()=>{
 const url='https://icourse.club/course/123/';
 const refs=[{url:'http://icourse.club/course/123?utm_source=x#review-2',title:'甲'},{url:url+'#review-3',title:'乙'}];
 const pages=catalog([{url,title:'课程'}],refs);
 assert.equal(pages.length,1);
 assert.deepEqual(pages[0].refs.map(r=>r.url),refs.map(r=>r.url));
 assert.notEqual(pageKey(url+'?term=2025'),pageKey(url+'?term=2026'));
 assert.equal(catalog([],refs)[0].title,'甲');
});
test('审核确认的主页进入导航，论文和原帖不作为主页',()=>{
 const home={url:'https://example.org/home/',title:'主页',kind:'personal',navigation:true};
 const view={sources:[],links:[],courses:[],summary:{library:library(null,[home,{url:'https://icourse.club/course/1/#review-2',title:'点评'},{url:'https://example.org/article',title:'论文'}])}};
 integrate(view);assert.deepEqual(view.links.map(l=>l.url),[home.url]);
 assert.equal(view.library[1].url,'https://icourse.club/course/1/');
});
import {read} from '../scripts/lib/store.mjs';

async function workspace(t){await mkdir('.task-work',{recursive:true});const dir=await mkdtemp('.task-work/ai-test-');t.after(()=>rm(dir,{recursive:true,force:true}));return dir;}
test('17 shared slots include each lead and its authors, or individual flat roles',async t=>{
 const dir=await workspace(t);const items=Array.from({length:12},(_,i)=>({teacher_id:'t'+i,summary_exists:i===11}));
 const nested=await assignments(items,{dir});assert.deepEqual(nested.tasks.map(x=>x.cost),[4,4,4,4]);assert.equal(nested.remaining,1);
 const partial=await assignments(items,{dir,occupied:13,active:['t0']});assert.deepEqual(partial.tasks.map(x=>x.teacher_id),['t1']);
 assert.equal((await assignments(items,{dir,occupied:17})).tasks.length,0);
 for(const file of ['t11.author-1.md','t0.author-1.md','t0.author-2.md'])await writeFile(join(dir,file),'');
 const flat=await assignments(items,{dir,flat:true});assert.equal(flat.tasks.length,17);assert.equal(flat.tasks[0].teacher_id,'t11');assert.equal(flat.tasks[0].role,'verifier');assert.equal(flat.tasks[1].role,'author-3');
});
test('flat repair resumes only the requested author and reassembles the latest drafts',async t=>{
  const dir=await workspace(t),id='teacher',items=[{teacher_id:id}];
  const next=async()=> (await assignments(items,{dir,flat:true})).tasks;
  for(const a of await next())await writeFile(join(dir,a.output),'');
  const [first]=await next();assert.equal(first.role,'verifier');
  await writeFile(join(dir,first.output),'退修 author-2\n请核实来源');
  const [repair]=await next();assert.equal(repair.role,'author-2');assert.equal(repair.round,1);
  assert.deepEqual(await next(),[repair]);
  await writeFile(join(dir,repair.output),'');
  const [second]=await next();assert.equal(second.role,'verifier');
  assert.deepEqual(second.drafts,{...first.drafts,'author-2':repair.output});
  await writeFile(join(dir,second.output),'退修 author-2');
  const [again]=await next();assert.equal(again.previous,repair.output);assert.equal(again.round,2);
  await writeFile(join(dir,again.output),'');
  await writeFile(join(dir,second.output),'通过');assert.deepEqual(await next(),[]);
});
test('one-author update reopens on plain repair',async t=>{
  const dir=await workspace(t);await writeFile(join(dir,'t.author-1.md'),'');await writeFile(join(dir,'t.result.md'),'退修');
  const [job]=(await assignments([{teacher_id:'t',summary_exists:true}],{dir,flat:true})).tasks;
  assert.equal(job.role,'author-1');assert.equal(job.action,'repair');
});
test('routing depends solely on explicit reviewer verdict',()=>{
 const assignment={action:'verifier',round:0};
 assert.equal(submission('退修\n需重新查证',assignment).verdict,'repair');
 assert.equal(submission('通过\n',assignment).verdict,'pass');
 assert.throws(()=>submission('暂未决定',assignment));
});
test('approval scope never silently widens',async t=>{
 const root=await workspace(t);
 const src={id:'entry',kind:'icourse',url:'https://icourse.club/teacher/1/',match_method:'homepage',facts:{names:['甲']},courses:[{name:'数学',url:'https://icourse.club/course/123/'}]};
 const teacher={id:'test',name:'甲',sources:[src]};let hits=0;
 const visit=async()=>{hits++;return load(`<a href="/teacher/1/">甲</a><div class="review" id="review-123"><span class="left-pd-md">${new Date().getUTCFullYear()}春</span><p class="review-content">公开文字</p></div><div class="review" id="review-22" hidden><p class="review-content">不可见</p></div>`);};
 assert.deepEqual(await collectReviews(teacher,root,visit),[]);assert.equal(hits,0);
 assert.throws(()=>authorizeReviews(root,{basis:'无具体范围'}));
 authorizeReviews(root,{basis:'fixture',source_ids:[src.id]});
 assert(!reviewAuthorizedFor(root,{id:'other'}));
 const [record]=await collectReviews(teacher,root,visit);assert.equal(record.url,'https://icourse.club/course/123/#review-123');assert.ok(reviewAuthorizedFor(root,record));
});
test('distinct high models only',async()=>{
 const config=await read('config/teacher-models.json');const c=parseModelConfig(config);
 assert.equal(c.authors.length,3);assert.throws(()=>parseModelConfig({...config,verifier:[config.authors[0]]}));
 assert.deepEqual(planRoles(c,false).map(m=>m.role),['author-1','author-2','author-3','verifier']);
 assert.deepEqual(planRoles(c,true).map(m=>m.role),['author-1','verifier']);
 for(const effort of ['low','medium',''])assert.throws(()=>parseModelConfig({...config,verifier:[{model:'other',effort}]}));
});
test('official teaching links cannot cross faculty identities',async()=>{
 const base='https://faculty.ustc.edu.cn/';const visited=[];
 const pages=await teachingPages({name:'李老师',sources:[{kind:'faculty',fulltext:true,url:base+'li/zh_CN/index.htm',links:['li','liu'].map(n=>({url:base+n+'/zh_CN/skxx/',kind:'teaching',title:'授课信息'}))}]},async u=>{visited.push(u);return load('<p>李老师</p>');});
 assert.deepEqual(visited,[base+'li/zh_CN/skxx/']);assert.equal(pages[0].url,visited[0]);
});
test('unpublished teachers without supporting facts are not queued; skill revisions invalidate generation',async t=>{
 const root=await workspace(t);const dir=join(root,'data','teachers');await mkdir(dir,{recursive:true});
 const person={id:'t0000000000000001',name:'李老师',sources:[{facts:{units:['学院']}}]};const file=join(dir,person.id+'.json');await writeFile(file,JSON.stringify(person));
 assert.equal(buildQueue(root).counts.insufficient,1);person.sources[0].facts.directions=['代数'];await writeFile(file,JSON.stringify(person));assert.equal(buildQueue(root).counts.new,1);
 const old=workflowVersion(root);await mkdir(join(root,'skills'));await writeFile(join(root,'skills','rules.md'),'新规则');assert.notEqual(workflowVersion(root),old);
});
test('version history omits current, duplicate and retracted entries',async t=>{
 const root=await workspace(t);const current={verified_at:'2026-10-01T00:00:00Z',sources:[]};const old={verified_at:'2026-09-01T00:00:00Z',sources:[]};const removed={verified_at:'2026-08-01T00:00:00Z',sources:[{url:'https://icourse.club/course/1/#review-1'}]};
 const list=await exportHistory(root,{id:'t0000000000000001',sources:[]},current,[current,old,old,removed].map(x=>()=>x));assert.equal(list.length,1);assert.equal(list[0].verified_at,old.verified_at);
});
