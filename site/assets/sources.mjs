import {h,externalLink,timeNode,hostOf,statusLabel} from './common.mjs';
import {pageKey,httpUrl,isSearchEntry,profileCatalog} from './catalog.mjs';

function cleanSources(list,allowedKeys=null){
  const out=[],seen=new Set();
  for(const source of Array.isArray(list)?list:[]){
    if(!source||typeof source!=='object')continue;
    const url=httpUrl(source.url);
    if(!url||isSearchEntry(url))continue;
    let key;
    try{key=pageKey(url);}catch{continue;}
    if(allowedKeys&&!allowedKeys.has(key))continue;
    if(seen.has(key))continue;
    seen.add(key);
    out.push({
      url,
      title:typeof source.title==='string'&&source.title.trim()?source.title.trim():(hostOf(url)||url),
      fetched_at:typeof source.fetched_at==='string'?source.fetched_at.trim():'',
    });
  }
  return out;
}

export function evidenceList(teacher,allowedKeys=null){
  const out=[];
  for(const item of Array.isArray(teacher?.evidence)?teacher.evidence:[]){
    if(!item||typeof item!=='object')continue;
    const text=typeof item.text==='string'?item.text.trim():'';
    if(!text)continue;
    const type=typeof item.type==='string'&&item.type.trim()?item.type.trim():'事实';
    out.push({type,text,sources:cleanSources(item.sources,allowedKeys)});
  }
  return out;
}

const normalizeFact=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[\s，,。；;：:、.!?！？·・()（）[\]【】"'“”‘’—–\-_/\\|]/g,'');
const RESUME_TYPE=/教育|学历|履历|经历|工作|职业|任职|荣誉|奖励|获奖/;
const PUB_ORDER=['成果与奖励','项目与应用','学生指导','课程教学','研究工作','论文','学术报告','任职','其他'];

function doiInfo(raw){
  const doi=typeof raw==='string'?raw.trim().replace(/^doi:\s*/i,''):'';
  if(!doi)return null;
  let url='';
  if(/^https?:\/\//i.test(doi))url=httpUrl(doi);
  else if(/^10\.\d{4,9}\/\S+$/.test(doi))url=`https://doi.org/${encodeURI(doi)}`;
  return {doi,url};
}

function buildPublications(teacher,allowedKeys){
  const out=[],byId=new Map(),seen=new Map();
  const list=Array.isArray(teacher?.publications)?teacher.publications:[];
  list.forEach(item=>{
    if(!item||typeof item!=='object')return;
    const title=typeof item.title==='string'?item.title.trim():'';
    if(!title)return;
    const year=Number.isInteger(item.year)&&item.year>0?item.year:null;
    const id=typeof item.id==='string'?item.id.trim():'';
    const key=id||`title:${normalizeFact(title)}:${year??''}`;
    if(seen.has(key))return;
    seen.set(key,true);
    const doi=doiInfo(item.doi);
    const pub={
      anchor:`archive-pub-${out.length+1}`,
      id,
      title,
      year,
      venue:typeof item.venue==='string'?item.venue.trim():'',
      doi:doi?.doi??'',
      doiUrl:doi?.url??'',
      authors:Array.isArray(item.authors)?item.authors.map(a=>typeof a==='string'?a.trim():'').filter(Boolean):[],
      role:typeof item.role==='string'?item.role.trim():'',
      sources:cleanSources(item.sources,allowedKeys),
      related:[],
    };
    out.push(pub);
    if(id&&!byId.has(id))byId.set(id,pub);
  });
  return {list:out,byId};
}

function publicPublication(pub){
  return {
    anchor:pub.anchor,
    title:pub.title,
    year:pub.year,
    venue:pub.venue,
    doi:pub.doi,
    doiUrl:pub.doiUrl,
    authors:pub.authors,
    role:pub.role,
    sources:pub.sources,
    related:pub.related,
  };
}

/**
 * 完整公开学术档案的展示模型：
 * - evidence 按类别分组，过滤与结构化教育/经历/荣誉重复的条目；
 * - publications 按年份倒序分组，保留公开出处，并关联带 publication_id 的事实；
 * - 只输出公开字段（不含内部 id / publication_id / 本地校验信息）。
 */
export function archiveData(teacher,allowedKeys=null){
  const keys=allowedKeys??new Set(profileCatalog(teacher).map(page=>page.key));
  const structured=[];
  for(const field of ['education','experience','honors']){
    for(const value of Array.isArray(teacher?.[field])?teacher[field]:[]){
      if(typeof value!=='string')continue;
      const norm=normalizeFact(value);
      if(norm.length>=2)structured.push(norm);
    }
  }
  const duplicate=(text,type)=>{
    const norm=normalizeFact(text);
    if(!norm)return true;
    for(const item of structured){
      if(norm===item)return true;
      if(RESUME_TYPE.test(type)&&item.length>=4&&norm.includes(item))return true;
    }
    return false;
  };
  const {list:rawPubs,byId}=buildPublications(teacher,keys);
  const evidence=[],seenText=new Set();
  for(const item of Array.isArray(teacher?.evidence)?teacher.evidence:[]){
    if(!item||typeof item!=='object')continue;
    const text=typeof item.text==='string'?item.text.trim():'';
    if(!text)continue;
    const type=typeof item.type==='string'&&item.type.trim()?item.type.trim():'事实';
    if(duplicate(text,type))continue;
    const norm=normalizeFact(text);
    if(seenText.has(norm))continue;
    seenText.add(norm);
    const pubId=typeof item.publication_id==='string'?item.publication_id.trim():'';
    const pub=pubId?byId.get(pubId):null;
    const anchor=`archive-evidence-${evidence.length+1}`;
    const entry={
      anchor,
      type,
      text,
      sources:cleanSources(item.sources,keys),
      publication:pub?{anchor:pub.anchor,title:pub.title}:null,
    };
    evidence.push(entry);
    if(pub)pub.related.push({anchor,type,text});
  }
  const grouped=new Map();
  for(const item of evidence){
    if(!grouped.has(item.type))grouped.set(item.type,[]);
    grouped.get(item.type).push(item);
  }
  const evidenceGroups=[...grouped.entries()]
    .map(([type,items])=>({type,items}))
    .sort((a,b)=>{
      const ai=PUB_ORDER.indexOf(a.type),bi=PUB_ORDER.indexOf(b.type);
      return (ai===-1?PUB_ORDER.length:ai)-(bi===-1?PUB_ORDER.length:bi);
    });
  const yearMap=new Map();
  for(const pub of rawPubs){
    const key=pub.year===null?'unknown':String(pub.year);
    if(!yearMap.has(key))yearMap.set(key,{year:pub.year,items:[]});
    yearMap.get(key).items.push(publicPublication(pub));
  }
  const years=[...yearMap.values()]
    .sort((a,b)=>(b.year??-Infinity)-(a.year??-Infinity))
    .map(group=>({
      label:group.year===null?'年份未标注':`${group.year} 年`,
      year:group.year,
      items:group.items,
    }));
  return {
    evidenceGroups,
    years,
    counts:{evidence:evidence.length,publications:rawPubs.length},
  };
}

export function scoreBasisList(score){
  const out=[];
  for(const axis of Array.isArray(score?.axes)?score.axes:[]){
    if(!axis||typeof axis!=='object'||axis.unstable===true)continue;
    if(typeof axis.value!=='number'||!Number.isFinite(axis.value))continue;
    const basis=axis.basis&&typeof axis.basis==='object'?axis.basis:null;
    const text=basis&&typeof basis.text==='string'?basis.text.trim():'';
    const url=basis?httpUrl(basis.url):'';
    if(!text&&!url)continue;
    out.push({
      label:typeof axis.label==='string'&&axis.label.trim()?axis.label.trim():'维度',
      value:axis.value,
      level:typeof axis.level==='string'?axis.level.trim():'',
      text,
      url,
    });
  }
  return out;
}

function renderEvidence(teacher,allowedKeys){
  const items=archiveData(teacher,allowedKeys).evidenceGroups.flatMap(group=>group.items);
  if(!items.length)return null;
  const rows=items.map((item,index)=>{
    const sources=item.sources.length
      ? h('ul',{class:'evidence-sources'},item.sources.map(source=>{
          const meta=source.fetched_at?timeNode(source.fetched_at,{dateOnly:true}):null;
          return h('li',{class:'evidence-source'},
            externalLink(source.url,source.title,{title:source.url}),
            meta?h('span',{class:'evidence-source-meta'},' · ',meta):null);
        }))
      : null;
    return h('details',{class:'evidence-item',open:index===0},
      h('summary',{class:'evidence-summary'},
        h('span',{class:'evidence-type'},item.type),
        h('span',{class:'evidence-preview'},item.text),
        h('span',{class:'evidence-chevron','aria-hidden':'true'},'▾')),
      h('div',{class:'evidence-body'},
        h('p',{class:'evidence-text'},item.text),
        sources));
  });
  return h('div',{class:'evidence-block'},
    h('div',{class:'evidence-head'},
      h('h3',{class:'fact-label'},'事实与出处'),
      h('span',{class:'evidence-count'},`${items.length} 条`)),
    h('div',{class:'evidence-list'},rows));
}

function renderScoreBasis(teacher){
  const axes=scoreBasisList(teacher.cardScore);
  if(!axes.length)return null;
  const rows=axes.map(axis=>h('div',{class:'score-basis-item'},
    h('div',{class:'score-basis-head'},
      h('span',{class:'score-basis-label'},axis.label),
      h('span',{class:'score-basis-value'},`${axis.value} 分`),
      axis.level?h('span',{class:'score-basis-level'},axis.level):null),
    axis.text?h('p',{class:'score-basis-text'},axis.text):null,
    axis.url?h('p',{class:'score-basis-source'},'出处 ',externalLink(axis.url,hostOf(axis.url)||axis.url,{className:'score-basis-link',title:axis.url})):null));
  return h('details',{class:'score-basis',open:true},
    h('summary',{class:'score-basis-summary'},
      h('span',{class:'score-basis-title'},'AI 试评依据'),
      h('span',{class:'score-basis-count'},`${axes.length} 个维度`),
      h('span',{class:'fold-chevron','aria-hidden':'true'},'▾')),
    h('p',{class:'field-note'},'试评仅依据有记录的证据，不代表学校评价。'),
    h('div',{class:'score-basis-list'},rows));
}

export function sourceExplorer(teacher){
  const body=h('div',{class:'fold-body'});
  const count=h('span',{class:'badge badge-soft'});
  const fold=h('details',{class:'fold',open:true},h('summary',{class:'fold-summary'},h('span',{class:'section-title'},'来源与核验'),count,h('span',{class:'fold-chevron','aria-hidden':'true'},'▾')),body);
  const node=h('section',{class:'card',id:'sources'},fold);
  const currentPages=profileCatalog(teacher);
  const allowedKeys=new Set(currentPages.map(page=>page.key));
  const extraParts=[renderEvidence(teacher,allowedKeys),renderScoreBasis(teacher)].filter(Boolean);
  const extra=extraParts.length?h('div',{class:'source-extra'},extraParts):null;
  function edition(summary,history=false){
    const refs=Array.isArray(summary?.sources)?summary.sources:[];
    const pages=history?profileCatalog(teacher,{summary,historical:true}):currentPages;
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
      if(extra)extra.hidden=history||only;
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
    body.replaceChildren(...(extra?[extra]:[]),tabs,groups);display(history);
    const show=h('button',{type:'button',class:'show-references'},`查看本篇引用的 ${cited.length} 个来源`);
    show.onclick=()=>{fold.open=true;display(true);(history?fold.firstElementChild:used).focus();node.scrollIntoView({block:'start'});};
    function locate(ref){
      let key='';
      try{key=pageKey(ref?.url);}catch{return false;}
      const target=targets.get(key);
      if(!target)return false;
      fold.open=true;target.group.open=true;target.item.focus({preventScroll:true});target.item.scrollIntoView({block:'center'});
      return true;
    }
    return {show,locate};
  }
  return {node,edition};
}
