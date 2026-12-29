import {absolute,hash} from './web.mjs';

const norm = s => s.replace(/\s+/g,'').toLowerCase();
function key(value) {
  const url=URL.parse(value);
  if(!url || !absolute(value))return value;
  if(url.hostname==='faculty.ustc.edu.cn' && /^\/[^/]+\/(?:zh_CN|en)\//.test(url.pathname))return url.hostname+'/'+url.pathname.split('/')[1]+'/zh_CN';
  return url.hostname+url.pathname.replace(/\/(?:index\.html?)?$/,'')+url.search;
}
const list = (r,k) => r.source.facts?.[k] ?? [];
function anchors(r) {
  return [...new Set([...(r.anchors??[]), ...list(r,'ids').filter(id=>/^(dslx|faculty):\d+$/.test(id)), ...list(r,'emails').filter(e=>/^[\w.-]+@(?:mail\.)?ustc\.edu\.cn$/i.test(e)).map(e=>'email:'+norm(e))].filter(Boolean).map(key))];
}
function units(r) {return list(r,'units').map(u=>norm(r.name)+'|'+norm(u));}
export function reconcile(previous, batches, report) {
  const people=new Map(previous.map(p=>[p.id,p]));
  const refs=new Map(), names=new Map();
  function index(map,k,id) {
    if(!map.has(k))map.set(k,new Set());
    map.get(k).add(id);
  }
  function record(p,s) {
    const row={name:p.name,source:s,anchors:s.anchors};
    for(const a of anchors(row))index(refs,a,p.id);
    for(const u of units(row))index(names,u,p.id);
  }
  for(const p of previous){index(refs,p.id,p.id);for(const s of p.sources)record(p,s);}
  for(const [collector,rows] of Object.entries(batches)) {
    const byUnit = new Map();
    for(const r of rows)for(const u of units(r))index(byUnit,u,anchors(r)[0]||r.source.id);
    const updates=[];
    for(const r of rows) {
      const s=r.source, keys=anchors(r);
      if(!r.name?.trim() || !keys.length || !absolute(s.url)) {report(collector,'invalid','记录缺少姓名、可信标识或合法入口');continue;}
      const found=new Set(keys.flatMap(k=>[...(refs.get(k)??[])]));
      if(!found.size && collector!=='icourse') {
        for(const u of units(r)) {
          if(byUnit.get(u).size!==1 || names.get(u)?.size!==1)continue;
          const [id]=names.get(u);
          if(!people.get(id).sources.some(old=>old.collector===collector))found.add(id);
        }
      }
      const id=found.size?[...found][0]:'t'+hash(keys[0]).slice(0,16);
      const p=people.get(id)??{id,name:r.name.trim(),sources:[]};
      if(found.size>1 || norm(p.name)!==norm(r.name) || (!found.size && collector==='icourse')) {
        report(collector,'identity',`需核实 ${r.name} ${s.url}`);continue;
      }
      const old=p.sources.findIndex(x=>x.id===s.id);
      const prior=p.sources[old];
      const item={...s,collector,anchors:keys};
      if(prior?.fulltext && !item.fulltext) {
        item.facts={...prior.facts,...s.facts};
        item.links=[...new Map([...(prior.links||[]),...(s.links||[])].map(l=>[l.url,l])).values()];
        Object.assign(item,{fulltext:true,content_hash:prior.content_hash,fetched_at:prior.fetched_at});
      }
      if(old===-1)p.sources.push(item);else p.sources[old]=item;
      people.set(id,p);
      for(const a of keys)index(refs,a,id);
      updates.push([p,item]);
    }
    for(const [p,s] of updates)record(p,s);
  }
  return [...people.values()];
}
export function guard(rows,priorSize) {
  return rows.length>0 && (priorSize<10 || rows.length>=priorSize*0.7);
}
