import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {attributedNews,pageText,reading,catalogFor,rankPages,linkRequest} from '../scripts/lib/card-reading.mjs';
import {scheduler} from '../scripts/score.mjs';

test('预算耗尽时停止已排队和后续请求，普通 422 不触发停机',async()=>{
  let hits=0,time=0;
  const send=scheduler(async()=>new Response(++hits===1?'bad input':'Budget has been exceeded!',{status:422}),()=>time,async ms=>{time+=ms;});
  assert.equal((await send('input')).status,422);
  await assert.rejects(send('exhausted'),/额度已用尽/);
  await assert.rejects(send('queued'),/额度已用尽/);
  assert.equal(hits,2);
});
test('网页保留表单内文章及整组论文，移除导航、重复段落及联系方式',()=>{
  const text=pageText(load('<nav>首页</nav><form><article>第一篇</article><article>第二篇</article><p>第二篇</p><p>联系 a@example.com</p></form>'));
  assert.equal(text,'第一篇\n第二篇');
});
test('正文提及验证码仍可阅读',()=>{
  const text=pageText(load(`<article>使用验证码。${'示例正文。'.repeat(1200)}末尾成果</article>`));
  assert.match(text,/末尾成果/);
});
test('跨批次可比较成本与摘要，按全局优先级展开，普通论文只读摘要',()=>{
  const {rows,state}=catalogFor('张三',[
    {url:'https://arxiv.org/html/a',title:'普通论文',abstract:'甲摘要',text:'不该展开的部分'.repeat(300)},
    {url:'https://arxiv.org/html/b',title:'代表作',abstract:'乙摘要',text:'重要发现'.repeat(300)},
    {url:'c',title:'课程',text:'完成授课'}]);
  const req=linkRequest(state,rows.slice(1));
  assert.match(req.state,/甲摘要/);assert.match(req.state,/\d+ tokens/);
  const ranked=rankPages(rows,{L0:{score:1},L1:{score:2},L2:{score:1.5}});
  const result=reading('张三','简介',ranked,500);
  assert.match(result.state,/乙摘要.*完成授课.*甲摘要.*重要发现/s);
  assert.doesNotMatch(result.state,/不该展开/);
});
test('新闻仅有姓名或同名异单位不作归属依据',()=>{
  const t={name:'张三',sources:[{facts:{units:['数学学院']}}]};
  const match=unit=>attributedNews(load(`<div class="v_news_content"><p>${unit}教授张三主持了新项目的启动仪式。</p></div>`),t);
  assert.equal(match('计算机学院'),false);assert.equal(match('数学学院'),true);
});
test('长论文不挤掉短材料，按 token 分配余额',()=>{
  const {rows}=catalogFor('张三',[{title:'长文',url:'a',text:'内容'.repeat(1000)},{title:'短文',url:'b',text:'完成授课'}]);
  const {state,used}=reading('张三','档案',rankPages(rows,{L0:{score:4},L1:{score:2}}),500);
  assert.match(state,/完成授课/);assert.equal(used.at(-1).truncated,true);
  assert.ok(used.reduce((n,x)=>n+x.tokens,0)<500);
});
test('队列按间隔放行，遵循服务端退避并只补失败请求',async()=>{
  let time=0;const calls=[];
  const send=scheduler(async body=>{calls.push([time,body]);return calls.length===1?new Response(null,{status:429,headers:{'retry-after':'12'}}):new Response();},()=>time,async ms=>{time+=ms;});
  await send('a');await send('b');
  assert.deepEqual(calls.map(c=>c[1]),['a','a','b']);assert.equal(calls[1][0],12000);assert.ok(calls[2][0]>=14100);
});
