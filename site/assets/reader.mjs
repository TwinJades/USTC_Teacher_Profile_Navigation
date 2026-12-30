import MarkdownIt from 'markdown-it';
import {h,externalLink,hostOf} from './common.mjs';

const md=new MarkdownIt({html:false,linkify:false}).disable('image');
md.validateLink=url=>/^https?:\/\//i.test(url)&&URL.canParse(url);
let serial=0;
function citation(n,ref,locate){
  const id=`reference-${++serial}`;
  const trigger=h('button',{type:'button',class:'cite','aria-expanded':'false','aria-label':`引用 ${n}：${ref.title}`,'aria-controls':id},`[${n}]`);
  const jump=h('button',{type:'button'},'定位来源');
  const card=h('span',{id,popover:'auto',role:'group','aria-label':'引用预览',class:'reference-preview'},
    h('strong',{},`[${n}] ${ref.title}`),h('small',{},hostOf(ref.url)),h('span',{},externalLink(ref.url,'打开原文 ↗'),jump));
  const wrap=h('span',{class:'citation'},trigger,card);
  let timer,pinned=false;
  function open(){
    clearTimeout(timer);
    if(!trigger.isConnected)return;
    if(!card.matches(':popover-open'))card.showPopover({source:trigger});
    const box=trigger.getBoundingClientRect();
    card.style.left=`${Math.max(10,Math.min(innerWidth-card.offsetWidth-12,box.left-20))}px`;
    const above=box.top-card.offsetHeight-6;
    card.style.top=`${Math.max(8,box.bottom+card.offsetHeight+12>innerHeight?above:box.bottom+6)}px`;
  }
  card.onbeforetoggle=e=>{
    trigger.setAttribute('aria-expanded',String(e.newState==='open'));
    if(e.newState==='closed')pinned=false;
  };
  trigger.popoverTargetElement=card;
  trigger.popoverTargetAction='show';
  trigger.onclick=e=>{e.preventDefault();if(pinned)card.hidePopover();else{open();pinned=true;}};
  trigger.onpointerenter=e=>{clearTimeout(timer);if(e.pointerType==='mouse'&&!pinned)timer=setTimeout(open,180);};
  card.onpointerenter=()=>clearTimeout(timer);
  wrap.onpointerleave=()=>{clearTimeout(timer);if(!pinned)timer=setTimeout(()=>card.hidePopover(),240);};
  wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))card.hidePopover();};
  jump.onclick=()=>{card.hidePopover();locate(ref);};
  return wrap;
}

// Only translate parser tokens to DOM. No raw HTML, embedded images or event attributes.
export function markdown(text,refs,locate,inline=false){
  const root=document.createDocumentFragment();
  function render(tokens,parent){
    let node=parent;
    for(const t of tokens){
      if(t.type==='inline'){render(t.children,node);continue;}
      if(t.nesting===-1){node=node.parentNode;continue;}
      if(t.nesting===1){
        const el=t.type==='link_open'?externalLink(t.attrGet('href'),''):document.createElement(t.tag);
        if(t.tag==='ol'&&t.attrGet('start'))el.start=Number(t.attrGet('start'));
        node.append(el);node=el;continue;
      }
      if(t.type==='text'&&!node.closest?.('a')){
        let offset=0;
        for(const m of t.content.matchAll(/(?:\[\^?|【)(\d+(?:[,，、]\s*\d+)*)(?:\]|】)/g)){
          node.append(t.content.slice(offset,m.index));
          for(const n of m[1].split(/[,，、]\s*/).map(Number))node.append(refs[n-1]?citation(n,refs[n-1],locate):`[${n}]`);
          offset=m.index+m[0].length;
        }
        node.append(t.content.slice(offset));
      }else if(t.type==='softbreak')node.append('\n');
      else if(t.type==='hardbreak'||t.type==='hr')node.append(document.createElement(t.tag||'br'));
      else if(t.type==='code_inline')node.append(h('code',{},t.content));
      else if(t.type==='fence'||t.type==='code_block')node.append(h('pre',{},h('code',{},t.content)));
      else node.append(t.content);
    }
  }
  render(inline?md.parseInline(text,{}):md.parse(text,{}),root);
  return root;
}
