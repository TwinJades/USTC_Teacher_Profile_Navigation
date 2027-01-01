import {absolute} from './web.mjs';
import {validateSummarySchema} from '../ai/validate.mjs';
const arrays=['names','units','disciplines','directions','titles','roles','emails','phones','offices','education','experience','honors','recruitment','groups','ids'];
const aliases=new Map(Object.entries({
  '少年班学院（少年班、教改试点班）':'少年班学院',
  '研究生院科学岛分院（合肥物质院）':'科学岛分院',
  '天文与空间科学学院（紫台）':'天文与空间科学学院（科教融合学院）',
  '材料科学与工程学院（金属研究所）':'材料科学与工程学院（科教融合学院）',
  '应用化学与工程学院（长春应化所）':'应用化学与工程学院（科教融合学院）',
  '能源科学与技术学院（广州能源所）':'能源科学与技术学院（科教融合学院）',
}));
export function ageGroup(year, now=new Date().getUTCFullYear()) {
  if(!year)return '未公开';
  const age=now-year;
  return age<35?'35 岁以下':age<45?'35–44 岁':age<55?'45–54 岁':age<65?'55–64 岁':'65 岁及以上';
}
export function check(t) {
  const fail=why=>{throw Error(`${t.id} ${t.name}: ${why}`);};
  if(!/^t[a-f0-9]{16}$/.test(t.id)||!t.name?.trim()||!t.sources?.length)fail('无有效身份或来源');
  function provenance(item){
    if(!item.sources?.length)fail('事实缺少来源');
    for(const s of item.sources)if(!absolute(s.url)||!s.title||!Number.isFinite(Date.parse(s.fetched_at)))fail('事实来源无效');
  }
  const papers=new Set();
  for(const p of t.publications??[]){
    if(!p.id||papers.has(p.id)||!p.title?.trim()||(p.year!=null&&!Number.isInteger(p.year)))fail('论文标识、标题或年份无效');
    papers.add(p.id);
    provenance(p);
  }
  for(const item of t.evidence??[]){
    if(!item.type||!item.text?.trim())fail('事实缺少内容');
    if(item.publication_id&&!papers.has(item.publication_id))fail('事实引用不存在的论文');
    provenance(item);
  }
  const seen=new Set();
  for(const s of t.sources){
    if(seen.has(s.id)||!/^s[a-f0-9]{16}$/.test(s.id)||!s.title||!s.kind||!Number.isFinite(Date.parse(s.fetched_at))||!/^[a-f0-9]{64}$/.test(s.content_hash))fail(`来源格式错误 ${s.id}`);
    seen.add(s.id);
    for(const l of [s,...s.links??[],...s.courses??[]])if(!absolute(l.url))fail(`不可发布链接 ${l.url}`);
    for(const [k,v] of Object.entries(s.facts??{})) {
      if(arrays.includes(k) && (!Array.isArray(v)||v.some(a=>typeof a!=='string')))fail(`非法字段 ${k}`);
      if(k==='birth_year' && (!Number.isInteger(v)||v<1800||v>new Date().getUTCFullYear()))fail(k);
    }
  }
}
export function project(t) {
  check(t);
  const result={id:t.id,name:t.name,sources:t.sources};
  if(t.evidence?.length)result.evidence=t.evidence;
  if(t.publications?.length)result.publications=t.publications;
  const sorted=t.sources.toSorted((a,b)=>Number(a.kind==='admissions')-Number(b.kind==='admissions'));
  for(const k of arrays)result[k]=[...new Set(sorted.flatMap(s=>s.facts?.[k]??[]).filter(Boolean))];
  result.units=[...new Set(result.units.map(u=>aliases.get(u)??u).filter(u=>!/[（(][^）)]*$/.test(u)&&!(u.length===10&&!/(系|院|所|室|中心|处|校|部|站|局|台|馆|公司|）)$/.test(u))))];
  result.disciplines=result.disciplines.filter(d=>!/^\d{6}\s/.test(d));
  for(const e of t.evidence??[]){
    if(e.text.startsWith('职称：')&&!result.titles.length)result.titles.push(e.text.slice(3));
  }
  const years=new Set(sorted.map(s=>s.facts?.birth_year).filter(Boolean));
  if(years.size===1)result.birth_year=[...years][0];
  result.age_group=ageGroup(result.birth_year);
  result.undergraduate=sorted.find(s=>s.facts?.undergraduate)?.facts.undergraduate;
  const links=new Map();
  for(const s of sorted) {
    const direct=s.collector==='faculty' ? s.links??[] : [...s.links??[],s];
    for(const {url,title,kind} of direct){
      if(!links.has(url)||(kind==='lab'&&links.get(url).kind==='personal'))links.set(url,{url,title,kind});
    }
  }
  result.groups=result.groups.filter(g=>! /^(?:我|本|该|我们|其|加入|进入)(?:实验室|团队|课题组|研究组)$/.test(g));
  result.recruitment=result.recruitment.filter(line=>!result.undergraduate||!line.includes(result.undergraduate));
  result.links=[...links.values()];
  result.courses=[...new Map(sorted.flatMap(s=>s.courses??[]).map(c=>[c.url,c])).values()];
  return result;
}
export function validateSummary(summary) {
  const errors=validateSummarySchema(summary);
  if(errors.length)throw Error(errors.join('; '));
}
