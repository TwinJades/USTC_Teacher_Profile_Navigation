import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedProfiles,archiveSources} from '../scripts/lib/archive.mjs';
import {splitArchive} from '../scripts/lib/publications.mjs';
import {cardMaterials} from '../scripts/lib/card-materials.mjs';
import {teacherFingerprint} from '../scripts/ai/version.mjs';
import {project} from '../scripts/lib/views.mjs';
import {makeSource} from '../scripts/lib/web.mjs';

const url='https://example.ustc.edu.cn/profile/page.htm';
const source=makeSource({kind:'college',title:'教师介绍',url},'个人主页');
const teacher={name:'测试',id:'t0000000000000000',sources:[source]};
test('只回采本轮有明确归属的个人入口，拒绝历史、同名、被排除和未核实链接',()=>{
  const good={url,title:'个人页',kind:'faculty',navigation:true};
  const ref=n=>({...good,url:`${url}?id=${n}`});
  const summary={sources:[good,ref(2),{...ref(3),navigation:false},{...ref(4),coverage:'excluded'},{...ref(5),kind:'lab'}],library:[ref(6)],identities:[{...ref(2),status:'rejected'}]};
  assert.deepEqual(verifiedProfiles(teacher,summary),[good]);
  const withdrawn=url+'#review-9';
  assert.deepEqual(verifiedProfiles({...teacher,withdrawnReviews:[withdrawn]},{...summary,sources:[good,{url:withdrawn}]}),[]);
});

test('同一论文只产生一条评分材料，保留全部公开出处，时间戳不影响版本',()=>{
  const text='论文 (2025) Measuring the motion of distant galaxies · Journal A';
  const entries=[url,url+'?other=1'].map(u=>({type:'科研',text,sources:[{url:u,title:'研究',fetched_at:source.fetched_at}]}));
  const t={...teacher,...splitArchive(entries)};
  assert.equal(project(t).publications.length,1);
  assert.equal(t.evidence.length,0);
  assert.equal(archiveSources(t).length,2);
  assert.equal(cardMaterials(t).length,1);
  const before=teacherFingerprint(t);
  t.publications[0].sources[0].fetched_at='2026-01-01T00:00:00Z';
  assert.equal(teacherFingerprint(t),before);
  t.publications[0].title+=': a revision';
  assert.notEqual(teacherFingerprint(t),before);
  assert.throws(()=>project({...t,evidence:[{...entries[0],publication_id:'bad'}]}),/不存在的论文/);
});
