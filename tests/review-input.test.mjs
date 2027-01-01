import test from 'node:test';
import assert from 'node:assert/strict';
import {load as cheerioLoad} from 'cheerio';
import {mkdir,mkdtemp,rm,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {authorizeReviews} from '../scripts/ai/permissions.mjs';
import {feedbackForScore,collectReviews,refreshReviews} from '../scripts/collectors/reviews.mjs';

async function ingest(t,summary,options){
  const teacher=structuredClone(t);
  await refreshReviews(teacher,summary,options);
  return feedbackForScore(teacher,summary,{root:options.root});
}

const YEAR=new Date().getUTCFullYear();
const term=year=>`${year}秋`;
const TEACHER_URL='https://icourse.club/teacher/100/';
const COURSE_URL='https://icourse.club/course/200/';
const NAME='张老师';

async function workspace(t){
  await mkdir('.task-work',{recursive:true});
  const dir=await mkdtemp('.task-work/review-input-');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}
function icourseSource(overrides={}){
  return {
    id:'s-icourse',kind:'icourse',url:TEACHER_URL,title:`${NAME} - USTC评课社区`,
    match_method:'homepage',facts:{names:[NAME]},
    courses:[{name:'高等数学',code:'MATH001',url:COURSE_URL,terms:[term(YEAR)]}],
    ...overrides,
  };
}
function teacherRecord(sources=[icourseSource()]){
  return {id:'t0000000000000001',name:NAME,sources};
}
function reviewSource(id,course=COURSE_URL){
  return {url:`${course}#review-${id}`,title:`点评 review-${id}`,kind:'icourse',coverage:'link'};
}
function summaryRecord({sources=[],identities=[{url:TEACHER_URL,status:'confirmed',basis:'主页链接一致'}],courses=[{name:'高等数学',code:'MATH001',url:COURSE_URL,terms:[term(YEAR)]}],withdrawnReviews}={}){
  return {verified_at:'2027-01-01T00:00:00.000Z',identities,courses,sources,...(withdrawnReviews?{withdrawnReviews}:{})};
}
function reviewHtml(id,{reviewTerm=term(YEAR),content='讲解清晰，作业适中',contentCls='',attrs='',cls='',extra=''}={}){
  return `<div class="ud-pd-md dashed review ${cls}" id="review-${id}" ${attrs}>
    <div class="blue ud-pd-sm"><a href="/user/${id}"><bdi>账号${id}</bdi></a><span class="left-pd-md">${reviewTerm}</span></div>
    <div class="review-content ck-content ${contentCls}" id="review-content-${id}">${content}</div>${extra}
  </div>`;
}
function coursePageHtml(reviews,{title=`高等数学（${NAME}） - USTC评课社区`,teachers=[NAME],pagination='',extra=''}={}){
  const cards=teachers.map((name,index)=>`<div class="col-md-4"><h3 class="blue"><a href="/teacher/${100+index}/"><bdi>${name}</bdi></a></h3></div>`).join('');
  return `<!doctype html><html><head><title>${title}</title></head><body><div class="container">
    <div class="col-md-4 rl-pd-lg">${cards}</div>${reviews.join('\n')}${pagination}${extra}
  </div></body></html>`;
}

test('无授权、授权范围未覆盖或配置无效时返回空且不读取网络',async t=>{
  const root=await workspace(t);
  let hits=0;
  const load=async()=>{hits++;throw Error('不应访问网络');};
  const t0=teacherRecord(),s=summaryRecord({sources:[reviewSource(1)]});
  assert.deepEqual(await ingest(t0,s,{root,load}),[]);
  authorizeReviews(root,{basis:'测试许可',source_ids:['other-source']});
  assert.deepEqual(await ingest(t0,s,{root,load}),[]);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  assert.deepEqual(await ingest(teacherRecord([{...icourseSource(),kind:'faculty'}]),s,{root,load}),[]);
  assert.equal(hits,0);
  await writeFile(join(root,'.task-work','ai','review-authorization.json'),'{');
  assert.deepEqual(await ingest(t0,s,{root,load}),[]);
  assert.equal(hits,0);
});

test('只返回授权且已核实的近三年可见人类点评，排除过期、AI、隐私与隐藏内容',async t=>{
  const root=await workspace(t);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  const summary=summaryRecord({
    sources:[12,1,14,2,3,4,5,6,7,8,10,11,13,15,16].map(id=>reviewSource(id)),
  });
  const t0=teacherRecord();
  const before={teacher:JSON.stringify(t0),summary:JSON.stringify(summary)};
  const page=coursePageHtml([
    reviewHtml(1),
    reviewHtml(2,{reviewTerm:term(YEAR-2),content:'前年的具体反馈'}),
    reviewHtml(3,{reviewTerm:term(YEAR-3),content:'过期反馈'}),
    reviewHtml(4,{cls:'ai-summary',content:'平台生成的总结'}),
    reviewHtml(5,{content:'AI 总结：自动生成的内容'}),
    reviewHtml(6,{content:'联系我 foo@example.com'}),
    reviewHtml(7,{attrs:'hidden',content:'不可见点评'}),
    reviewHtml(8,{content:'仅登录后可见'}),
    reviewHtml(9,{content:'总结没有引用的点评'}),
    reviewHtml(10,{content:'该点评已撤回'}),
    reviewHtml(11,{content:'反馈很具体<a href="/user/77">账号甲</a>'}),
    reviewHtml(12,{content:'AI 课程很有意思，老师讲得清楚'}),
    reviewHtml(13,{content:'微信：abc12345'}),
    reviewHtml(14,{content:'手机 13800138000'}),
    reviewHtml(15,{contentCls:'ai-summary',content:'点评内容里的平台总结'}),
    reviewHtml(16,{cls:'withdrawn',content:'页面标记为撤回的点评'}),
  ]);
  const calls=[];
  const load=async url=>{calls.push(url);return cheerioLoad(page);};
  const result=await ingest(t0,summary,{root,load});
  assert.deepEqual(calls,[COURSE_URL]);
  assert.deepEqual(result.map(row=>row.url),[1,2,9,11,12].map(id=>`${COURSE_URL}#review-${id}`));
  for(const row of result)assert.deepEqual(Object.keys(row).sort(),['text','title','url']);
  assert.equal(result[0].title,`高等数学 ${term(YEAR)} · 学生反馈`);
  assert.equal(result[1].text,'前年的具体反馈');
  assert.equal(result[2].text,'总结没有引用的点评');
  assert.equal(result[3].text,'反馈很具体');
  assert.equal(result[4].text,'AI 课程很有意思，老师讲得清楚');
  assert.ok(!result.some(row=>/账号|foo@example|微信|13800138000/.test(row.text)));
  assert.equal(JSON.stringify(t0),before.teacher);
  assert.equal(JSON.stringify(summary),before.summary);
  assert.deepEqual(await readdir(join(root,'.task-work','ai')),['review-authorization.json']);
});

test('未确认档案来源或明确否决的归属不联网',async t=>{
  const root=await workspace(t);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  let hits=0;
  const load=async()=>{hits++;throw Error('不应访问网络');};
  const t0=teacherRecord();
  const base={sources:[reviewSource(1)]};
  // 教师身份待核实
  assert.deepEqual(await ingest(t0,summaryRecord({...base,identities:[{url:TEACHER_URL,status:'ambiguous',basis:'同名'}]}),{root,load}),[]);
  assert.deepEqual(await ingest(teacherRecord([icourseSource({match_method:'candidate'})]),null,{root,load}),[]);
  // 同名候选冲突
  assert.deepEqual(await ingest(t0,summaryRecord({...base,identities:[
    {url:TEACHER_URL,status:'confirmed',basis:'主页一致'},
    {url:TEACHER_URL,status:'rejected',basis:'冲突'},
  ]}),{root,load}),[]);
  // 引用的课程身份被否决
  assert.deepEqual(await ingest(t0,summaryRecord({...base,identities:[
    {url:TEACHER_URL,status:'confirmed',basis:'主页一致'},
    {url:COURSE_URL,status:'rejected',basis:'不归属本人'},
  ]}),{root,load}),[]);
  assert.equal(hits,0);
});

test('无介绍也可按教师编号核实课程；不使用同名他人或被撤回的原帖',async t=>{
  const root=await workspace(t);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  const page=coursePageHtml([reviewHtml(1)]);
  const load=async()=>cheerioLoad(page);
  const t0=teacherRecord();
  assert.equal((await ingest(t0,undefined,{root,load}))[0].text,'讲解清晰，作业适中');
  await assert.rejects(ingest(t0,null,{root,load:async()=>cheerioLoad(page.replace('/teacher/100/','/teacher/101/'))}),/归属不符/);
  for(const summary of [summaryRecord({withdrawnReviews:[reviewSource(1).url]}),summaryRecord({sources:[{...reviewSource(1),coverage:'full',source_id:'s-old',content_hash:'x'}]})]){
    assert.deepEqual(await ingest(t0,summary,{root,load}),[]);
  }
});

test('多人合授未点名归个人时排除，点名后保留；页面教师身份不符时全部排除',async t=>{
  const root=await workspace(t);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  const summary=summaryRecord({sources:[1,2,3].map(id=>reviewSource(id))});
  const t0=teacherRecord();
  const page=coursePageHtml([
    reviewHtml(1,{content:'王老师讲得好'}),
    reviewHtml(2,{content:`${NAME}讲得好`}),
    reviewHtml(3,{content:'两位老师配合得好'}),
  ],{title:`高等数学（${NAME}, 王老师） - USTC评课社区`,teachers:[NAME,'王老师']});
  const result=await ingest(t0,summary,{root,load:async()=>cheerioLoad(page)});
  assert.deepEqual(result.map(row=>row.url),[`${COURSE_URL}#review-2`]);
  const wrong=coursePageHtml([reviewHtml(1,{content:`${NAME}讲得好`})],{title:'高等数学（王老师） - USTC评课社区',teachers:['王老师']});
  await assert.rejects(ingest(t0,summary,{root,load:async()=>cheerioLoad(wrong)}),/归属不符/);
});

test('无介绍也能跟随同课程安全分页，不跟随站外或其他课程链接',async t=>{
  const root=await workspace(t);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  const t0=teacherRecord();
  const page1=coursePageHtml([reviewHtml(1)],{pagination:`<nav><ul class="pagination">
    <li><a href="/course/200/?page=2">2</a></li>
    <li><a href="https://evil.example/course/200/?page=2">外站</a></li>
    <li><a href="/course/999/?page=2">其他课</a></li>
    <li><a href="/course/200/?page=2&next=https://evil.example">带参</a></li>
    <li><a href="javascript:alert(1)">脚本</a></li>
  </ul></nav>`});
  const page2=coursePageHtml([reviewHtml(2,{content:'第二页的具体反馈'})]);
  const calls=[];
  const load=async url=>{
    calls.push(url);
    if(url===COURSE_URL)return cheerioLoad(page1);
    if(url===`${COURSE_URL}?page=2`)return cheerioLoad(page2);
    throw Error(`不应读取 ${url}`);
  };
  const result=await ingest(t0,null,{root,load});
  assert.deepEqual(calls,[COURSE_URL,`${COURSE_URL}?page=2`]);
  assert.deepEqual(result.map(row=>row.text),['讲解清晰，作业适中','第二页的具体反馈']);
  // 只有不安全分页链接时不继续读取
  const unsafePage=coursePageHtml([],{pagination:'<ul class="pagination"><li><a href="https://evil.example/course/200/?page=2">2</a></li></ul>'});
  const unsafeCalls=[];
  assert.deepEqual(await ingest(t0,summaryRecord({sources:[reviewSource(2)]}),{root,load:async url=>{unsafeCalls.push(url);return cheerioLoad(unsafePage);}}),[]);
  assert.deepEqual(unsafeCalls,[COURSE_URL]);
});

test('未引用的已撤回点评不妨碍同课程其他已核实点评',async t=>{
  const root=await workspace(t);
  authorizeReviews(root,{basis:'测试许可',source_ids:['s-icourse']});
  const t0=teacherRecord();
  t0.withdrawnReviews=[`${COURSE_URL}#review-2`];
  const page=coursePageHtml([reviewHtml(1),reviewHtml(2,{content:'已经撤回的点评'})]);
  const result=await ingest(t0,summaryRecord({sources:[reviewSource(1)]}),{root,load:async()=>cheerioLoad(page)});
  assert.deepEqual(result.map(row=>row.url),[`${COURSE_URL}#review-1`]);
});

test('评分仅从档案及本地缓存读取，撤回或撤销许可后不再使用，更新失败保留档案',async t=>{
  const root=await workspace(t),teacher=teacherRecord();
  authorizeReviews(root,{basis:'限定来源',source_ids:['s-icourse']});
  const opts={root,load:async()=>cheerioLoad(coursePageHtml([reviewHtml(7)]))};
  assert.deepEqual(await feedbackForScore(teacher,null,{root}),[]);
  await refreshReviews(teacher,null,opts);
  assert.doesNotMatch(JSON.stringify(teacher),/讲解清晰|账号7/);
  const archived=structuredClone(teacher);
  await assert.rejects(refreshReviews(teacher,null,{root,load:async()=>{throw Error('timeout');}}),/timeout/);
  assert.deepEqual(teacher,archived);
  assert.equal((await feedbackForScore(teacher,null,{root}))[0].text,'讲解清晰，作业适中');
  authorizeReviews(root,{basis:'缩小范围',source_ids:['other']});
  assert.deepEqual(await feedbackForScore(teacher,null,{root}),[]);
  authorizeReviews(root,{basis:'限定来源',source_ids:['s-icourse']});
  await refreshReviews(teacher,null,{root,load:async()=>cheerioLoad(coursePageHtml([]))});
  assert.deepEqual(teacher.withdrawnReviews,[reviewSource(7).url]);
  assert.deepEqual(await feedbackForScore(teacher,null,{root}),[]);
  await assert.rejects(feedbackForScore(archived,null,{root}),/更新教师档案/);
});
test('原有 collectReviews 仍按授权课程页面收集并保留授权父来源',async t=>{
  const root=await workspace(t);
  const src=icourseSource();
  const t0=teacherRecord([src]);
  const page=coursePageHtml([reviewHtml(1),reviewHtml(2,{attrs:'hidden',content:'不可见'})]);
  assert.deepEqual(await collectReviews(t0,root,async()=>{throw Error('无许可不应访问');}),[]);
  authorizeReviews(root,{basis:'测试许可',source_ids:[src.id]});
  const rows=await collectReviews(t0,root,async url=>{
    assert.equal(url,COURSE_URL);
    return cheerioLoad(page);
  });
  assert.equal(rows.length,1);
  assert.equal(rows[0].url,`${COURSE_URL}#review-1`);
  assert.equal(rows[0].authorization_parent,src.id);
  assert.equal(rows[0].review,true);
});
