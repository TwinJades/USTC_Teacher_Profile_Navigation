// 模型只交正文；任务元数据来自账本和运行记录。
export function bodyOf(input) {
  const blocks=String(input).replace(/^```(?:markdown|md)?\s*\n|\n```\s*$/gi,'').trim()
    .replace(/【(\d+)】|\[\^(\d+)\]/g,(_,a,b)=>`[${a||b}]`)
    .replace(/\[(\d+(?:[,，、]\s*\d+)+)\]/g,(_,n)=>n.split(/[,，、]\s*/).map(x=>`[${x}]`).join(''))
    .replace(/^\*\*([^*\n]{1,30})\*\*\s*$/gm,'## $1').split(/^(?=#{1,4}\s)/m);
  const sections=[];
  let overview='';
  for(const block of blocks){
    const [,title,body]=block.match(/^#{1,4}\s*([^\n]+)\n?([\s\S]*)$/)??[null,'',block];
    const text=body.trim();if(!text)continue;
    if(!overview)overview=text;else sections.push({title:title.trim()||'补充信息',text});
  }
  return {overview,sections};
}
export function submission(raw,a){
  if(a.action!=='verifier')throw Error('只有审核者能提交决定');
  const lines=raw.trim().split('\n');
  const decision=lines.shift().replace(/[#*：:\s]/g,'');
  const text=lines.join('\n').trim();
  if(!['通过','退修'].includes(decision))throw Error('未得到明确审核结论，保留原稿，需重新核验');
  if(decision==='退修')return {verdict:'repair',reason:text};
  return {verdict:'pass',...bodyOf(text)};
}
