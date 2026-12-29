import {records,read} from './lib/store.mjs';
import {check,validateSummary} from './lib/views.mjs';
const people=await records();
if (!people.length)throw Error('缺少名录');
const keys=new Map();
let summaries=0;
for(const p of people){
  check(p);
  for(const s of p.sources)for(const key of s.facts?.ids??[]){
    if(!/^(faculty|dslx):\d+$/.test(key))continue;
    if(keys.has(key)&&keys.get(key)!==p.id)throw Error(`身份冲突：${key}`);
    keys.set(key,p.id);
  }
  const summary=await read(`data/summaries/${p.id}.json`);
  if(summary){validateSummary(summary);summaries++;}
}
console.log(`${people.length} 份教师档案，${keys.size} 个官方标识，${summaries} 份总结`);
