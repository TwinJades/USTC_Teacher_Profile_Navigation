import test from 'node:test';
import assert from 'node:assert/strict';
import {profileCatalog} from '../site/assets/catalog.mjs';
import {archiveData} from '../site/assets/sources.mjs';

const fetched='2026-12-30T00:00:00.000Z';
const src=(url,title='公开页面')=>({url,title,fetched_at:fetched});

function sample(){
 return {
  id:'t0123456789abcdef',
  name:'李明',
  sources:[{url:'https://faculty.ustc.edu.cn/a/index.htm',kind:'faculty',title:'主页',fetched_at:fetched}],
  education:['2010 年获中国科学技术大学博士学位'],
  experience:['2015 年起任教授'],
  honors:['国家杰出青年科学基金获得者'],
  withdrawnReviews:['https://icourse.club/course/9/#review-2'],
  publications:[
   {id:'p2',title:'Second Paper',year:2024,venue:'Journal B',doi:'10.1000/xyz.1',authors:['李明','王五'],role:'第一作者',
    sources:[src('https://journal.example/paper2','论文页 2'),src('javascript:alert(1)','危险链接')],internal:'secret'},
   {id:'p1',title:'Old Paper',year:2021,doi:'doi:10.5555/ABC',
    sources:[src('https://journal.example/paper1','论文页 1'),src('https://icourse.club/course/9/#review-2','撤回点评')]},
   {id:'p3',title:'No Year Paper',sources:[src('https://example.org/noyear','无年份来源')]},
   {id:'p4',title:'',year:2020,sources:[src('https://example.org/blank')]},
   {id:'p5',title:'Another 2024',year:2024,venue:'',authors:[],role:'',sources:[]},
  ],
  evidence:[
   {type:'成果与奖励',text:'李明在顶级期刊发表论文。',sources:[src('https://news.ustc.edu.cn/a','报道'),{url:'https://icourse.club/search/?q=李',title:'搜索'}],publication_id:'p2',content_hash:'abc'},
   {type:'成果与奖励',text:'李明在顶级期刊发表论文。',sources:[src('https://other.example/x')]},
   {type:'荣誉奖励',text:'国家杰出青年科学基金获得者',sources:[src('https://news.ustc.edu.cn/honor')]},
   {type:'教育背景',text:'教育背景：2010年获中国科学技术大学博士学位',sources:[src('https://news.ustc.edu.cn/edu')]},
   {type:'科研',text:'国家杰出青年科学基金获得者',sources:[src('https://other.example/honor')]},
   {type:'学生指导',text:'指导学生获得全国竞赛一等奖。',sources:[src('https://news.ustc.edu.cn/guide')]},
   {type:'课程教学',text:'主讲《近代物理实验》课程。',sources:[src('https://news.ustc.edu.cn/course')]},
   {type:'项目与应用',text:'主持国家自然科学基金项目。',sources:[src('https://news.ustc.edu.cn/project')]},
   {type:'科研',text:'研究兴趣包括量子信息。',sources:[src('https://news.ustc.edu.cn/research')],publication_id:'missing-id'},
  ],
 };
}

test('档案事实按类别分组，剔除与结构化履历荣誉重复的条目并保留公开出处',()=>{
 const data=archiveData(sample());
 assert.deepEqual(data.evidenceGroups.map(g=>g.type),['成果与奖励','项目与应用','学生指导','课程教学','科研']);
 assert.equal(data.counts.evidence,5);
 const award=data.evidenceGroups.find(g=>g.type==='成果与奖励');
 assert.equal(award.items.length,1);
 assert.equal(award.items[0].anchor,'archive-evidence-1');
 assert.deepEqual(award.items[0].sources.map(s=>s.url),['https://news.ustc.edu.cn/a']);
 assert.equal(award.items[0].publication.anchor,'archive-pub-1');
 const research=data.evidenceGroups.find(g=>g.type==='科研');
 assert.equal(research.items.length,1);
 assert.equal(research.items[0].publication,null);
 for(const group of data.evidenceGroups){
  for(const item of group.items){
   assert.ok(!('publication_id' in item));
   assert.ok(!('content_hash' in item));
   assert.equal(item.publication_id,undefined);
  }
 }
});

test('成果按年份倒序折叠分组，缺失字段留空，DOI 规范为可点击链接',()=>{
 const data=archiveData(sample());
 assert.equal(data.counts.publications,4);
 assert.deepEqual(data.years.map(y=>[y.label,y.items.length]),[['2024 年',2],['2021 年',1],['年份未标注',1]]);
 const [first,second]=data.years[0].items;
 assert.equal(first.anchor,'archive-pub-1');
 assert.equal(first.doi,'10.1000/xyz.1');
 assert.equal(first.doiUrl,'https://doi.org/10.1000/xyz.1');
 assert.deepEqual(first.authors,['李明','王五']);
 assert.equal(first.role,'第一作者');
 assert.deepEqual(first.sources.map(s=>s.url),['https://journal.example/paper2']);
 assert.deepEqual(first.related.map(r=>r.anchor),['archive-evidence-1']);
 assert.ok(!('id' in first));
 assert.ok(!('internal' in first));
 const bare=second;
 assert.equal(bare.venue,'');assert.deepEqual(bare.authors,[]);assert.equal(bare.role,'');assert.deepEqual(bare.sources,[]);assert.deepEqual(bare.related,[]);
 const old=data.years[1].items[0];
 assert.equal(old.doi,'10.5555/ABC');
 assert.equal(old.doiUrl,'https://doi.org/10.5555/ABC');
 assert.deepEqual(old.sources.map(s=>s.url),['https://journal.example/paper1']);
 const serialized=JSON.stringify(data);
 for(const secret of ['p2','p1','missing-id','content_hash','secret','撤回点评','search/?q=']){
  assert.ok(!serialized.includes(secret),`不应展示内部字段或受限来源：${secret}`);
 }
});

test('论文来源进入来源导航，受限来源在档案与导航中均被排除',()=>{
 const teacher=sample();
 const pages=profileCatalog(teacher);
 const paper=pages.find(p=>p.url==='https://journal.example/paper2');
 assert.ok(paper);
 assert.equal(paper.group,'科研与学术成果');
 assert.equal(paper.title,'论文页 2');
 assert.ok(pages.some(p=>p.url==='https://example.org/noyear'));
 assert.ok(!pages.some(p=>p.url.includes('review-2')));
 assert.ok(!pages.some(p=>p.url.includes('icourse.club/search')));
});

test('无论文与事实时模型为空，缺失年份与无效年份安全处理',()=>{
 assert.deepEqual(archiveData({sources:[]}),{evidenceGroups:[],years:[],counts:{evidence:0,publications:0}});
 const data=archiveData({
  sources:[],
  publications:[
   {id:'a',title:'Bad Year',year:'2024',sources:[]},
   {id:'b',title:'Zero Year',year:0,sources:[]},
   {id:'c',title:'Valid',year:2020,doi:'https://doi.org/10.1/abc',sources:[]},
  ],
 });
 assert.equal(data.years.length,2);
 assert.equal(data.years[0].label,'2020 年');
 assert.equal(data.years[0].items[0].doiUrl,'https://doi.org/10.1/abc');
 const unknown=data.years[1];
 assert.equal(unknown.label,'年份未标注');
 assert.deepEqual(unknown.items.map(i=>i.title),['Bad Year','Zero Year']);
});
