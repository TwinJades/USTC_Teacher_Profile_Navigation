import {absolute, page} from '../lib/web.mjs';
import {pageKey} from '../../site/assets/catalog.mjs';

const tidy = text => text.normalize('NFKC').replace(/\s+/g,' ').trim();
const norm = text => tidy(text).toLowerCase().replace(/[\s，,。；;：:、.]/g,'');
const activity = /发表|论文|成果|科研|课题|项目|研究(?!生|员)|应用|指导|竞赛|教学|课程|讲授|授课|获奖|荣获|研制|开发|部署|转化|突破|专利|探测|实验|计算|基金|资助|年获|工程|进展|publication|research|teaching|journal|conference|arxiv|\bdoi\b|\(20\d\d\)/i;
const categories = [
  ['学生指导',/指导.{0,15}(学生|本科|硕士|博士|团队)|指导教师|学生竞赛/],
  ['课程教学',/课程|教学|开课|主讲|授课|teaching/i],
  ['项目与应用',/基金|工程|项目|系统建设|投入使用|部署|研制|专利|grant/i],
  ['成果与奖励',/论文|发表|奖|荣誉|\(20\d\d\)|publication|arxiv/i],
];
const hostAllowed = url => /(?:^|\.)ustc\.edu\.cn$|\.github\.io$/.test(new URL(url).hostname);
const profilePath = /\/(?:page\.htm|[^/]+\/(?:zh_CN|en)\/index\.htm|~[^/]+\/?)$/i;
const topic = /论文|科研项目|研究成果|研究方向|教学|授课|获奖|荣誉|课程|研究工作|项目|学生指导|publications?|papers?|research|teaching|projects?|awards?|courses?|^cv$/i;
const member = (text,name) => text.replace(/\s/g,'').includes(name.replace(/\s/g,''));

export function mergeEvidence(records){
  const byFact=new Map();
  const paperTitles=new Map();
  for(const {type,text,sources} of records){
    const doi=text.match(/\b10\.\d{4,9}\/[-.\w/]+/i)?.[0]?.replace(/\.+$/,'');
    const citation=text.match(/\((20\d\d)\)\s*[.—]?\s*([A-Za-z][^·.]{24,})(?:[·.]|$)/);
    const paper=citation?citation[1]+norm(citation[2].replace(/[–—-]/g,'')):null;
    const key=paperTitles.get(paper)??(doi&&text.match(/10\.\d{4,9}\//g).length===1?'doi:'+doi.toLowerCase():norm(text));
    if(paper)paperTitles.set(paper,key);
    if(!byFact.has(key))byFact.set(key,{type,text,sources:[]});
    const item=byFact.get(key);
    for(const source of sources)if(!item.sources.some(s=>pageKey(s.url)===pageKey(source.url)))item.sources.push(source);
  }
  return [...byFact.values()];
}

function profileFacts($,root){
  const lines=[];
  root.find('script,style,nav,footer,header,form,aside,iframe,[hidden]').remove();
  for(const paper of root.find('article.paper').toArray()){
    const item=$(paper);
    const year=item.prevAll('.year-label').first().text().trim();
    const title=tidy(item.find('.paper-title').text());
    const venue=tidy(item.find('.paper-meta em').text());
    if(title&&/^20\d\d$/.test(year))lines.push(`论文 (${year}) ${title}${venue?' · '+venue:''}`);
    item.remove();
  }
  root.find('br').replaceWith('\n');
  root.find('p,li,div,h2,h3,tr,section,article').append('\n');
  for(const line of root.text().split(/\n|(?<=。)/).map(tidy)){
    if(line.length<12||line.length>320||!activity.test(line)||/@|电子邮件|联系方式|个人电话|联系电话|出生|党员|版权所有|导航|浏览次数|\b(?:phone|email)\b/i.test(line))continue;
    if(/^(?:·|View all|Full publication list|Research, today|Long-term|Postdoctoral Researcher|Postbaccalaureate|Autonomous research|[IVX]+\. )|未来几年|我们正站|期待与|将自主|学士学位|毕业于|搜索|示意图/i.test(line))continue;
    lines.push(line);
  }
  return [...new Set(lines)].slice(0,36);
}

export function newsFacts($,name,units,anchors){
  const content=$('.v_news_content,.wp_articlecontent');
  const paragraphs=content.find('p').toArray().map(p=>tidy($(p).text()));
  const result=[];
  for(const p of paragraphs){
    for(const sentence of p.split(/(?<=。)/)){
      if(!member(sentence,name)||!activity.test(sentence)||sentence.length>320||/@|电话|主持会议|出席|致辞|讲话|一行赴/.test(sentence))continue;
      const compact=sentence.replace(/\s/g,'');
      const affiliated=units.some(u=>compact.includes(u+name)||compact.includes(name+'('+u+')')||compact.includes(u+'的'+name));
      const project=anchors.some(a=>compact.includes(`“${a}”号`)&&compact.includes(name+'院士')&&/领导|首席科学家/.test(compact));
      if(affiliated||project)result.push(sentence);
    }
  }
  return result;
}

export async function collectEvidence(t,{load=page,report=console.warn}={}){
  const name=t.name, verified=new Set(), failed=new Set(), facts=[], seen=new Set();
  const active=t.sources.filter(s=>!['missing','error'].includes(s.status)&&!s.review&&!s.reviews);
  const units=new Set(active.flatMap(s=>s.facts?.units??[]).filter(u=>u.length>=4&&u!=='中国科学技术大学'));
  const emails=new Set(active.flatMap(s=>s.facts?.emails??[]).map(e=>e.toLowerCase()));
  const anchors=new Set();
  async function fetchPage(url){
    try{return await load(url)}catch(error){failed.add(pageKey(url));report(`${t.id} ${url} ${error.message}`);return null;}
  }
  function append(url,title,lines){
    const source={url,title,fetched_at:new Date().toISOString()};
    verified.add(pageKey(url));
    for(const text of lines){
      const type=categories.find(([,pattern])=>pattern.test(text))?.[0]??'研究工作';
      facts.push({type,text,sources:[source]});
    }
  }
  const queue=new Map();
  for(const s of active)for(const link of [s,...s.links??[]]){
    if(!['college','faculty','personal'].includes(link.kind)||!absolute(link.url)||!hostAllowed(link.url))continue;
    const u=new URL(link.url);
    if(!profilePath.test(u.pathname)&&!(link.kind==='personal'&&u.hostname.endsWith('.github.io')))continue;
    queue.set(pageKey(link.url),{url:link.url,personal:link.kind==='personal'});
  }
  for(const [key,{url,personal,child}] of queue){
    if(seen.size>=12)break;
    if(seen.has(key))continue;
    seen.add(key);
    const $=await fetchPage(url);
    if(!$)continue;
    const title=tidy($('title').text());
    const core=$('.wp_articlecontent,.v_news_content,main,.teacher_info').first();
    const root=core.length?core:$('body');
    const body=tidy(root.text());
    if(!body||/安全验证|验证码|Access denied|Just a moment/i.test(title))continue;
    const addresses=($.html().match(/[\w.+-]+@(?:mail\.)?ustc\.edu\.cn/gi)??[]).map(s=>s.toLowerCase());
    const sameMail=addresses.some(e=>emails.has(e));
    if(!child&&!sameMail&&!member(title,name)&&!member(body.slice(0,100),name))continue;
    if(!child&&emails.size&&addresses.length&&!sameMail)continue;
    if(personal&&!child&&!sameMail)continue;
    if(!child&&!personal&&new Set(addresses).size===1&&member(title,name)&&(!emails.size||sameMail))emails.add(addresses[0]);
    if(!child&&!personal&&addresses.length&&emails.has(addresses[0])){
      for(const mail of emails)if(/^[a-z0-9_-]+@ustc.edu.cn$/.test(mail)){
        const staff=`http://staff.ustc.edu.cn/~${mail.split('@')[0]}/`;
        if(!queue.has(pageKey(staff)))queue.set(pageKey(staff),{url:staff,personal:true});
      }
    }
    if(new URL(url).hostname==='staff.ustc.edu.cn'){
      if(!sameMail||!member(title,name))continue;
      for(const a of root.find('a[href]').toArray()){
        const unit=tidy($(a).text());
        if(/^[\u4e00-\u9fff]{2,12}(中心|学院|研究所)$/.test(unit)&&title.includes(unit))units.add(unit);
      }
    }
    if(!child){
      const base=new URL(url);
      for(const a of $('a[href]').toArray()){
        if(!topic.test(tidy($(a).text())))continue;
        const href=absolute($(a).attr('href'),url);
        if(!href)continue;
        const u=new URL(href);u.hash='';
        if(u.origin!==base.origin||u.search||/\.pdf$|\/list\d*\.htm$/i.test(u.pathname))continue;
        if(base.hostname.endsWith('.github.io')&&base.pathname!=='/'&&!u.pathname.startsWith(base.pathname))continue;
        if(!base.hostname.endsWith('.github.io')&&(!/^\/(?:~[^/]+|[^/]+\/(?:zh_CN|en))\//.test(base.pathname)||base.pathname.split('/')[1]!==u.pathname.split('/')[1]))continue;
        if(!queue.has(pageKey(u.href)))queue.set(pageKey(u.href),{url:u.href,personal,child:true});
      }
    }
    const lines=profileFacts($,root);
    if(!personal&&!child)for(const text of lines)for(const m of text.matchAll(/“([^”]{2,14})”号/g))anchors.add(m[1]);
    if(sameMail&&member(title,name)&&new URL(url).hostname==='staff.ustc.edu.cn')lines.unshift(title);
    const rank=body.match(/职称[:：]\s*([\u4e00-\u9fff]{2,10}?)(?=\s|学院|$)/)?.[1];
    if(rank&&!child)lines.unshift(`职称：${rank}`);
    append(url,title||`${name} · 个人主页`,lines);
  }
  const candidates=new Map();
  async function listing(url,selector){
    const $=await fetchPage(url);
    if(!$)return;
    for(const a of $(selector).toArray()){
      const title=tidy($(a).text());
      const href=absolute($(a).attr('href'),url);
      if(href&&new URL(href).origin===new URL(url).origin&&/科研|论文|成果|进展|获奖|获.*奖|竞赛|教学|突破|研究|发现|实验|探测|巡天|开课|讲授|创新|授课|团队/.test(title))candidates.set(href,title);
    }
  }
  if(/^[\u4e00-\u9fff]{2,5}$/.test(name)){
    const query=new URL('https://news.ustc.edu.cn/ssjg.jsp?wbtreeid=1001&_lucenesearchtype=1&searchScope=1');
    query.searchParams.set('lucenenewssearchkey',Buffer.from(name).toString('base64'));
    await listing(query.href,'a.col-sm-10[href^="info/"]');
  }
  if(units.has('网络信息中心'))for(let i=1;i<=5;i++)await listing(`https://ustcnet.ustc.edu.cn/33415/list${i===1?'':i}.htm`,'.news_title a[href]');
  for(const [url,title] of [...candidates].slice(0,18)){
    const $=await fetchPage(url);if(!$)continue;
    const date=tidy($('body').text()).match(/20\d\d年\d{1,2}月\d{1,2}日|20\d\d-\d\d-\d\d/)?.[0];
    const lines=newsFacts($,name,[...units],[...anchors]);
    append(url,title,lines.map(s=>`${date?date+' 报道 · ':''}${title}：${s}`));
  }
  const retained=(t.evidence??[]).map(e=>({...e,sources:e.sources.filter(s=>!verified.has(pageKey(s.url)))})).filter(e=>e.sources.length);
  return {evidence:mergeEvidence([...facts,...retained]),checked:verified.size,errors:failed.size};
}
