// Page identity is distinct from the exact URL used to reach a passage.
export function pageKey(raw){
  const u=new URL(raw);
  for(const key of [...u.searchParams.keys()])if(/^(utm_.+|fbclid|gclid|msclkid)$/i.test(key))u.searchParams.delete(key);
  u.searchParams.sort();
  return u.host+u.pathname.replace(/\/+$/,'')+u.search+(/^#!?\//.test(u.hash)?u.hash:'');
}
export function category({url,kind,title}){
  const host=new URL(url).hostname;
  if(host==='pi-review.com'||kind==='mentor')return '导师评价';
  if(host==='icourse.club'||['icourse','teaching'].includes(kind))return '课程与学生评价';
  if(kind==='admissions'||/招生/.test(title))return '招生信息';
  if(['academic','lab'].includes(kind)||/论文|科研项目|研究成果|出版物/.test(title))return '科研与学术成果';
  if(['faculty','college','personal'].includes(kind)||host.endsWith('.ustc.edu.cn'))return '学校与个人主页';
  return '其他来源';
}
export function catalog(sources,refs=[]){
  const pages=new Map();
  function register(s){
    const key=pageKey(s.url);
    if(!pages.has(key))pages.set(key,{...s,url:s.url.replace(/#review-\d+$/,''),key,group:category(s),refs:[]});
    return pages.get(key);
  }
  for(const s of sources)register(s);
  refs.forEach((s,i)=>register(s).refs.push({...s,n:i+1}));
  return [...pages.values()];
}
