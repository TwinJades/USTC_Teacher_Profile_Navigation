import {h} from './common.mjs';
import {tierOf,maxScore} from './attribute-scale.mjs';

const pct=p=>`${(p*100).toFixed(1)}%`;
const average=runs=>runs[0].probabilities.map((_,i)=>runs.reduce((n,r)=>n+r.probabilities[i],0)/runs.length);
const distribution=(values,labels)=>h('span',{class:'prob-strip',role:'img','aria-label':values.map((p,i)=>`${labels[i]} ${pct(p)}`).join('，')},
  values.map((p,i)=>h('span',{style:`width:${p*100}%`,title:`${labels[i]} ${pct(p)}`})));

function breakdown(labels,runs,headings){
  return h('table',{class:'prob-table'},
    h('thead',{},h('tr',{},h('th',{scope:'col'},'档位'),headings.map(title=>h('th',{scope:'col'},title)))),
    h('tbody',{},labels.map((label,i)=>h('tr',{},h('th',{scope:'row'},label),runs.map(r=>h('td',{},pct(r.probabilities[i]))))),
      h('tr',{},h('th',{scope:'row'},'模型原判'),runs.map(r=>h('td',{},r.choice??r.score.toFixed(3)))),
      h('tr',{},h('th',{scope:'row'},'置信度'),runs.map(r=>h('td',{},pct(r.confidence))))));
}

function chart(data,card,url){
  const picked=new Set(card.axes.map(a=>a.label));
  const body=h('div',{class:'prob-rows'});
  const single=data.rarity.length===1;
  const rounds=data.rarity.map((_,i)=>`第 ${i+1} 轮`);
  const modes=single?['属性评分 · 单轮']:['属性评分 · 三轮均值',...rounds];
  const mode=h('select',{'aria-label':'选择概率图数据'},[...modes,'展示代表性'].map((s,i)=>h('option',{value:i},s)));
  const legend=h('div',{class:'prob-legend'});
  function render(){
    const index=mode.selectedIndex,rep=index===modes.length;
    const labels=rep?data.representativeCriteria:['未记载','一档','二档','三档','四档'];
    body.classList.toggle('prob-rep',rep);
    legend.classList.toggle('prob-rep',rep);
    legend.replaceChildren(...labels.map(label=>h('span',{},label)));
    const rows=data.dimensions.map(d=>{
      if(d.unavailable)return h('div',{class:'prob-absent'},h('span',{},`${tierOf[d.label]} · ${d.label}`),h('span',{},'暂无可用的学生反馈，未评分'),h('span',{},'?'));
      const values=rep?d.representation?.probabilities:index?d.runs[index-1].probabilities:average(d.runs);
      const number=d.value===null?'?':rep?d.representation?.score.toFixed(2):index?(d.runs[index-1].score*maxScore/4).toFixed(1):d.value;
      const row=h('details',{class:'prob-row'},h('summary',{},
        h('span',{class:'prob-name'},`${tierOf[d.label]} · ${d.label}`),
        values?distribution(values,labels):h('span',{class:'muted'},'暂无推荐数据'),
        h('span',{class:'prob-number'},String(number??'—')),
        h('span',{class:'prob-picked'},picked.has(d.label)?'上卡':'')));
      row.addEventListener('toggle',()=>{
        if(!row.open||row.childElementCount!==1)return;
        row.append(h('div',{class:'prob-breakdown'},h('p',{},d.rule),breakdown(d.criteria,d.runs,rounds),
          d.representation?breakdown(data.representativeCriteria,[d.representation],['展示代表性']):h('p',{},'暂无模型推荐数据。')));
      });
      return row;
    });
    body.replaceChildren(...rows);
  }
  mode.addEventListener('change',render);render();
  return h('div',{class:'prob-panel'},
    h('div',{class:'prob-head'},h('strong',{},`${data.engine} · ${data.dimensions.length} 项属性`),mode),
    h('p',{class:'field-note'},`科研活力 · ${data.period.type==='rolling'?'按评分日回溯三年':'旧版自然年口径'}：${data.period.from} 至 ${data.period.to}。`),
    h('p',{class:'field-note'},'色块长度表示各档概率，虚线为 50%。未记载表示材料不足，不代表能力低。点开一行查看档位含义和原始判断。'),
    h('p',{class:'field-note'},'按属性分加权取前六：金（S）×3，银（A）×2，铜（B）×1。卡面显示原分，模型推荐分仅供查看。'),
    legend,body,
    h('p',{class:'field-note'},single?'单轮判断，原分 × 37.5 后四舍五入。代表性另按 0–4 分显示。':'属性总览的条形为三轮平均概率，右侧为收敛分。原分 × 37.5，取分差最小且相差不超过 12 分的两轮平均，同差取中位数。代表性单独按 0–4 分显示。'),
    h('details',{class:'prob-grade'},h('summary',{},`稀有度 · ${card.grade??'?'} 的${single?'单':'三'}轮判断`),breakdown(data.grades.map(s=>s==='unknown'?'未知':s),data.rarity,rounds)),
    h('a',{href:url,download:'decision.json'},'下载全部原始数据（JSON）'));
}

export function decisionControls(teacher,verification,historical=false){
  const group=h('div',{class:'audit-controls'});
  function disclosure(label,content){
    const panel=h('div',{class:'audit-body',hidden:true},content);
    const id=verification&&group.childElementCount===0?'generation-panel':'decision-panel';
    panel.id=id;
    const button=h('button',{type:'button','aria-controls':id,'aria-expanded':'false'},label);
    group.append(button,panel);
    button.addEventListener('click',()=>{
      panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));
    });
    return button;
  }
  if(verification)disclosure('生成与核验详情',verification);
  if(historical)return group;
  const panel=h('div',{},h('p',{class:'field-note',role:'status'},teacher.cardScore?'正在读取模型判断…':'这份档案暂无当前有效的决策模型评分。'));
  const toggle=disclosure('决策模型详情',panel);
  if(teacher.cardScore?.pending)group.append(h('p',{class:'field-note'},'档案已有新材料，暂时展示上次测评。'));
  if(!teacher.cardScore)return group;
  const url=`data/decisions/${teacher.id}.json`;
  let loaded=false;
  toggle.addEventListener('click',async()=>{
    if(loaded||toggle.getAttribute('aria-expanded')!=='true')return;
    loaded=true;
    try{
      const response=await fetch(new URL(url,document.baseURI));
      if(!response.ok)throw Error('评分读取失败');
      panel.replaceChildren(chart(await response.json(),teacher.cardScore,url));
    }catch{
      loaded=false;
      panel.replaceChildren(h('p',{role:'alert'},'无法加载决策数据，请收起后重新展开。'));
    }
  });
  return group;
}
