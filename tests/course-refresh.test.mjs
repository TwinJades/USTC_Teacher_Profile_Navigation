import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {teachingPages} from '../scripts/collectors/teaching.mjs';
import {reviewedCourseMetadata} from '../scripts/lib/course-refresh.mjs';

const root='https://faculty.ustc.edu.cn/test/zh_CN/';
const teacher={name:'测试教师',id:'t0000000000000000',sources:[{url:root+'index.htm',kind:'faculty',fulltext:true,links:[{url:root+'skxx/1/list/index.htm',kind:'teaching',title:'授课信息'}]}]};
test('授课入口按教师路径翻页，排除其他教师和重复课，不虚构课号',async()=>{
  const [s]=await teachingPages(teacher,async url=>load(`<title>中国科学技术大学 测试教师--中文主页--授课信息</title><a href="../content/1.htm#skxx">[1]试验课,春学期,2024-2025,40.0,2.0</a><a href="/other/zh_CN/skxx/1/content/8.htm">他人</a><a href="index2.htm">下一页</a>${url.endsWith('index2.htm')?'<a href="../content/2.htm">研讨课,</a>':''}`));
  assert.deepEqual(s.courses.map(c=>[c.name,c.terms,c.code]),[['试验课',['2024-2025 春学期'],''],['研讨课',[],'']]);
  await assert.rejects(teachingPages(teacher,async()=>load('<title>其他教师</title>')),/姓名不符/);
});
test('只补充已核对教师及课程的客观元数据，拒绝同名异号和新候选',async()=>{
  const url='https://icourse.club/teacher/1/',course={name:'研讨课',url:'https://icourse.club/course/7/',code:'A'};
  const s={sources:[],identities:[{url,status:'confirmed'}],courses:[course]};
  const load=async()=>({title:teacher.name,name:teacher.name,pageErrors:[],courseErrors:[],courseCount:2,courses:[{...course,review_count:2},{...course,url:'https://icourse.club/course/8/'}]});
  const [row]=await reviewedCourseMetadata(teacher,s,load);
  assert.deepEqual(row.source.courses,[{...course,review_count:2}]);
  const joint={...course,name:'研讨课（测试教师、其他教师）'};
  const [match]=await reviewedCourseMetadata(teacher,{...s,courses:[joint]},load);
  assert.equal(match.source.courses[0].name,'研讨课');
  assert.deepEqual(await reviewedCourseMetadata(teacher,{...s,courses:[{...course,name:'研讨课（其他教师）'}]},load),[]);
  assert.deepEqual(await reviewedCourseMetadata(teacher,{...s,courses:[{...course,code:'B'}]},load),[]);
  assert.deepEqual(await reviewedCourseMetadata(teacher,{...s,identities:[...s.identities,{url,status:'rejected'}]},load),[]);
});
