import {h,externalLink,timeNode,hostOf,statusLabel} from './common.mjs';
import {catalog,pageKey} from './catalog.mjs';

export function sourceExplorer(teacher){
  const body=h('div',{class:'fold-body'});
  const count=h('span',{class:'badge badge-soft'});
  const fold=h('details',{class:'fold',open:true},h('summary',{class:'fold-summary'},h('span',{class:'section-title'},'来源与核验'),count,h('span',{class:'fold-chevron','aria-hidden':true},'▾')),body);
  const node=h('section',{class:'card',id:'sources'},fold);
  function edition(summary,history=false){
    const refs=summary?.sources??[];
    const pages=catalog(history?[]:[...teacher.sources,...teacher.library??[]],refs);
    const cited=pages.filter(p=>p.refs.length);
    count.textContent=`${pages.length} 页`;
    const tabs=h('div',{class:'source-tabs'});
    const groups=h('div');
    const targets=new Map();
    const all=h('button',{type:'button'},`全部 ${pages.length}`);
    const used=h('button',{type:'button'},`本篇引用 ${cited.length}`);
    if(history)tabs.append('历史版引用 · 仅显示当时的来源');
    else if(refs.length)tabs.append(all,used);
    function display(only){
      all.setAttribute('aria-pressed',String(!only));used.setAttribute('aria-pressed',String(only));
      targets.clear();groups.replaceChildren();
      const subset=only?cited:pages;
      const buckets=new Map();
      for(const page of subset){
        if(!buckets.has(page.group))buckets.set(page.group,[]);
        buckets.get(page.group).push(page);
      }
      for(const [label,entries] of buckets){
        const list=h('ul',{class:'source-list'});
        const group=h('details',{class:'source-group',open:subset.length<=8||!groups.childElementCount},h('summary',{},`${label} · ${entries.length}`),list);
        for(const p of entries){
          const meta=[hostOf(p.url)];
          if(p.status)meta.push(statusLabel(p.status));
          if(p.fetched_at)meta.push(h('span',null,p.coverage==='link'?'核验 ':'采集 ',timeNode(p.fetched_at)));
          if(p.checked_at)meta.push(h('span',null,'查链 ',timeNode(p.checked_at)));
          if(p.source_updated_at)meta.push(h('span',null,'原站更新 ',timeNode(p.source_updated_at)));
          if(p.published_at)meta.push(h('span',null,'发布 ',timeNode(p.published_at)));
          const links=p.refs.map(r=>externalLink(r.url,`[${r.n}]`,{ariaLabel:`引用 ${r.n} ${r.title}`,title:r.title}));
          const item=h('li',{class:'source-item',tabindex:'-1'},h('div',{class:'source-head'},links,externalLink(p.url,p.title,{className:'source-title'})),h('div',{class:'source-meta'},meta));
          targets.set(p.key,{group,item});list.append(item);
        }
        groups.append(group);
      }
    }
    all.onclick=()=>display(false);used.onclick=()=>display(true);
    body.replaceChildren(tabs,groups);display(history);
    const show=h('button',{type:'button',class:'show-references'},`查看本篇引用的 ${cited.length} 个来源`);
    show.onclick=()=>{fold.open=true;display(true);(history?fold.firstElementChild:used).focus();node.scrollIntoView({block:'start'});};
    function locate(ref){
      const {group,item}=targets.get(pageKey(ref.url));
      fold.open=true;group.open=true;item.focus({preventScroll:true});item.scrollIntoView({block:'center'});
    }
    return {show,locate};
  }
  return {node,edition};
}
