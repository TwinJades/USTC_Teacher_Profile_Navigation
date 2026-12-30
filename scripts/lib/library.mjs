import {pageKey} from '../../site/assets/catalog.mjs';
import {absolute,hash} from './web.mjs';

export function library(previous,refs){
  const pages=new Map();
  for(const r of [...previous?.library??[],...previous?.sources??[],...refs]){
    if(!absolute(r.url)||r.coverage==='excluded'||r.coverage==='failed')continue;
    const u=new URL(r.url);
    if(u.hostname==='icourse.club'&&u.pathname.startsWith('/search'))continue;
    const key=pageKey(r.url);
    if(!/^#!?\//.test(u.hash))u.hash='';
    const old=pages.get(key);
    const kind=r.kind||old?.kind||'other';
    const navigation=(r.navigation??old?.navigation)===true&&['personal','faculty','academic','lab','college'].includes(kind);
    pages.set(key,{id:'s'+hash(key).slice(0,16),url:u.href,title:r.title,kind,navigation,fetched_at:r.fetched_at,coverage:'link'});
  }
  return [...pages.values()];
}

export function integrate(view){
  if(!view.summary)return;
  const known=new Set(view.sources.map(s=>pageKey(s.url)));
  const links=new Set(view.links.map(l=>pageKey(l.url)));
  const add=(url,title,kind)=>{
    const key=pageKey(url);
    if(!links.has(key)){links.add(key);view.links.push({url,title,kind});}
  };
  view.library=[];
  for(const p of view.summary.library??[]){
    if(!absolute(p.url))throw Error('非法来源网址');
    const key=pageKey(p.url);
    if(!known.has(key))view.library.push({...p,...view.linkChecks?.[p.id]});
    if(p.navigation&&view.linkChecks?.[p.id]?.status!=='error')add(p.url,p.title,p.kind);
  }
  for(const x of view.summary.identities??[])if(x.status==='confirmed'&&/^https:\/\/icourse\.club\/teacher\/\d+\/?$/.test(x.url))add(x.url,'评课社区 · 教师页','icourse');
  const courses=new Map(view.courses.map(c=>[pageKey(c.url),c]));
  for(const c of view.summary.courses??[])if(/^https:\/\/icourse\.club\/course\/\d+\/?$/.test(c.url)&&!courses.has(pageKey(c.url)))courses.set(pageKey(c.url),c);
  view.courses=[...courses.values()];
}
