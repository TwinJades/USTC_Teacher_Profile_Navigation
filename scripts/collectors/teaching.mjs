import {page,clean,makeSource} from '../lib/web.mjs';

export async function teachingPages(teacher,load=page){
  const urls=new Map();
  for(const s of teacher.sources){
    if(s.kind!=='faculty' || !s.fulltext)continue;
    const base=new URL(s.url);
    if(base.hostname!=='faculty.ustc.edu.cn')continue;
    for(const link of s.links??[]){
      const url=new URL(link.url);
      if(link.kind!=='teaching'||url.origin!==base.origin||url.pathname.split('/')[1]!==base.pathname.split('/')[1])continue;
      if(/授课|开设课程|主讲课程|教学信息|^教学$|^Teaching$/i.test(link.title))urls.set(url.href,link.title);
    }
  }
  const out=[];
  for(const [url,title] of urls){
    const $=await load(url);
    const text=clean($);
    if(!text.replace(/\s/g,'').includes(teacher.name.replace(/\s/g,'')))continue;
    out.push(makeSource({url,title:`${teacher.name} · ${title}`,kind:'teaching',collector:'teaching',fulltext:true},text));
  }
  return out;
}
