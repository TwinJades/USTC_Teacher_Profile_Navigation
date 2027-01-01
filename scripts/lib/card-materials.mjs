import {publicationText} from './publications.mjs';

// Keep provenance beside the input, not in the model's state. Never serialize a
// source or summary object: both also carry operational and personal fields.
const fields={units:'单位',disciplines:'学科',titles:'职称',roles:'任职',directions:'方向',education:'教育经历',experience:'工作经历',honors:'荣誉',recruitment:'招生',groups:'团队',undergraduate:'本科生进组'};
const key=text=>text.normalize('NFKC').replace(/[\s，,。；;：:、.]/gu,'').toLowerCase();
export function clean(text){
  return String(text??'').replace(/(?:电子邮箱|电子邮件|邮箱|电话|手机|办公室(?:地址)?|办公地点|通讯地址|联系电话|联系方式|\b(?:email|phone|office|tel))\s*[:：]\s*[^，；。\n]+/gi,'')
    .replace(/[\w.+-]+\s*(?:@|＠|\[at\]|\(at\))\s*[\w.-]+/gi,'')
    .replace(/(?<!\d)(?:\+?86[ -]?)?(?:1[3-9]\d{9}|0\d{2,3}[ -]?\d{7,8})(?!\d)/g,'')
    .replace(/https?:\/\/[^\s，。；）]+/gi,'').trim();
}

export function cardMaterials(t){
  const blocks=[],seen=new Set();
  function add(label,text,url){
    const value=clean(text),id=key(value);
    if(!id||seen.has(id))return;
    seen.add(id);
    blocks.push({text:`${label}：${value}`,url});
  }
  for(const p of t.publications??[])add('论文',publicationText(p),p.sources[0].url);
  const facts=t.evidence??[];
  for(const e of facts)add(e.type,e.text,e.sources[0].url);
  const recorded=facts.map(e=>key(e.text));
  const course=c=>add('授课',`${c.name} ${(c.terms??[]).join(' ')}`,c.url);
  for(const s of t.sources){
    if(['error','missing','withdrawn'].includes(s.status)||s.withdrawn||s.review||s.reviews||s.authorization_parent||s.kind==='mentor')continue;
    for(const [field,label] of Object.entries(fields)){
      for(const value of [s.facts?.[field]??[]].flat()){
        if(field==='honors'&&recorded.some(line=>line.includes(key(value))))continue;
        add(label,value,s.url);
      }
    }
    for(const c of s.courses??[])course(c);
  }
  return blocks;
}
