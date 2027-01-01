import {absolute,page,clean,makeSource} from '../lib/web.mjs';

const norm=text=>text.replace(/\s/g,'');
export async function teachingPages(teacher,load=page){
  const urls=new Map();
  for(const s of teacher.sources){
    if(s.kind!=='faculty'||!s.fulltext||s.withdrawn||['error','missing','withdrawn'].includes(s.status))continue;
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
    const root=new URL(url),list=root.pathname.match(/^(.*\/skxx\/\d+\/)list\//)?.[1];
    const pending=new Set([url]),courses=new Map(),texts=[];
    for(const address of pending){
      const $=await load(address);
      const name=norm(teacher.name);
      if(list){
        const heading=norm($('title').text()).split('--')[0].replace(/^中国科学技术大学/,'');
        if(heading!==name)throw Error(`授课页姓名不符 ${address}`);
        for(const a of $('a[href]').toArray()){
          const target=absolute($(a).attr('href'),address);
          if(!target)continue;
          const u=new URL(target);
          if(u.origin!==root.origin||!u.pathname.startsWith(list)||u.search)continue;
          const sub=u.pathname.slice(list.length);
          if(/^list\/index\d*\.htm$/.test(sub)){pending.add(u.origin+u.pathname);continue;}
          if(!/^content\/\d+\.htm$/.test(sub))continue;
          const label=$(a).text().trim().replace(/^\[\d+\]\s*/,'').replace(/[,，\s]+$/,'')
            .replace(/,\d+\.\d+,\d+\.\d+$/,'');
          const term=label.match(/,([春夏秋冬]学期)(?:,(\d{4}-\d{4}))?$/);
          const courseName=term?label.slice(0,term.index):label;
          const terms=term?[[term[2],term[1]].filter(Boolean).join(' ')]:[];
          if(courseName)courses.set(u.pathname,{url:u.origin+u.pathname,name:courseName,code:'',terms});
        }
      }
      const text=clean($);
      if(list||norm(text).includes(name))texts.push(text);
    }
    if(!texts.length||list&&!courses.size)continue;
    const source=makeSource({url,title:`${teacher.name} · ${title}`,kind:'teaching',collector:'teaching',fulltext:true},texts.join('\n'));
    if(courses.size)source.courses=[...courses.values()];
    out.push(source);
  }
  return out;
}
