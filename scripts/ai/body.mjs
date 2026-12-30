import {decisionLine} from './dispatch.mjs';
import MarkdownIt from 'markdown-it';
const parser=new MarkdownIt({html:false});
// 模型只交正文；任务元数据来自账本和运行记录。
export function bodyOf(input) {
  const lines=String(input).trim().split(/\r?\n/);
  const tokens=parser.parse(lines.join('\n'),{});
  const heads=tokens.filter(t=>t.type==='heading_open'&&t.level===0&&['h1','h2'].includes(t.tag));
  const blocks=[];
  let start=0,title='';
  function flush(end){
    const text=lines.slice(start,end).join('\n').trim();
    if(text)blocks.push({title,text});
  }
  for(const h of heads){
    flush(h.map[0]);
    title=lines[h.map[0]].replace(/^#{1,2}\s+/,'');
    start=h.map[1];
  }
  flush(lines.length);
  const [first,...sections]=blocks;
  return {overview:first?.text??'',sections};
}
export function submission(raw,a){
  if(a.action!=='verifier')throw Error('只有审核者能提交决定');
  const lines=raw.trim().split('\n');
  const decision=decisionLine(lines.shift());
  const text=lines.join('\n').trim();
  if(decision.action==='repair')return {verdict:'repair',reason:text,role:decision.role};
  return {verdict:'pass',...bodyOf(text)};
}
