import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {mergeEvidence,newsFacts,collectEvidence} from '../scripts/collectors/evidence.mjs';
import {prepareCard,evaluateCard,ratingRequest,cardRarity,rarityVersion,engine,reviewPlan} from '../scripts/lib/card.mjs';
import {teacherFingerprint} from '../scripts/ai/version.mjs';

const url='https://example.ustc.edu.cn/2025/0101/c1a2/page.htm';
const fact=(text,source=url)=>({type:'科研',text,sources:[{title:'公开报道',url:source,fetched_at:'2026-01-01T00:00:00Z'}]});
test('姓名命中不等于同一人，按句核对归属',()=>{
  const $=load('<div class="v_news_content"><p>化学学院李明获得教学奖。物理学院李明指导学生完成科研项目。李明发表论文。</p></div>');
  assert.deepEqual(newsFacts($,'李明',['物理学院'],[]),['物理学院李明指导学生完成科研项目。']);
});
test('合并同一论文多个出处，不因只有年份相同合并其他论文',()=>{
  const first=fact('作者 (2025). Measuring the motion of distant galaxies. Journal A');
  const copy=fact('论文 (2025) Measuring the motion of distant galaxies · Journal A',url+'?alt=2');
  const other=fact('论文 (2025) Measuring the motion of nearby galaxies · Journal A');
  const merged=mergeEvidence([first,copy,other]);
  assert.deepEqual(merged.map(m=>m.sources.length),[2,1]);
  assert.equal(teacherFingerprint({evidence:[first]}),teacherFingerprint({evidence:[{...first,sources:[{...first.sources[0],fetched_at:'2026-02-01'}]}]}));
  assert.notEqual(teacherFingerprint({evidence:[first]}),teacherFingerprint({evidence:[other]}));
});
test('个人页邮箱冲突不归档，网络错误保留此前证据',async()=>{
  const t={name:'李明',sources:[{kind:'college',url,facts:{emails:['teacher@ustc.edu.cn']}}],evidence:[fact('研究成果报道')]};
  const result=await collectEvidence(t,{load:async u=>{if(u!==url)throw Error('offline');return load('<title>李明</title><main>other@ustc.edu.cn<p>发表了大量有影响力的学术论文。</p></main>')},report:()=>{}});
  assert.deepEqual(result.evidence,t.evidence);
});
test('竞赛指导不计作授课，缺项不按零分或发评级',()=>{
  const input=prepareCard({sources:[],evidence:[fact('指导学生参加全国竞赛获得一等奖')]},null,2026);
  const selection={answers:Object.fromEntries(Object.keys(input.payload.questions).map(k=>[k,{choice:'b0'}]))};
  const req=ratingRequest(input,selection);
  assert(!req.questions.axis2);
  for(const k of Object.keys(req.questions))selection.answers[k]={score:3,probabilities:{'未记载':0}};
  const card=evaluateCard(input,[selection,selection]);
  assert.equal(card.axes[2].value,null);assert.equal(card.axes[5].value,75);assert.equal(cardRarity('other',input).grade,null);
});

test('稀有度独立于缺项，人工典藏不覆盖模型原判或影响同名档案',()=>{
  const input=prepareCard({name:'常进',sources:[],evidence:[fact('指导学生获奖')]},null,2026);
  const run=choice=>({model:engine,answers:{rarity:{choice}}});
  const receipt={version:rarityVersion(input),runs:[run('SSR'),run('SSR')]};
  assert.deepEqual(cardRarity('t368028baff3f2cef',input,receipt),{grade:'EX',modelGrade:'SSR',manual:true});
  assert.equal(cardRarity('other',input,receipt).grade,'SSR');
  assert.equal(cardRarity('other',input,{...receipt,version:'old'}).grade,null);
  for(const choices of [['N','R'],['unknown','unknown']])assert.equal(cardRarity('other',input,{...receipt,runs:choices.map(run)}).grade,null);
  assert.equal(cardRarity('other',input,{...receipt,runs:['SR','SSR','SR'].map(run)}).grade,'SR');
});

test('依据不一致时只加评争议维度，第三次支持接近的分数时采用中位数',()=>{
  const input=prepareCard({sources:[],evidence:[fact('研究获奖'),fact('公开论文')]},null,2026);
  const vote=(choice,score,confidence)=>({axes:[0],answers:{basis0:{choice,confidence},axis0:{score,confidence,probabilities:{'未记载':0}}}});
  const runs=[vote('b0',2,.4)];
  const rarity=[{answers:{rarity:{choice:'SR',confidence:.9}}}];
  assert.deepEqual(reviewPlan(input,runs,rarity),{axes:[0],rarity:false});
  runs.push(vote('b1',4,.8));
  assert.deepEqual(reviewPlan(input,runs,rarity).axes,[0]);
  runs.push(vote('b0',2.2,.9));
  assert.deepEqual(reviewPlan(input,runs,rarity).axes,[]);
  assert.equal(evaluateCard(input,runs).axes[0].value,55);
  runs[2]=vote('b0',3,.9);
  assert.equal(evaluateCard(input,runs).axes[0].value,null);
});
