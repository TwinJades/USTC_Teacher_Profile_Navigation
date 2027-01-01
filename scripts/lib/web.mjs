import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { loadBuffer } from 'cheerio';

export const hash = value => createHash('sha256').update(value).digest('hex');
export function absolute(href, base) {
  if (typeof href !== 'string' || !href.trim() || href.startsWith('#')) return '';
  const url = URL.parse(href.trim(), base);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return '';
  const host = url.hostname;
  if (!host.includes('.') || /(^|\.)(localhost|local|internal|rstar\.ustc\.edu\.cn)\.?$|^\d+\.\d+\.\d+\.\d+$/.test(host) || /[?&](sessionid|token|ticket|password)=/i.test(url.search)) return '';
  return url.href;
}
export function makeSource(fields, text, key = fields.url) {
  return { ...fields, id: 's' + hash(String(key)).slice(0,16), fetched_at: new Date().toISOString(), content_hash: hash(text) };
}
export function clean($) {
  $('script,style,template,header,footer,nav,noscript,iframe,svg,form,aside,[_tsites_encrypt_field],[hidden],.nav,.menu,.footer,.header,.sidebar,.ai-summary,[aria-hidden=true]').remove();
  $('br').replaceWith('\n');
  $('p,li,section,tr,h1,h2,h3,h4,div').append('\n');
  return $('body').text().replace(/[\t \u00a0]+/g,' ').replace(/ *\n\s*/g,'\n').trim();
}
const cache = '.task-work/web';
const inflight = new Map();
const hosts = new Map();
async function request(input, method = 'GET') {
  let address = absolute(input);
  for (let redirects = 0; address && redirects <= 5; redirects++) {
    const host = new URL(address).hostname;
    const next = Math.max(Date.now(),hosts.get(host) || 0);
    hosts.set(host,next + (host === 'icourse.club' ? 1200 : 450));
    if (next > Date.now()) await delay(next-Date.now());
    const res = await fetch(address,{method, redirect:'manual', signal:AbortSignal.timeout(host==='xspt.ustc.edu.cn'?60000:15000),headers:{'user-agent':'USTC-Teacher-Profile-Navigation/1.0 (public academic directory)'}});
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel();
      address = absolute(res.headers.get('location'),address);
      continue;
    }
    return res;
  }
  throw new Error('不允许的地址或过多重定向');
}
export async function probe(url) {
  let res = await request(url,'HEAD');
  if ([403,405,501].includes(res.status)) res = await request(url);
  await res.body?.cancel();
  return res.status;
}
async function download(url,refresh=false) {
  const file = `${cache}/${hash(url)}`;
  const saved = !refresh && await readFile(file).catch(e=>{if(e.code!=='ENOENT')throw e;});
  if (saved && Date.now()-saved.readDoubleBE() < 86400000) return saved.subarray(8);
  const res = await request(url);
  if (!res.ok || !/html|xml|text\/plain|application\/json/i.test(res.headers.get('content-type') || '')) {
    await res.body?.cancel();
    throw new Error(`HTTP ${res.status} 非正文 ${url}`);
  }
  const chunks = [Buffer.alloc(8)];
  let size=0;
  for await (const chunk of res.body) {
    if ((size+=chunk.length)>12*1024*1024) throw new Error(`页面过大 ${url}`);
    chunks.push(chunk);
  }
  chunks[0].writeDoubleBE(Date.now());
  const data = Buffer.concat(chunks);
  await mkdir(cache,{recursive:true});
  await writeFile(file,data);
  return data.subarray(8);
}
export async function json(url) { return JSON.parse((await download(url)).toString('utf8')); }
export async function page(url,{refresh=false}={}) {
  if(!inflight.has(url)) inflight.set(url,download(url,refresh).finally(()=>inflight.delete(url)));
  const data = await inflight.get(url);
  return loadBuffer(data,{baseURI:url,encoding:{defaultEncoding:'utf-8'}});
}
