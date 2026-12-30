import test from 'node:test';
import assert from 'node:assert/strict';
import {makeSource,absolute} from '../scripts/lib/web.mjs';
import {reconcile} from '../scripts/lib/registry.mjs';
import {screen,recover} from '../scripts/lib/maintenance.mjs';
import {ageGroup,project,check} from '../scripts/lib/views.mjs';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,rm,symlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {read,save} from '../scripts/lib/store.mjs';
import {attest} from '../scripts/run-models.mjs';
const row=(key,name='同名',unit='学院甲')=>({name,anchors:[key],source:makeSource({kind:'faculty',url:`https://faculty.ustc.edu.cn/${key}/`,title:'名录',facts:{units:[unit]}},name)});
const reject=(...args)=>assert.fail(args.join(' '));
test('无总结教师的构建产物保留原始来源，评课搜索只作导航',async t=>{
  await mkdir('.task-work',{recursive:true});
  const cwd=await mkdtemp('.task-work/navigation-');
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  await symlink(resolve('site'),resolve(cwd,'site'),'junction');
  const [teacher]=reconcile([],{faculty:[row('directory')]},reject);
  const path=`data/teachers/${teacher.id}.json`;
  await save(`${cwd}/${path}`,teacher);
  execFileSync(process.execPath,[resolve('scripts/build.mjs')],{cwd});
  const detail=await read(`${cwd}/dist/${path}`);
  check(detail);
  assert.deepEqual(detail.sources,teacher.sources);
  assert.ok(detail.links.some(l=>l.url===`https://icourse.club/search/?q=${encodeURIComponent(teacher.name)}`));
});
test('同院同名不同公开身份不自动合并，后续同名记录不得串档',()=>{
 const p=reconcile([],{faculty:[row('one'),row('two')],admissions:[row('third')]},reject);
 assert.equal(p.length,3);
 const collision=[];reconcile(p,{faculty:[row('one','另一人')]},(...a)=>collision.push(a));assert.equal(collision[0][1],'identity');assert.equal(p[0].name,'同名');
});
test('单人多源关联与稳定链接',()=>{
 const a=row('a'),b=row('b');const [p]=reconcile([],{faculty:[a],colleges:[b]},reject);assert.equal(p.sources.length,2);
 const updated=reconcile([p],{colleges:[b]},reject);assert.equal(updated.length,1);assert.equal(updated[0].id,p.id);assert.equal(project(p).links.length,1);
});
test('跨年与未知出生年',()=>{assert.equal(ageGroup(1991,2025),'35 岁以下');assert.equal(ageGroup(1991,2026),'35–44 岁');assert.equal(ageGroup(undefined),'未公开');});
test('单院100变3隔离，其他学院正常',()=>{
 const issues=[];const batch=screen([row('a'),row('b'),row('c'),row('x','新教师','学院乙')],'colleges',{'colleges/学院甲':100},(...a)=>issues.push(a));
 assert.deepEqual(batch.map(r=>r.name),['新教师']);assert.equal(issues[0][0],'colleges/学院甲');
});
test('未复查的故障不误报恢复',()=>{const old=[{source:'a.edu.cn',type:'link',message:'404 https://a.edu.cn/'}];assert.deepEqual(recover(old,new Map(),[]),[]);assert.deepEqual(recover(old,new Map(),['https://a.edu.cn/']),old);});
test('不发布受限平台或危险地址',()=>{for(const x of ['https://rstar.ustc.edu.cn/','javascript:x','https://localhost/','http://127.0.0.1/','https://x.com/?ticket=secret'])assert.equal(absolute(x),'');});
test('拒绝角色不符、强度缺失或非 high；只接收成功重试的完整输出',()=>{
 const a={model:'provider/m',effort:'high'},message={role:'assistant',provider:'provider',model:'m',stopReason:'stop',content:[{type:'text',text:'{"status":"ok"}'}]};
 const level=thinkingLevel=>({type:'thinking_level_change',thinkingLevel});
 for(const x of ['low','medium',undefined])assert.throws(()=>attest([level(x),{message}],a));
 assert.throws(()=>attest([level('high'),{message}],{...a,model:'provider/b'}));
 const failed={message:{...message,stopReason:'error'}};assert.throws(()=>attest([level('high'),failed],a));assert.equal(attest([level('high'),failed,{message}],a),'{"status":"ok"}');
});
