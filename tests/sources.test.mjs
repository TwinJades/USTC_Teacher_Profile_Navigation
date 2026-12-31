import test from 'node:test';
import assert from 'node:assert/strict';
import {profileCatalog,pageKey,isSearchEntry,httpUrl} from '../site/assets/catalog.mjs';
import {evidenceList,scoreBasisList} from '../site/assets/sources.mjs';

const fetched='2026-12-30T00:00:00.000Z';
const teacher={
 id:'t0123456789abcdef',
 sources:[
  {url:'https://faculty.ustc.edu.cn/a/zh_CN/index.htm',kind:'faculty',title:'A 主页',fetched_at:fetched,status:'ok',
   links:[
    {url:'https://icourse.club/search/?q=A',kind:'icourse',title:'按姓名搜索'},
    {url:'https://example.org/lab/',kind:'lab',title:'研究组'},
   ],
   courses:[{name:'课一',code:'001',url:'https://icourse.club/course/1/',terms:['2025春']}]},
  {url:'https://pi-review.com/pis/1',kind:'mentor',title:'受限点评来源',review:true},
 ],
 links:[
  {url:'https://faculty.ustc.edu.cn/a/zh_CN/index.htm/',kind:'faculty',title:'重复主页'},
  {url:'https://icourse.club/search-reviews/?q=A',kind:'icourse',title:'搜索点评'},
  {url:'https://icourse.club/teacher/939/',kind:'icourse',title:'同名候选'},
  {url:'https://example.org/home',kind:'personal',title:'个人主页'},
 ],
 courses:[{name:'课二',code:'',url:'https://icourse.club/course/2/',terms:['2025秋']}],
 library:[
  {url:'https://example.org/home?utm_source=x',title:'个人主页',kind:'personal',fetched_at:fetched,coverage:'link'},
  {url:'https://icourse.club/course/9/#review-2',title:'点评',kind:'icourse',fetched_at:fetched,coverage:'link'},
  {url:'https://icourse.club/course/10/',title:'受限',kind:'icourse',fetched_at:fetched,coverage:'excluded'},
 ],
 evidence:[{type:'任职',text:'某事实',sources:[
  {url:'https://example.org/proof',title:'证明',fetched_at:fetched},
  {url:'https://icourse.club/search/?q=A',title:'搜索'},
 ]}],
 icourse_candidates:['https://icourse.club/teacher/13537/'],
 withdrawnReviews:['https://icourse.club/course/9/#review-2'],
 summary:{
  sources:[
   {source_id:'s1',url:'https://faculty.ustc.edu.cn/a/zh_CN/index.htm',title:'A',fetched_at:fetched,coverage:'full'},
   {source_id:'s2',url:'https://icourse.club/search/?q=A',title:'搜索',fetched_at:fetched,coverage:'link'},
   {source_id:'s3',url:'https://icourse.club/course/9/#review-2',title:'点评',fetched_at:fetched,coverage:'link'},
   {source_id:'s4',url:'https://icourse.club/course/9/#review-3',title:'点评',fetched_at:fetched,coverage:'link'},
   {source_id:'s5',url:'https://example.org/blocked',title:'受限',fetched_at:fetched,coverage:'excluded'},
   {source_id:'s6',url:'https://icourse.club/teacher/939/',title:'同名候选',fetched_at:fetched,coverage:'link'},
  ],
  identities:[{url:'https://icourse.club/teacher/939/',status:'ambiguous'}],
 },
};

test('来源整合按 pageKey 去重并排除搜索入口、候选、受限和撤回来源',()=>{
 const pages=profileCatalog(teacher);
 const urls=pages.map(p=>p.url);
 const has=url=>urls.includes(url);
 assert.ok(has('https://faculty.ustc.edu.cn/a/zh_CN/index.htm'));
 assert.ok(has('https://example.org/lab/'));
 assert.ok(has('https://example.org/home'));
 assert.ok(has('https://example.org/proof'));
 assert.ok(has('https://icourse.club/course/1/'));
 assert.ok(has('https://icourse.club/course/2/'));
 assert.ok(has('https://icourse.club/course/9/'));
 assert.equal(pages.filter(p=>p.key===pageKey('https://example.org/home')).length,1);
 assert.equal(pages.filter(p=>pageKey(p.url)===pageKey('https://faculty.ustc.edu.cn/a/zh_CN/index.htm')).length,1);
 assert.ok(!pages.some(p=>isSearchEntry(p.url)));
 assert.ok(!pages.some(p=>/teacher\/(?:939|13537)/.test(p.url)));
 assert.ok(!pages.some(p=>p.url.includes('/course/10/')));
 assert.ok(!pages.some(p=>p.url.includes('/blocked')));
 assert.ok(!pages.some(p=>p.url.includes('pi-review.com')));
 const nine=pages.find(p=>p.key===pageKey('https://icourse.club/course/9/#review-3'));
 assert.deepEqual(nine.refs.map(r=>r.n),[4]);
 assert.equal(pages.find(p=>p.key===pageKey('https://faculty.ustc.edu.cn/a/zh_CN/index.htm')).refs[0].n,1);
 assert.equal(profileCatalog(teacher,{summary:teacher.summary,historical:true}).length,2);
});

test('无总结时来源仍含 links、courses、来源内链与 evidence',()=>{
 const bare={...teacher,summary:undefined,library:undefined};
 const urls=profileCatalog(bare).map(p=>p.url);
 assert.ok(urls.includes('https://example.org/lab/'));
 assert.ok(urls.includes('https://icourse.club/course/1/'));
 assert.ok(urls.includes('https://icourse.club/course/2/'));
 assert.ok(urls.includes('https://example.org/home'));
 assert.ok(urls.includes('https://example.org/proof'));
 const keys=new Set(profileCatalog(bare).map(p=>p.key));
 const evidence=evidenceList(bare,keys);
 assert.equal(evidence.length,1);
 assert.deepEqual(evidence[0].sources.map(s=>s.url),['https://example.org/proof']);
});

test('试评依据只在有效评分且有 basis 时展示，并拒绝非 HTTP 链接',()=>{
 const score={axes:[
  {label:'学术影响',value:75,level:'有代表性研究成果',basis:{text:'代表性论文',url:'https://example.org/paper'}},
  {label:'科研活力',value:null,basis:{text:'应忽略',url:'https://example.org/x'}},
  {label:'教学建设',value:50,unstable:true,level:'有多门课',basis:{text:'应忽略'}},
  {label:'交叉广度',value:25,a:'',basis:{text:'总结片段',url:null}},
  {label:'实践转化',value:100,basis:{text:'危险链接',url:'javascript:alert(1)'}},
  {label:'育人参与',value:0,basis:'无对象'},
 ]};
 const axes=scoreBasisList(score);
 assert.deepEqual(axes.map(a=>a.label),['学术影响','交叉广度','实践转化']);
 assert.equal(axes[0].url,'https://example.org/paper');
 assert.equal(axes[1].url,'');
 assert.equal(axes[1].text,'总结片段');
 assert.equal(axes[2].text,'危险链接');
 assert.equal(axes[2].url,'');
 assert.deepEqual(scoreBasisList({axes:[{label:'x',value:null}]}),[]);
 assert.deepEqual(scoreBasisList(null),[]);
 assert.equal(httpUrl('ftp://example.org/x'),'');
});
