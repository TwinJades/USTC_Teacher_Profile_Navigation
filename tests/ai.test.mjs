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
import {read} from '../scripts/lib/store.mjs';

async function workspace(t){await mkdir('.task-work',{recursive:true});const dir=await mkdtemp('.task-work/ai-test-');t.after(()=>rm(dir,{recursive:true,force:true}));return dir;}
test('flat scheduling shares ten slots and prioritizes ready reviewers; nested only dispatches five leads',async t=>{
 const dir=await workspace(t);const items=Array.from({length:12},(_,i)=>({teacher_id:'t'+i,summary_exists:i===11}));
 const nested=await assignments(items,{dir});assert.equal(nested.tasks.length,5);assert(nested.tasks.every(x=>x.role==='teacher-lead'));
 for(const file of ['t11.author-1.md','t0.author-1.md','t0.author-2.md'])await writeFile(join(dir,file),'');
 const flat=await assignments(items,{dir,flat:true});assert.equal(flat.tasks.length,10);assert.equal(flat.tasks[0].teacher_id,'t11');assert.equal(flat.tasks[0].role,'verifier');assert.equal(flat.tasks[1].role,'author-3');
});
test('routing depends solely on explicit reviewer verdict',()=>{
 const assignment={action:'verifier',round:0};
 assert.equal(submission('退修\n需重新查证',assignment).verdict,'repair');
 assert.equal(submission('通过\n',assignment).verdict,'pass');
 assert.throws(()=>submission('暂未决定',assignment));
});
test('approval scope never silently widens',async t=>{
 const root=await workspace(t);
 const src={id:'entry',kind:'icourse',courses:[{name:'数学',url:'https://icourse.club/course/123/'}]};
 const teacher={sources:[src]};let hits=0;
 const visit=async()=>{hits++;return load('<div class="review" id="review-123"><p class="review-content">公开文字</p></div><div class="review" id="review-22" hidden><p class="review-content">不可见</p></div>');};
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
