// Page identity is distinct from the exact URL used to reach a passage.
export function pageKey(raw){
  const u=new URL(raw);
  for(const key of [...u.searchParams.keys()])if(/^(utm_.+|fbclid|gclid|msclkid)$/i.test(key))u.searchParams.delete(key);
  u.searchParams.sort();
  return u.host+u.pathname.replace(/\/+$/,'')+u.search+(/^#!?\//.test(u.hash)?u.hash:'');
}
export function httpUrl(raw){
  if(typeof raw!=='string')return '';
  const value=raw.trim();
  if(!value)return '';
  try{
    const u=new URL(value);
    return u.protocol==='http:'||u.protocol==='https:'?u.href:'';
  }catch{return '';}
}
function hostLabel(raw){
  try{return new URL(raw).host.replace(/^www\./i,'');}catch{return '';}
}
export function isSearchEntry(raw){
  try{
    const u=new URL(raw);
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    return host==='icourse.club'&&/^\/search(?:\/|-|$)/i.test(u.pathname);
  }catch{return false;}
}
export function category({url,kind,title}){
  let host='';
  try{host=new URL(url).hostname.replace(/^www\./i,'');}catch{}
  if(host==='pi-review.com'||kind==='mentor')return '导师评价';
  if(host==='icourse.club'||['icourse','teaching'].includes(kind))return '课程与学生评价';
  if(kind==='admissions'||/招生/.test(title||''))return '招生信息';
  if(['academic','lab'].includes(kind)||/论文|科研项目|研究成果|出版物/.test(title||''))return '科研与学术成果';
  if(['faculty','college','personal'].includes(kind)||host.endsWith('.ustc.edu.cn'))return '学校与个人主页';
  return '其他来源';
}
function anchorKey(raw){
  try{
    const u=new URL(raw);
    return u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/+$/,'')+u.hash;
  }catch{return String(raw??'');}
}
function exclusions(teacher,summary){
  const keys=new Set();
  const addKey=raw=>{
    const url=httpUrl(raw);
    if(!url)return;
    try{keys.add(pageKey(url));}catch{}
  };
  for(const item of Array.isArray(teacher?.icourse_candidates)?teacher.icourse_candidates:[]){
    addKey(typeof item==='string'?item:item?.url);
  }
  for(const item of Array.isArray(summary?.identities)?summary.identities:[]){
    if(item&&typeof item==='object'&&typeof item.status==='string'&&item.status!=='confirmed')addKey(item.url);
  }
  const reviews=new Set();
  const addReview=raw=>{
    if(typeof raw!=='string'||!raw.trim())return;
    reviews.add(anchorKey(raw.trim()));
  };
  for(const raw of Array.isArray(teacher?.withdrawnReviews)?teacher.withdrawnReviews:[])addReview(raw);
  for(const raw of Array.isArray(summary?.withdrawnReviews)?summary.withdrawnReviews:[])addReview(raw);
  return {keys,reviews};
}
function blocked(entry,state,{allowReview=false}={}){
  if(!entry||typeof entry!=='object')return true;
  const raw=typeof entry.url==='string'?entry.url.trim():'';
  if(!httpUrl(raw))return true;
  if(isSearchEntry(raw))return true;
  if(!allowReview&&(entry.review===true||entry.reviews===true))return true;
  if(entry.coverage==='excluded'||entry.coverage==='failed')return true;
  if(state.reviews.has(anchorKey(raw)))return true;
  try{
    if(state.keys.has(pageKey(raw)))return true;
  }catch{return true;}
  return false;
}
function courseTitle(course){
  const name=typeof course?.name==='string'?course.name.trim():'';
  const code=typeof course?.code==='string'?course.code.trim():'';
  const title=typeof course?.title==='string'?course.title.trim():'';
  if(name)return code?`${name} · ${code}`:name;
  return title;
}
function summaryRefs(summary,state){
  const all=Array.isArray(summary?.sources)?summary.sources:[];
  const refs=[];
  all.forEach((ref,index)=>{
    if(blocked(ref,state,{allowReview:true}))return;
    refs.push({...ref,n:Number.isInteger(ref.n)?ref.n:index+1});
  });
  return refs;
}
function addEntry(list,entry,fallbackKind){
  if(!entry||typeof entry!=='object')return;
  const url=httpUrl(entry.url);
  if(!url)return;
  const title=typeof entry.title==='string'&&entry.title.trim()?entry.title.trim():hostLabel(url)||url;
  list.push({...entry,url:entry.url.trim(),title,kind:entry.kind||fallbackKind||'other'});
}
export function catalog(sources,refs=[]){
  const pages=new Map();
  function register(s){
    if(!s||typeof s.url!=='string')return null;
    let key;
    try{key=pageKey(s.url);}catch{return null;}
    let page=pages.get(key);
    if(!page){
      page={...s,url:s.url.replace(/#review-\d+$/,''),key,group:category(s),refs:[]};
      pages.set(key,page);
    }else{
      for(const field of ['title','kind','fetched_at','checked_at','status','published_at','source_updated_at','coverage']){
        if((page[field]===undefined||page[field]===null||page[field]==='')&&s[field]!==undefined&&s[field]!==null&&s[field]!=='')page[field]=s[field];
      }
    }
    return page;
  }
  for(const s of sources)register(s);
  refs.forEach((s,i)=>{
    const page=register(s);
    if(page)page.refs.push({...s,n:Number.isInteger(s.n)?s.n:i+1});
  });
  return [...pages.values()];
}
export function profileCatalog(teacher,{summary=teacher?.summary,historical=false}={}){
  const state=exclusions(teacher,summary);
  const refs=summaryRefs(summary,state);
  if(historical)return catalog([],refs);
  const sources=[];
  const allowedSources=[];
  for(const source of Array.isArray(teacher?.sources)?teacher.sources:[]){
    if(blocked(source,state))continue;
    allowedSources.push(source);
    sources.push(source);
  }
  for(const source of allowedSources){
    for(const link of Array.isArray(source.links)?source.links:[]){
      if(blocked(link,state))continue;
      addEntry(sources,{...link,fetched_at:link.fetched_at??source.fetched_at},link.kind||'other');
    }
    for(const course of Array.isArray(source.courses)?source.courses:[]){
      if(blocked(course,state))continue;
      addEntry(sources,{url:course.url,title:courseTitle(course),kind:'teaching',fetched_at:course.fetched_at??source.fetched_at},'teaching');
    }
  }
  for(const link of Array.isArray(teacher?.links)?teacher.links:[]){
    if(blocked(link,state))continue;
    addEntry(sources,link,link.kind||'other');
  }
  for(const course of Array.isArray(teacher?.courses)?teacher.courses:[]){
    if(blocked(course,state))continue;
    addEntry(sources,{url:course.url,title:courseTitle(course),kind:'teaching'},'teaching');
  }
  for(const entry of Array.isArray(teacher?.library)?teacher.library:[]){
    if(blocked(entry,state))continue;
    addEntry(sources,entry,entry.kind||'other');
  }
  for(const item of Array.isArray(teacher?.evidence)?teacher.evidence:[]){
    for(const source of Array.isArray(item?.sources)?item.sources:[]){
      if(blocked(source,state))continue;
      addEntry(sources,{url:source.url,title:source.title,fetched_at:source.fetched_at,kind:source.kind},source.kind);
    }
  }
  for(const publication of Array.isArray(teacher?.publications)?teacher.publications:[]){
    for(const source of Array.isArray(publication?.sources)?publication.sources:[]){
      if(blocked(source,state))continue;
      addEntry(sources,{url:source.url,title:source.title,fetched_at:source.fetched_at,kind:'academic'},'academic');
    }
  }
  return catalog(sources,refs);
}
