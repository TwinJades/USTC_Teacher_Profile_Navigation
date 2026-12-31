import {read,save,pool} from './lib/store.mjs';
import {check} from './lib/views.mjs';
import {collectEvidence} from './collectors/evidence.mjs';

const ids=[...new Set(process.argv.slice(2))];
if(!ids.length||ids.some(id=>!/^t[0-9a-f]{16}$/.test(id)))throw Error('npm run evidence -- 教师ID [教师ID …]');
await pool(ids,3,async id=>{
  const path=`data/teachers/${id}.json`;
  const t=await read(path);
  if(!t)throw Error(`无档案 ${id}`);
  const {evidence,checked,errors}=await collectEvidence(t);
  if(evidence.length||t.evidence){
    if(JSON.stringify(t)!==JSON.stringify(await read(path)))throw Error(`档案已被修改 ${id}`);
    t.evidence=evidence;
    check(t);
    await save(path,t);
  }
  console.log(t.name,id,{checked,errors,facts:evidence.length,links:new Set(evidence.flatMap(e=>e.sources.map(s=>s.url))).size});
});
