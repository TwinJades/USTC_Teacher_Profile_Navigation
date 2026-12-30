import {page,makeSource} from '../lib/web.mjs';
import {records,save} from '../lib/store.mjs';

const directory='https://pi-review.com/universities/257';
const norm=s=>s.replace(/\s+/g,'');
export async function mentors(teachers,visit=page){
  const byName=new Map();
  for(const t of teachers){
    const name=norm(t.name);
    if(!byName.has(name))byName.set(name,[]);
    byName.get(name).push(t);
  }
  const matches=new Map(),seen=new Set();
  let pages=1;
  for(let n=1;n<=pages;n++){
    const $=await visit(n===1?directory:`${directory}?page=${n}`);
    if(n===1)for(const el of $('a[href*="?page="]')){
      const m=$(el).attr('href').match(/^\/universities\/257\?page=(\d+)$/);
      if(m)pages=Math.max(pages,Number(m[1]));
    }
    const entries=$('a.h4[href^="/pis/"]');
    if(!entries.length)throw Error(`PI Review 第 ${n} 页无目录条目`);
    for(const el of entries){
      const link=$(el),url=new URL(link.attr('href'),directory).href;
      if(seen.has(url)||!/^https:\/\/pi-review\.com\/pis\/\d+\/?$/.test(url))continue;
      seen.add(url);
      const label=link.text().trim();
      const name=norm(label.match(/[（(]([^()（）]+)[）)]$/)?.[1]??label);
      const people=byName.get(name);
      if(!people)continue;
      const units=link.closest('.flex-column').find('ul li:not(.text-monospace)').toArray().map(e=>norm($(e).text())).filter(Boolean);
      const candidates=people.filter(t=>t.sources.some(s=>s.kind!=='admissions'&&s.kind!=='icourse'&&s.facts?.units?.some(u=>units.includes(norm(u)))));
      if(candidates.length!==1)continue;
      const t=candidates[0];
      if(matches.has(t.id)){matches.set(t.id,null);continue;}
      const source=makeSource({url,kind:'mentor',title:`${name} · PI Review 导师页`,directory,matched_units:units},JSON.stringify([label,units,url]));
      matches.set(t.id,{name:t.name,source,anchors:[t.id,url]});
    }
  }
  return [...matches.values()].filter(Boolean);
}
if(import.meta.main){
  const rows=await mentors(await records());
  await save('.task-work/input/mentors.json',rows);
  console.log('按姓名与院系唯一对应的导师入口',rows.length);
}
