import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';

export function withdrawnReview(t,summary){
  return summary.sources.some(s=>s.url.includes('#review-')&&(t.withdrawnReviews?.includes(s.url)||
    (s.coverage!=='link'&&!t.sources.some(x=>x.id===s.source_id&&x.content_hash===s.content_hash))));
}

// Only the current release is tracked. Older versions are built from committed blobs.
export function revisions(root=process.cwd()){
  const files=new Map();
  if(!existsSync(`${root}/.git`))return files;
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
  if(!git('rev-parse','--revs-only','HEAD').trim())return files;
  const log=git('log','--first-parent','--format=commit %H','--name-status','--no-renames','--','data/summaries');
  let commit;
  const removed=new Set();
  for(const line of log.split('\n')){
    if(line.startsWith('commit ')){commit=line.slice(7);continue;}
    const m=line.match(/^([AMD])\t(data\/summaries\/(t[a-f0-9]{16})\.json)$/);
    if(!m||removed.has(m[3]))continue;
    const [,action,path,id]=m;
    if(action==='D'){removed.add(id);continue;}
    if(!files.has(id))files.set(id,[]);
    const revision=commit;
    files.get(id).push(()=>JSON.parse(git('show',`${revision}:${path}`)));
    if(action==='A')removed.add(id);
  }
  return files;
}
export async function exportHistory(dir,t,current,versions){
  if(!current||!versions?.length)return [];
  const index=[];
  const stamps=new Set([current.verified_at]);
  for(const load of versions){
    const past=load();
    if(stamps.has(past.verified_at))continue;
    if(withdrawnReview(t,past))continue;
    stamps.add(past.verified_at);
    const url=`data/editions/${t.id}/${Date.parse(past.verified_at)}.json`;
    if(!index.length)await mkdir(`${dir}/data/editions/${t.id}`,{recursive:true});
    await writeFile(`${dir}/${url}`,JSON.stringify(past));
    index.push({verified_at:past.verified_at,url});
  }
  return index;
}
