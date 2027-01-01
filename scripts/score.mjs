import {setTimeout as sleep} from 'node:timers/promises';
import {read,save,pool} from './lib/store.mjs';
import {hash,page} from './lib/web.mjs';
import {prepareCard,storedCard,cardLinks,engine,evaluateCard,candidates,representativeRequest,classroomKey} from './lib/card.mjs';
import {feedbackForScore} from './collectors/reviews.mjs';
import {discover,catalogFor,rankPages,linkRequest,reading} from './lib/card-reading.mjs';

// Serialize admissions, not the network calls. A 429 pauses all branches in this process.
export function scheduler(send,now=Date.now,delay=sleep){
  let gate=Promise.resolve(),next=0,interval=2100,exhausted=false;
  return async payload=>{
    for(let attempt=0;;attempt++){
      gate=gate.then(async()=>{
        while(next>now())await delay(next-now());
        next=now()+interval;
      });
      await gate;
      if(exhausted)throw Error('Decision 额度已用尽');
      const res=await send(payload);
      if(res.status===422&&/budget has been exceeded/i.test(await res.clone().text())){
        exhausted=true;
        throw Error('Decision 额度已用尽');
      }
      if(res.status!==429){
        if(res.ok)interval=Math.max(2100,interval-100);
        return res;
      }
      const header=res.headers.get('retry-after');
      const reset=!header&&(await res.clone().text()).match(/Limit resets at: (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) UTC/);
      const wait=header?(/^\d+$/.test(header)?Number(header)*1000:Date.parse(header)-now()):reset&&Date.parse(reset[1].replace(' ','T')+'Z')-now()+1000;
      const backoff=Math.max(2100,wait>0?wait:5000*2**attempt);
      next=Math.max(next,now()+backoff);interval=Math.min(10000,interval*1.5);
      console.warn(`Decision 429，暂停 ${Math.ceil(backoff/1000)} 秒`);
      if(attempt>=4)return res;
      await res.body?.cancel();
    }
  };
}
const request=scheduler(body=>fetch('http://127.0.0.1:3425/v1/systemone',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(180000)}));
async function judge(file,payload){
  const body=JSON.stringify(payload),fingerprint=hash(body);
  const old=await read(file);
  if(old?.fingerprint===fingerprint&&old.overflow)throw new RangeError('模型上下文超限');
  if(old?.fingerprint===fingerprint&&old.model===engine)return old;
  const res=await request(body);
  if(!res.ok){
    const detail=(await res.text()).replace(/[a-f0-9]{24,}/gi,'[redacted]').slice(0,350);
    if(res.status===400&&/more than max_model_len=\d+|Packed D3 request exceeds max_model_len/i.test(detail)){
      await save(file,{fingerprint,overflow:true});
      throw new RangeError('模型上下文超限');
    }
    throw Error(`Magpie HTTP ${res.status}: ${detail}`);
  }
  const {model,answers,usage}=await res.json();
  if(model!==engine)throw Error(`返回模型不符：${model}`);
  for(const [k,q] of Object.entries(payload.questions)){
    const a=answers?.[k];
    if(a?.type!==q.type||!Number.isFinite(a.confidence)||a.confidence<0||a.confidence>1||
      (q.type==='choice'&&!Object.hasOwn(q.criteria,a.choice)))throw Error(`判断结果无效：${k}`);
    if(q.type==='score'&&(!Number.isFinite(a.score)||a.score<0||a.score>4||q.criteria.some(label=>{
      const p=a.probabilities?.[label];return !Number.isFinite(p)||p<0||p>1;
    })))throw Error(`评分无效：${k}`);
  }
  const result={model,answers,usage,fingerprint};
  await save(file,result);return result;
}

async function assess(file,name,archive,ranked,payload){
  for(const budget of [60000,54000,46000,36000]){
    const {state,used}=reading(name,archive,ranked,budget);
    try{
      const result=await judge(`${file}-${budget}.json`,payload(state));
      await save(`${file}-read.json`,{budget,used,usage:result.usage});
      return result;
    }catch(error){if(!(error instanceof RangeError)||budget===36000)throw error;}
  }
}

export async function scoreTeacher(t,s,{refresh=false,published=false}={}){
  const {id,name}=t,file=`data/card-scores/${id}.json`;
  const previous=await read(file);
  const feedback=await feedbackForScore(t,s);
  const feedbackHash=hash(JSON.stringify(feedback));
  const comments=feedback.length?catalogFor(name,feedback).rows.map(row=>({...row,required:true,priority:4})):[];
  if(!refresh&&previous?.feedbackHash===feedbackHash&&storedCard(t,s,previous)?.pending===false){console.log(name,'复用已有回执');return;}
  const input=prepareCard(t,s);
  const { [classroomKey]:classroom,...questions }=input.payload.questions;
  const dir=`.task-work/card-audit/web/${id}/${input.version}`;
  const links=cardLinks(t,s);
  const fresh=new Set(refresh||published||previous?links.map(l=>l.url):[]);
  const {pages,failed}=await discover(t,links,url=>page(url,{refresh:fresh.has(url)}));
  if(previous&&failed.some(f=>fresh.has(f.url)&&links.some(l=>l.required&&l.url===f.url)))throw Error('必读来源抓取不完整，保留旧回执');
  if(!pages.length&&!input.blocks.length)throw Error('没有可评分材料');
  const {rows,state}=catalogFor(name,pages);
  const catalog=rows.map(({key,url,title,required,text,tokens})=>({key,url,title,required,hash:hash(text),tokens:tokens.length}));
  await save(`${dir}/sources.json`,{catalog,failed});
  console.log(name,'可读页面',pages.length,'抓取失败',failed.length);
  const priorities={};
  for(let start=0;start<rows.length;start+=24){
    const pick=await judge(`${dir}/link1-${start}.json`,linkRequest(state,rows.slice(start,start+24)));
    Object.assign(priorities,pick.answers);
  }
  const ranked=rankPages(rows,priorities);
  if(!input.blocks.length&&!ranked.some(p=>p.required||p.priority>=.5))throw Error('选链后无有效正文');
  const run=await assess(`${dir}/score1`,name,input.payload.state,ranked,state=>({...input.payload,state,questions}));
  if(feedback.length){
    const opinions=await assess(`${dir}/feedback1`,name,'以下仅为学生亲历反馈，不是科研或教学业绩。',comments,state=>({model:input.payload.model,state,questions:{[classroomKey]:classroom}}));
    run.answers[classroomKey]=opinions.answers[classroomKey];
  }
  const runs=[run],pool=candidates(runs),overview=ranked;
  if(comments.length)overview.unshift(...comments);
  const receipt={id,version:input.version,identity:input.identity,materials:input.materials,asOf:input.period.to,created:new Date().toISOString(),feedbackCount:feedback.length,feedbackHash,runs};
  const card=evaluateCard(input,receipt);
  if(!card)throw Error('评分回执不完整，保留旧版');
  if(pool.length){
    try{
      receipt.final=await assess(`${dir}/final`,name,input.payload.state,overview,state=>representativeRequest(state,pool));
    }catch(error){
      if(previous?.final)await save(`${dir}/previous-receipt.json`,previous);
      await save(file,receipt);
      console.warn(id,'属性评分已保存，代表性推荐失败：',error.message);
      if(error.message==='Decision 额度已用尽')throw error;
      return;
    }
  }
  await save(file,receipt);
  console.log(name,id,`${pool.length} 项单轮判断`,card.axes.map(a=>a.label+':'+(a.value??'?')),card.grade??'?');
}

export async function runBatch(ids,run){
  let paused=false;
  await pool(ids,5,async id=>{
    if(paused)return;
    try{await run(id);}
    catch(error){
      if(error.message==='Decision 额度已用尽')paused=true;
      console.error(id,error);process.exitCode=1;
    }
  });
}
if(import.meta.main){
  const args=process.argv.slice(2),refresh=args.includes('--refresh');
  const ids=args.includes('--pending')?await read('.task-work/card-audit/pending.json'):[...new Set(args.filter(x=>x!=='--refresh'))];
  if(!ids)throw Error('请先运行 npm run build 生成待补评清单');
  if(args.includes('--pending')&&!ids.length){console.log('没有待补评档案');process.exit(0);}
  if(!ids.length||ids.some(id=>!/^t[0-9a-f]{16}$/.test(id)))throw Error('npm run score -- [--refresh] 教师ID [教师ID …]');
  await runBatch(ids,async id=>{
    const t=await read(`data/teachers/${id}.json`);
    if(!t)throw Error(`无档案 ${id}`);
    await scoreTeacher(t,await read(`data/summaries/${id}.json`),{refresh});
  });
}
