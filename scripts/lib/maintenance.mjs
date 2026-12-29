import {guard} from './registry.mjs';
export function screen(rows,collector,sizes,report) {
  const allowed=[];
  const grouped=Map.groupBy(rows,r=>collector==='colleges'?r.source.facts?.units?.[0]||new URL(r.source.url).hostname:new URL(r.source.url).hostname);
  const prefix=collector+'/';
  for(const source of Object.keys(sizes))if(source.startsWith(prefix)&&!grouped.has(source.slice(prefix.length)))report(source,'roster','来源未返回，保留旧档案');
  for(const [name,group] of grouped){
    const id=prefix+name;
    if(!guard(group,sizes[id]||0)){report(id,'roster',`异常下降 ${sizes[id]} → ${group.length}，暂停导入`);continue;}
    sizes[id]=group.length;
    for(const row of group){
      const f=row.source.facts;
      if(f?.phones)f.phones=f.phones.filter(p=>!/(?:^|\D)1[3-9]\d{9}(?:\D|$)/.test(p.replace(/[- ]/g,'')));
      if(f?.names)f.names=f.names.filter(n=>!/[，。；:：]|\d{4}/.test(n));
      if(collector==='faculty'&&f?.units?.length>1){
        const complete=f.units.filter(u=>!f.units.some(other=>other!==u&&other.startsWith(u))&&!/重点实验$|\（[^）]*$/.test(u));
        if(complete.length)f.units=complete;
      }
      if(collector==='faculty'&&!f?.titles?.some(t=>/教|研究|工程|实验|医师/.test(t))&&f?.units?.some(u=>/办公室|机关|工作处|事务处|党委|资产经营/.test(u)))continue;
      allowed.push(row);
    }
  }
  return allowed;
}
export function recover(previous,issues,checks) {
  const recovered=[];
  for(const old of previous){
    const key=old.source+':'+old.type;
    if(issues.has(key))continue;
    if(old.type==='link'&&!checks.some(url=>new URL(url).hostname===old.source&&old.message.includes(url)))issues.set(key,old);
    else recovered.push(old);
  }
  return recovered;
}
