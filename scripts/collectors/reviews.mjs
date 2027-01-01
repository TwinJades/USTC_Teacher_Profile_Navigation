import {join} from 'node:path';
import {hash,makeSource,page} from '../lib/web.mjs';
import {read,save} from '../lib/store.mjs';
import {readReviewAuthorization} from '../ai/permissions.mjs';

const SITE='https://icourse.club';
const MAX_PAGES=10;
const AI_CLASS=/(?:^|\s)(?:ai|ai-summary|ai-review|ai-generated|platform-ai)(?:\s|$)/i;
const AI_TEXT=/(?:AI\s*总结为根据点评内容自动生成)|^(?:AI\s*总结|人工智能总结|平台\s*AI|AI\s*概览)\s*[:：]/i;
const PRIVACY=/(?:[\w.+-]+\s*(?:@|＠|\[at\]|\(at\))\s*[\w-]+(?:\.[\w-]+)+)|(?<!\d)(?:\+?86[- ]?)?1[3-9]\d{9}(?!\d)|(?<!\d)0\d{2,3}[- ]?\d{7,8}(?!\d)|(?<!\d)\d{10,18}(?!\d)|(?:(?:电子邮箱|电子邮件|邮箱|e-?mail|email|联系电话|手机号|手机号码|手机|电话|QQ号?|微信号?|wechat|vx|身份证号?|学号|工号|宿舍号?|寝室号?|家庭住址|现住址|住址|银行卡|支付宝)\s*(?:是|为)?\s*[:：]\s*[^\s，。；,.;]+)|(?:(?:QQ号?|微信号?|wechat|vx|身份证号?|学号|工号|手机号?|电话|邮箱|e-?mail|email)\s*(?:是|为)?\s*[:：]?\s*(?:[A-Za-z0-9_.-]{4,}|\d{5,}))|(?<![\w.])@[A-Za-z0-9_]{2,}|\/user\/\d+/i;

export function visibleReviews($,course) {
  const rows=[];
  $('.review[id^="review-"]').each((_,el)=>{
    const review=$(el);
    const id=review.attr('id');
    if(!/^review-\d+$/.test(id)||review.is('[hidden],.hidden,[aria-hidden=true],.withdrawn,.removed,[data-withdrawn]'))return;
    if(AI_CLASS.test(String(review.attr('class')??''))||review.is('[data-ai]'))return;
    const content=review.find('.review-content').first().clone();
    if(content.is('.ai-summary,.ai-review,.ai-generated,[data-ai]'))return;
    content.find('script,style,blockquote,.ai-summary,.ai-review,.ai-generated,[data-ai],[hidden],[aria-hidden=true],a[href^="/user/"],a[href*="/user/"]').remove();
    const body=content.text().replace(/\s+/g,' ').trim();
    if(!body||/仅登录|已隐藏|已屏蔽|仅学生可见|已删除|已撤回/.test(body)||AI_TEXT.test(body))return;
    const term=review.find('.left-pd-md').first().text().replace(/\s+/g,' ').trim();
    const url=course.url+'#'+id;
    const row={source:makeSource({kind:'icourse',review:true,url,title:`${course.name} ${term} · 学生反馈`,fulltext:true},body),body};
    Object.defineProperty(row,'term',{value:term,enumerable:false});
    rows.push(row);
  });
  return rows;
}

function icourseUrl(raw,base){
  try{
    const value=String(raw??'').trim();
    if(!value)return null;
    const u=base?new URL(value,base):new URL(value);
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port)return null;
    if(u.hostname.toLowerCase().replace(/^www\./,'')!=='icourse.club')return null;
    return u;
  }catch{return null;}
}
function courseId(raw){
  const u=icourseUrl(raw);if(!u)return '';
  const m=u.pathname.match(/^\/course\/(\d+)\/?$/);
  return m?m[1]:'';
}
function teacherId(raw){
  const u=icourseUrl(raw);if(!u)return '';
  const m=u.pathname.match(/^\/teacher\/(\d+)\/?$/);
  return m?m[1]:'';
}
function canonicalCourse(id){return `${SITE}/course/${id}/`;}
function reviewRef(raw){
  const u=icourseUrl(raw);if(!u||!u.hash)return null;
  const c=u.pathname.match(/^\/course\/(\d+)\/?$/),r=u.hash.match(/^#review-(\d+)$/);
  if(!c||!r)return null;
  return {courseId:c[1],reviewId:r[1],key:`${c[1]}#${r[1]}`};
}
function inWindow(term,year){
  const years=[...String(term??'').normalize('NFKC').matchAll(/(?:19|20)\d{2}/g)].map(m=>Number(m[0]));
  return years.some(y=>y>=year-2&&y<=year);
}
function tidyText(value){return String(value??'').replace(/[\s\u00a0]+/g,' ').trim();}
function normName(value){return tidyText(value).normalize('NFKC').replace(/(?:\.{2,}|…)$/,'').trim();}
function pageTeachers($,targetName){
  const names=[];
  const add=value=>{const name=normName(value);if(name&&name.length<=30&&!names.includes(name))names.push(name);};
  $('a[href]').each((_,el)=>{
    const u=icourseUrl($(el).attr('href'),SITE+'/');if(!u||!/^\/teacher\/\d+\/?$/.test(u.pathname))return;
    const text=tidyText($(el).text());
    if(text&&!/^https?:/i.test(text))add(text);
  });
  const title=normName($('title').first().text());
  const target=normName(targetName);
  const matches=[...title.matchAll(/（([^（）]+)）/g)];
  const teacherGroup=/（([^（）]+)）\s*-\s*USTC评课社区\s*$/i.exec(title)??matches.at(-1);
  if(teacherGroup){
    const parts=teacherGroup[1].split(/[,，、;；]/).map(normName).filter(name=>name&&name.length<=20&&/^[\u4e00-\u9fffA-Za-z·.\- ]+$/.test(name)&&!/^(?:19|20)\d{2}/.test(name));
    const hasTarget=parts.some(name=>name===target||(target&&name.includes(target)));
    if(hasTarget||parts.length>1)for(const name of parts)add(name);
  }
  return names;
}
function namesTeacher(text,name,teachers){
  const body=normName(text),target=normName(name);
  if(!body||!target)return false;
  if(body.includes(target))return true;
  if(!/^[\u4e00-\u9fff]/.test(target))return false;
  const surname=target.slice(0,1);
  const sameSurname=teachers.filter(other=>normName(other).startsWith(surname)).length;
  if(sameSurname>1)return false;
  return new RegExp(`${surname}\\s*老师`).test(body);
}
function editedPage(href,base,course){
  let u;
  try{u=new URL(String(href??'').trim(),base);}catch{return '';}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port)return '';
  if(u.hostname.toLowerCase().replace(/^www\./,'')!=='icourse.club'||u.hash)return '';
  const m=u.pathname.match(/^\/course\/(\d+)\/?$/);
  if(!m||m[1]!==course)return '';
  const params=[...u.searchParams.entries()];
  if(!params.length)return '';
  let page=0,term='';
  for(const [key,value] of params){
    if(key==='page'&&/^\d+$/.test(value)&&!page)page=Number(value);
    else if(key==='term'&&!term&&/^(?:19|20)\d{2}[春夏秋冬]?$/.test(value))term=value;
    else return '';
  }
  if(!Number.isInteger(page)||page<2)return '';
  const url=new URL(canonicalCourse(course));
  url.searchParams.set('page',String(page));
  if(term)url.searchParams.set('term',term);
  return url.href;
}
function pageNumber(raw){
  const u=icourseUrl(raw);if(!u)return 1;
  const rawPage=u.searchParams.get('page');
  return rawPage&&/^\d+$/.test(rawPage)?Math.max(1,Number(rawPage)):1;
}
function safeNextPage($,currentUrl,course){
  const current=pageNumber(currentUrl),pages=[];
  const add=el=>{
    const href=$(el).attr('href');
    if(!href)return;
    const url=editedPage(href,currentUrl,course);
    if(!url)return;
    const page=pageNumber(url);
    if(page>current&&page<=current+MAX_PAGES)pages.push({page,url});
  };
  $('ul.pagination a[href],.pagination a[href],a[rel="next"][href],a[aria-label="Next"][href]').each((_,el)=>add(el));
  $('a[href]').each((_,el)=>{
    const text=tidyText($(el).text());
    if(/^(?:下一页|下页|›|»|Next)$/i.test(text))add(el);
  });
  if(!pages.length)return '';
  pages.sort((a,b)=>a.page-b.page||a.url.localeCompare(b.url));
  return pages[0].url;
}
function privateText(text){return PRIVACY.test(text);}

function reviewPlans(t,summary,root){
  let auth;
  try{auth=readReviewAuthorization(root);}catch(error){if(error instanceof SyntaxError)return [];throw error;}
  if(!Array.isArray(auth?.source_ids)||!auth.source_ids.length||!t?.name||!Array.isArray(t.sources))return [];
  const blockedTeachers=new Set(),blockedCourses=new Set(),blockedReviews=new Set();
  for(const item of [...t.withdrawnReviews??[],...summary?.withdrawnReviews??[]]){
    const ref=reviewRef(typeof item==='string'?item:item.url);
    if(ref)blockedReviews.add(ref.key);
  }
  for(const item of summary?.identities??[]){
    if(item.status==='confirmed')continue;
    blockedTeachers.add(teacherId(item.url));
    blockedCourses.add(courseId(item.url));
  }
  for(const entry of summary?.sources??[]){
    const ref=reviewRef(entry.url);
    if(!ref)continue;
    if(['excluded','failed'].includes(entry.coverage)||['error','missing','withdrawn'].includes(entry.status)||entry.withdrawn||entry.retracted||
      (entry.coverage==='full'&&!t.sources.some(s=>s.id===entry.source_id&&s.content_hash===entry.content_hash)))blockedReviews.add(ref.key);
  }
  const targetName=normName(t.name),year=new Date().getUTCFullYear();
  const plans=new Map();
  for(const source of t.sources){
    if(source.kind!=='icourse'||!auth.source_ids.includes(source.id)||!['homepage','reviewed_courses'].includes(source.match_method))continue;
    if(['error','missing','withdrawn'].includes(source.status)||source.withdrawn||source.retracted)continue;
    const tid=teacherId(source.url);
    if(!tid||blockedTeachers.has(tid)||!source.facts?.names?.some(name=>normName(name)===targetName))continue;
    for(const course of source.courses??[]){
      const id=courseId(course.url);
      if(!id||blockedCourses.has(id)||course.withdrawn||course.retracted||['error','missing','withdrawn'].includes(course.status))continue;
      if(course.terms?.length&&!course.terms.some(term=>inWindow(term,year)))continue;
      if(plans.has(id)&&plans.get(id)?.tid!==tid){plans.set(id,null);continue;}
      plans.set(id,{id,tid,name:course.name,parent:source.id});
    }
  }
  return [...plans.values()].filter(Boolean).map(plan=>({...plan,year,blockedReviews}));
}

const cachePath=(root,t)=>join(root,'.task-work','cache','icourse',hash(t.id)+'.json');

export async function collectReviews(t,root=process.cwd(),load=page){
  return fetchReviews(t,root,load,reviewPlans(t,null,root));
}

async function fetchReviews(t,root,load,plans){
  const output=[],emitted=new Set(),bodies={},targetName=normName(t.name);
  for(const plan of plans){
    const base=canonicalCourse(plan.id),seenUrls=new Set();
    let currentUrl=base;
    for(let index=0;index<MAX_PAGES&&currentUrl&&!seenUrls.has(currentUrl);index++){
      seenUrls.add(currentUrl);
      const $=await load(currentUrl);
      const teachers=pageTeachers($,targetName);
      const matches=$('a[href*="/teacher/"]').toArray().filter(el=>normName($(el).text())===targetName);
      if(!matches.length||!matches.every(el=>teacherId(icourseUrl($(el).attr('href'),base)?.href)===plan.tid))throw Error(`课程教师归属不符：${base}`);
      const multi=teachers.length>1;
      for(const row of visibleReviews($,{name:plan.name,url:base})){
        const ref=reviewRef(row.source.url);
        if(!ref||ref.courseId!==plan.id||plan.blockedReviews.has(ref.key)||!inWindow(row.term,plan.year))continue;
        if(AI_TEXT.test(row.body)||privateText(row.body))continue;
        if(multi&&!namesTeacher(row.body,targetName,teachers))continue;
        if(emitted.has(ref.key))continue;
        emitted.add(ref.key);
        output.push({...row.source,term:row.term,authorization_parent:plan.parent});
        bodies[row.source.id]=row.body;
      }
      const next=safeNextPage($,currentUrl,plan.id);
      if(!next||seenUrls.has(next))break;
      if(index+1===MAX_PAGES)throw Error(`点评分页未读完：${base}`);
      currentUrl=next;
    }
  }
  if(output.length||t.sources.some(s=>s.authorization_parent))await save(cachePath(root,t),bodies);
  return output;
}

export async function refreshReviews(t,summary,options={}){
  const plans=reviewPlans(t,summary,options.root??process.cwd());
  if(!plans.length&&!t.sources.some(s=>s.authorization_parent))return;
  const reviews=await fetchReviews(t,options.root??process.cwd(),options.load??page,plans);
  const current=new Set(reviews.map(s=>s.url));
  const checked=new Set(plans.map(p=>p.id));
  const removed=t.sources.filter(s=>s.authorization_parent&&checked.has(courseId(s.url))&&!current.has(s.url));
  if(removed.length)t.withdrawnReviews=[...new Set([...t.withdrawnReviews??[],...removed.map(s=>s.url)])];
  t.sources=t.sources.filter(s=>!s.authorization_parent).concat(reviews);
}

// No community requests here. Local text must still match the archived source and current permission.
export async function feedbackForScore(t,summary,{root=process.cwd()}={}){
  const plans=new Map(reviewPlans(t,summary,root).map(p=>[p.id,p]));
  if(!plans.size)return [];
  const bodies=await read(cachePath(root,t),{}),output=[];
  for(const s of t.sources){
    if(!s.review||s.withdrawn||s.retracted||['withdrawn','missing','error'].includes(s.status))continue;
    const ref=reviewRef(s.url),plan=ref&&plans.get(ref.courseId);
    if(!plan||plan.parent!==s.authorization_parent||plan.blockedReviews.has(ref.key)||!inWindow(s.term,plan.year))continue;
    const text=bodies[s.id];
    if(typeof text!=='string'||hash(text)!==s.content_hash)throw Error(`点评缓存缺失或不匹配，请先更新教师档案：${t.id}`);
    output.push({url:s.url,title:s.title,text});
  }
  return output;
}
