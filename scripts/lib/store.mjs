import {mkdir, readFile, readdir, rename, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
export async function read(file, fallback) {
  try { return JSON.parse(await readFile(file,'utf8')); }
  catch(e) { if(e.code==='ENOENT') return fallback; throw e; }
}
export async function save(file,value) {
  await mkdir(dirname(file),{recursive:true});
  const temp = file+'.'+process.pid+'.tmp';
  await writeFile(temp,JSON.stringify(value,null,2)+'\n');
  await rename(temp,file);
}
export async function pool(items,limit,fn) {
  let next=0;
  const output=new Array(items.length);
  async function worker() {
    while(next<items.length) { const i=next++; output[i]=await fn(items[i],i); }
  }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));
  return output;
}
export async function records(dir='data/teachers') {
  const files=await readdir(dir).catch(e=>{if(e.code==='ENOENT')return []; throw e;});
  return pool(files.filter(f=>f.endsWith('.json')).sort(),24,async f=>{
    const item=await read(`${dir}/${f}`);
    if(`${item.id}.json`!==f)throw Error(`标识与文件名不一致 ${f}`);
    return item;
  });
}
