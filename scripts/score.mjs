import {setTimeout as pause} from 'node:timers/promises';
import {read,save} from './lib/store.mjs';
import {stale} from './ai/version.mjs';
import {withdrawnReview} from './lib/history.mjs';
import {prepareCard,engine,evaluateCard,ratingRequest,rarityRequest,rarityVersion,cardRarity,reviewPlan} from './lib/card.mjs';

let next=0;
async function judge(payload){
  await pause(Math.max(0,next-Date.now()));
  next=Date.now()+2100;
  const res=await fetch('http://127.0.0.1:3425/v1/systemone',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});
  if(!res.ok)throw Error(`Magpie HTTP ${res.status}`);
  const result=await res.json();
  if(result.model!==engine)throw Error(`返回模型不符：${result.model}`);
  for(const [k,q] of Object.entries(payload.questions)){
    const a=result.answers?.[k];
    if(a?.type!==q.type || (q.type==='score'? !Number.isFinite(a.score)||a.score<0||a.score>4||!Number.isFinite(a.probabilities?.['未记载']):!Object.hasOwn(q.criteria,a.choice)))throw Error(`判断结果无效：${k}`);
  }
  return result;
}
async function assess(input,receipt,{axes,rarity}){
  const {state,questions}=input.payload;
  const basis={};
  for(const i of axes){
    const key='basis'+i;
    const q=questions[key];
    // Rotate the choice order on retries instead of replaying the exact request.
    const options=Object.entries(q.criteria);
    const offset=receipt.runs.length%options.length;
    basis[key]={...q,criteria:Object.fromEntries([...options.slice(offset),...options.slice(0,offset)])};
  }
  const selection=axes.length?await judge({...input.payload,questions:basis}):null;
  const ratings=selection?ratingRequest(input,selection).questions:{};
  if(rarity){
    const q=rarityRequest(input).questions.rarity;
    const prompts=['','重新独立核对最高档是否有充分证据。','逐项排除证据不足的档位后再判断。'];
    ratings.rarity={...q,instructions:prompts[receipt.rarity.runs.length]+q.instructions};
  }
  const rating=Object.keys(ratings).length?await judge({model:input.payload.model,state,questions:ratings}):null;
  if(selection){
    const answers={...selection.answers};
    for(const i of axes){
      const key='axis'+i;
      if(rating?.answers[key])answers[key]=rating.answers[key];
    }
    receipt.runs.push({model:engine,axes,answers,usage:[selection.usage,rating?.usage].filter(Boolean)});
  }
  if(rarity)receipt.rarity.runs.push({model:engine,answers:{rarity:rating.answers.rarity},...(!selection?{usage:rating.usage}:{})});
}
export async function scoreTeacher(t,s){
  const {id}=t;
  const input=prepareCard(t,s&&!withdrawnReview(t,s)?{...s,stale:stale(t,s)}:null,new Date().getUTCFullYear());
  if(!input.blocks.length){console.log(t.name,id,'没有可评分材料，跳过');return;}
  const file=`data/card-scores/${id}.json`;
  let receipt=await read(file);
  if(receipt?.version!==input.version)receipt={id,version:input.version,created:new Date().toISOString(),runs:[]};
  const version=rarityVersion(input);
  if(receipt.rarity?.version!==version)receipt.rarity={version,created:new Date().toISOString(),runs:[]};
  for(;;){
    const plan=reviewPlan(input,receipt.runs,receipt.rarity.runs);
    if(!plan.axes.length&&!plan.rarity)break;
    await assess(input,receipt,plan);
    await save(file,receipt);
  }
  const {axes}=evaluateCard(input,receipt.runs);
  const rarity=cardRarity(id,input,receipt.rarity);
  await save(`.task-work/card-audit/${id}.json`,{id,version,...rarity});
  console.log(t.name,id,axes.map(a=>a.label+':'+(a.value??a.reason)),rarity);
}

if(import.meta.main){
  const ids=[...new Set(process.argv.slice(2))];
  if(!ids.length||ids.some(id=>!/^t[0-9a-f]{16}$/.test(id)))throw Error('npm run score -- 教师ID [教师ID …]');
  for(const id of ids){
    const t=await read(`data/teachers/${id}.json`);
    if(!t)throw Error(`无档案 ${id}`);
    await scoreTeacher(t,await read(`data/summaries/${id}.json`));
  }
}
