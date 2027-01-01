import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {mergeEvidence,newsFacts,collectEvidence} from '../scripts/collectors/evidence.mjs';
import {prepareCard,receiptInput,storedCard,evaluateCard,candidates,representativeRequest,cardRarity,cardLinks,model,engine,decisionData,dimensions} from '../scripts/lib/card.mjs';
import {tierOf} from '../site/assets/attribute-scale.mjs';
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
  assert.deepEqual(result.evidence,[]);
  const offline=await collectEvidence(t,{load:async()=>{throw Error('offline');},report:()=>{}});
  assert.deepEqual(offline.evidence,t.evidence);
});
test('不传AI概览正文，只保留未撤回课程，档案不外泄联系方式',()=>{
  const teacher={sources:[{url,facts:{units:['数学系'],roles:['系主任'],emails:['secret@example.org'],phones:['12345'],offices:['楼101'],ids:['secretid'],education:['硕士'],experience:['团队负责人，电话：12345']}}]};
  const summary={stale:true,overview:'历史研究',sections:[{title:'合作',text:'联合实验'}],courses:[{name:'高等数学',url}],sources:[{url:url+'#review-1',coverage:'link'}]};
  const now=new Date('2026-10-07T12:00Z');
  const prepared=prepareCard(teacher,summary,now);
  const state=prepared.payload.state;
  for(const text of ['数学系','系主任','硕士','高等数学'])assert(state.includes(text));
  for(const text of ['历史研究','联合实验'])assert(!state.includes(text));
  assert.doesNotMatch(state,/secret|12345|楼101|example.org/);
  teacher.withdrawnReviews=[url+'#review-1'];
  const after=prepareCard(teacher,summary,now),none=prepareCard(teacher,null,now);
  assert(!after.payload.state.includes('高等数学'));
  assert.equal(after.payload.state,none.payload.state);
  assert.equal(after.version,none.version);
  assert.notEqual(prepared.version,none.version);
});
test('cardLinks 汇总有效原链接，过滤噪声、点评、撤回、授权和未核实总结来源',()=>{
  const personal='https://home.example.org/';
  const teaching='https://faculty.example.edu.cn/me/zdylm/123/list/index.htm';
  const publication='https://pub.example.org/paper';
  const news='https://news.example.org/a';
  const confirmed='https://confirm.example.org/id';
  const withdrawn='https://withdrawn.example.org/x';
  const teacher={
    sources:[
      {url:personal,title:'个人主页',kind:'personal'},
      {url:teaching,title:'教学信息',kind:'teaching'},
      {url:'https://math.example.edu.cn/list.htm',title:'教师名录',kind:'college'},
      {url:'https://math.example.edu.cn/list2.htm',title:'名单',kind:'college'},
      {url:'https://faculty.ustc.edu.cn/system/resource/tsites/advancesearch.jsp?pageindex=1',title:'教师名录',kind:'faculty'},
      {url:'https://dslx.ustc.edu.cn/?menu=expertlist&year=2027',title:'导师一览表',kind:'admissions'},
      {url:'https://xspt.ustc.edu.cn/zsml/bszsml/index/2027',title:'博士名单',kind:'admissions'},
      {url:'https://pi-review.com/pis/1',title:'导师页',kind:'mentor'},
      {url:'https://icourse.club/course/9/#review-2',title:'点评',kind:'icourse',review:true},
      {url:'https://icourse.club/teacher/16828/',title:'点评教师页',kind:'icourse'},
      {url:'https://restricted.example.org/r',title:'授权点评',authorization_parent:'s0'},
      {url:withdrawn,title:'撤回来源'},
      {url:'javascript:alert(1)',title:'危险'},
    ],
    evidence:[fact('成果',news),fact('旧报道',withdrawn)],
    publications:[{id:'p1',title:'论文',sources:[{url:publication,title:'论文页',fetched_at:'2026-01-01T00:00:00Z'}]}],
    withdrawnSources:[withdrawn],
    summary:{
      sources:[
        {url:personal,title:'个人主页',navigation:true,coverage:'link'},
        {url:personal+'?utm_source=x',title:'重复主页',navigation:true,coverage:'link'},
        {url:news,title:'报道',navigation:false,coverage:'link'},
        {url:confirmed,title:'核实身份',navigation:false,coverage:'link'},
        {url:teaching,title:'教学信息',navigation:false,coverage:'link'},
        {url:'https://unrelated.example.org/other',title:'他人主页',navigation:false,coverage:'link'},
        {url:'https://icourse.club/course/9/',title:'点评页',navigation:false,coverage:'link'},
        {url:'https://math.example.edu.cn/list.htm',title:'教师名录',navigation:false,coverage:'link'},
      ],
      identities:[{url:confirmed,status:'confirmed'}],
    },
  };
  const links=cardLinks(teacher,teacher.summary);
  const byUrl=new Map(links.map(link=>[link.url,link]));
  assert.equal(byUrl.get(personal)?.required,true);
  assert.equal(links.filter(link=>link.url.startsWith(personal)).length,1);
  assert.equal(byUrl.get(teaching)?.required,true);
  assert.equal(byUrl.get(publication)?.required,true);
  assert.equal(byUrl.get(news)?.required,true);
  assert.equal(byUrl.get(confirmed)?.required,true);
  assert.equal(links.filter(link=>link.url===news).length,1);
  for(const banned of ['list.htm','list2.htm','advancesearch','expertlist','zsml','pi-review','icourse.club','restricted.example.org',withdrawn,'unrelated.example.org','javascript']){
    assert.ok(!links.some(link=>link.url.includes(banned)),banned);
  }
});
test('撤回的总结不提供任何链接或身份记录',()=>{
  const withdrawn='https://example.org/rev#review-1';
  const t={sources:[],withdrawnReviews:[withdrawn]};
  const summary={sources:[{url:withdrawn,title:'原帖'},{url:'https://only-summary.example.org/x',title:'来源',navigation:true}],identities:[{url:'https://confirm.example.org/id',status:'confirmed'}]};
  assert.deepEqual(cardLinks(t,summary),[]);
});
test('科研活力按北京时间回溯三年，闰日回退到二月末；复用按原日期检查材料',()=>{
  const t={sources:[],evidence:[fact('科研项目完成')]};
  const at=s=>prepareCard(t,null,new Date(s));
  assert.equal(at('2026-12-31T15:59Z').period.from,'2023-12-31');
  const jan=at('2026-12-31T16:00Z');
  assert.deepEqual(jan.period,{type:'rolling',from:'2024-01-01',to:'2027-01-01'});
  assert.equal(at('2024-02-29T03:00Z').period.from,'2021-02-28');
  const input=at('2027-07-15T04:30Z');
  assert.equal(input.period.from,'2024-07-15');
  const receipt={asOf:input.period.to,created:'2027-07-16T01:00Z',version:input.version};
  assert.equal(receiptInput(t,null,receipt).version,input.version);
  assert.notEqual(at('2027-07-16T04:30Z').version,input.version);
  t.evidence=[];
  assert.notEqual(receiptInput(t,null,receipt).version,input.version);
});
const input=prepareCard({sources:[],evidence:[fact('指导学生参加全国竞赛获得一等奖')]},null,new Date('2026-05-01T00:00Z'));
const grade=(choice,confidence=.9)=>({type:'choice',choice,confidence});
const score=(points,confidence=.9,missing=.5)=>({type:'score',score:points/37.5,confidence,probabilities:{'未记载':missing}});
const ballot=(answers={})=>({model:'d3-turbo',usage:{},answers:{...Object.fromEntries(Array.from({length:18},(_,i)=>['axis'+i,{type:'score',score:0,confidence:.9,probabilities:{'未记载':1}}])),rarity:grade('SR'),...answers}});

test('新增证据保留上次评分，更新时间不触发补评，删除、撤回或改名不展示',()=>{
  const t={id:'t1',name:'教师甲',sources:[],evidence:[fact('项目成果')]};
  const summary={sources:[],verified_at:'2026-01-01'};
  const original=prepareCard(t,summary,new Date('2026-01-01'));
  const receipt={id:t.id,version:original.version,asOf:original.period.to,identity:original.identity,materials:original.materials,runs:[ballot({axis0:score(75)})],final:{answers:Object.fromEntries(dimensions.map((_,i)=>['axis'+i,{score:i===0?3:0}]))}};
  summary.verified_at='2027-02-01';
  assert.equal(storedCard(t,summary,receipt).pending,false);
  t.evidence.push(fact('新增研究进展'));
  assert.equal(storedCard(t,summary,receipt).pending,true);
  assert.equal(storedCard(t,summary,receipt).card.axes[0].value,75);
  assert.equal(storedCard({...t,name:'教师乙'},summary,receipt),null);
  assert.equal(storedCard({...t,withdrawnSources:[url]},summary,receipt),null);
  t.evidence.shift();
  assert.equal(storedCard(t,summary,receipt),null);
});
test('原始四档最高150，最近两分差12可取，超过12不取',()=>{
  const runs=[0,12,40].map(n=>ballot({axis0:{score:4},axis1:score(n),axis2:score(n*1.1)}));
  const values=candidates(runs).map(a=>[a.label,a.value]);
  assert.deepEqual(values.slice(0,2),[['学术影响',150],['科研活力',6]]);
  assert.ok(!values.some(([label])=>label==='原创突破'));
});
test('三轮取最近两分，同差取中位，不按未记载筛',()=>{
  const tally=points=>({type:'score',score:points/37.5,confidence:.5,probabilities:{'未记载':.9}});
  const runs=[
    ballot({axis0:tally(50),axis1:tally(50),axis2:tally(50),axis3:tally(100)}),
    ballot({axis0:tally(55),axis1:tally(60),axis2:tally(70),axis3:tally(100)}),
    ballot({axis0:tally(150),axis1:tally(70),axis2:tally(150),axis3:tally(100)}),
  ];
  const pool=candidates(runs);
  const value=key=>pool.find(axis=>axis.key===key)?.value;
  assert.equal(value('axis0'),53);
  assert.equal(value('axis1'),60);
  assert.equal(value('axis2'),undefined);
  assert.equal(value('axis3'),100);
  const even=ballot({axis4:tally(0)});
  const spread=[even,ballot({axis4:tally(40)}),ballot({axis4:tally(80)})];
  assert.equal(candidates(spread).find(axis=>axis.key==='axis4'),undefined);
  assert.equal(candidates([ballot({axis4:tally(60)})]).find(axis=>axis.key==='axis4').value,60);
  assert.equal(candidates([ballot({axis4:tally(60)}),ballot({axis4:tally(60)})]).find(axis=>axis.key==='axis4').value,60);
  assert.equal(pool.find(axis=>axis.key==='axis0').label,'学术影响');
  assert.equal(pool.find(axis=>axis.key==='axis0').audit.meanMissing,.9);
});
test('代表性请求逐项显示分数和缺失概率，以个人事实优先且不传稀有度',()=>{
  const pool=[
    {key:'axis0',label:'学术影响',value:60,audit:{meanMissing:.25}},
    {key:'axis1',label:'科研活力',value:80,audit:{meanMissing:.01}},
  ];
  const request=representativeRequest(input.payload.state,pool);
  assert.equal(request.model,model);
  assert.deepEqual(Object.keys(request.questions),['axis0','axis1']);
  assert.equal(request.questions.axis0.type,'score');
  assert.deepEqual(request.questions.axis0.criteria,['无依据','不具代表性','一般','有代表性','最突出特征']);
  assert.match(request.state,/60\s*分/);
  assert.match(request.state,/25\.00%/);
  assert.match(request.state,/80\s*分/);
  assert.match(request.state,/1\.00%/);
  assert.match(request.questions.axis0.instructions,/个人事实/);
  assert.doesNotMatch(request.state,/稀有度|SSR/);
});
test('按属性分乘金3银2铜1选六，保留原分与推荐数据，合格项不足补问号',()=>{
  const votes=Array.from({length:18},(_,i)=>['axis'+i,score([40,60,76,145,90,42,85,45,79][i]??0)]);
  const runs=[ballot(Object.fromEntries(votes)),ballot(Object.fromEntries(votes)),ballot(Object.fromEntries(votes))];
  const pool=candidates(runs);
  assert.equal(pool.length,18);
  const reps={axis0:1,axis1:2,axis2:2.5,axis3:3,axis4:4,axis5:3.1,axis6:3.5,axis7:3.7};
  const final={model:engine,usage:{},answers:Object.fromEntries(pool.map(axis=>[axis.key,{type:'score',score:reps[axis.key]??0,confidence:.9,probabilities:{}}]))};
  const receipt={version:input.version,runs,final,feedbackCount:2};
  const card=evaluateCard(input,receipt);
  assert.deepEqual(card.axes.map(axis=>axis.label),['科研活力','人才培养','课堂口碑','科研资源','原创突破','交叉广度']);
  assert.deepEqual(evaluateCard(input,{...receipt,feedbackCount:0}).axes.map(a=>a.label),['科研活力','人才培养','课程教学','科研资源','原创突破','交叉广度']);
  assert.deepEqual(card.axes.map(axis=>axis.value),[60,45,85,79,76,145]);
  assert.equal(receipt.final.answers.axis4.score,4);
  assert.equal(card.engine,engine);
  assert.equal(card.grade,'SR');
  assert.ok(!('basis' in card.axes[0]));
  assert.equal(evaluateCard(input,{...receipt,version:'old'}),null);
  assert.equal(evaluateCard(input,{...receipt,runs:runs.slice(0,2)}),null);
  const single=structuredClone(runs[0]);
  assert.deepEqual(evaluateCard(input,{...receipt,runs:[single]}),card);
  delete single.answers.axis1;
  assert.equal(evaluateCard(input,{...receipt,runs:[single]}),null);
  const incomplete={...receipt,final:{answers:{...final.answers}}};
  delete incomplete.final.answers.axis15;
  assert.deepEqual(evaluateCard(input,incomplete),card);
  assert.deepEqual(evaluateCard(input,{...receipt,final:undefined}),card);
  const numeric={...receipt,final:{answers:{...final.answers,axis0:1}}};
  assert.deepEqual(evaluateCard(input,numeric),card);
  const choice={...receipt,final:{answers:{...final.answers,axis0:{choice:'有代表性'}}}};
  assert.deepEqual(evaluateCard(input,choice),card);
  const few={version:input.version,runs:[0,60,120].map(n=>ballot(Object.fromEntries(votes.map(([key])=>[key,score(key==='axis0'?60:n)])))),final};
  const padded=evaluateCard(input,few);
  assert.deepEqual(padded.axes.map(axis=>axis.label),['学术影响','?','?','?','?','?']);
  assert.deepEqual(padded.axes.map(axis=>axis.value),[60,null,null,null,null,null]);
});
test('公开概率按档位而非接口键序排列，包含未上卡的维度，排除内部字段',()=>{
  assert.deepEqual(Object.keys(tierOf).sort(),dimensions.map(([label])=>label).sort());
  const probabilities=keys=>Object.fromEntries(keys.map((k,i)=>[k,i===0?.7:i===1?.3:0]).reverse());
  const answers=Object.fromEntries(Object.entries(input.payload.questions).map(([key,q])=>[key,{type:q.type,score:.3,confidence:.7,probabilities:probabilities(Array.isArray(q.criteria)?q.criteria:Object.keys(q.criteria))}]));
  const runs=[1,2,3].map(()=>({answers,fingerprint:'private'}));
  const rep=representativeRequest('',candidates(runs));
  const final={answers:Object.fromEntries(Object.entries(rep.questions).map(([key,q])=>[key,{score:.3,probabilities:probabilities(q.criteria)}]))};
  const data=decisionData({runs,final});
  assert.equal(data.dimensions.length,18);
  const classroom=data.dimensions.find(d=>d.label==='课堂口碑');
  assert.equal(classroom.unavailable,true);
  assert.deepEqual(classroom.runs,[]);
  assert.deepEqual(data.dimensions[17].runs[0].probabilities,[.7,.3,0,0,0]);
  assert.deepEqual(data.dimensions[17].representation.probabilities,[.7,.3,0,0,0]);
  assert.equal(decisionData({runs}).dimensions[17].representation,null);
  delete final.answers.axis17;
  assert.equal(decisionData({runs,final}).dimensions[17].representation,null);
  assert.deepEqual(decisionData({runs,final}).dimensions[0].representation.probabilities,[.7,.3,0,0,0]);
  assert.doesNotMatch(JSON.stringify(data),/private/);
});
test('稀有度只按模型多数决，分歧和低置信单票不评级',()=>{
  const runs=['SR','SSR','SSR'].map(c=>ballot({rarity:grade(c)}));
  assert.equal(cardRarity(runs),'SSR');
  assert.equal(cardRarity(runs.slice(0,2)),null);
  assert.equal(cardRarity([ballot({rarity:grade('EX',.4)})]),null);
  assert.equal(cardRarity([ballot({rarity:grade('EX',.82)})]),'EX');
});
