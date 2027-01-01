import {pageKey} from '../../site/assets/catalog.mjs';
import {collectEvidence} from '../collectors/evidence.mjs';
import {absolute} from './web.mjs';
import {read} from './store.mjs';
import {withdrawnReview} from './history.mjs';
import {splitArchive} from './publications.mjs';

// Only current, positively attributed citations can seed another crawl. Never follow
// the historical link library, draft candidates, reviews or a group's member list.
export function verifiedProfiles(t,summary){
  if(!summary||withdrawnReview(t,summary))return [];
  const rejected=new Set((summary.identities??[]).filter(x=>x.status!=='confirmed').map(x=>pageKey(x.url)));
  return summary.sources.filter(s=>s.navigation===true&&['faculty','college','personal','academic'].includes(s.kind)
    &&absolute(s.url)&&!rejected.has(pageKey(s.url))&&!['excluded','failed'].includes(s.coverage));
}

export function archiveSources(t){
  const urls=new Map();
  for(const list of [t.evidence,t.publications])for(const item of list??[]){
    for(const s of item.sources)urls.set(s.url,s);
  }
  return [...urls.values()];
}

export async function refreshArchive(t,{load,report,summary}={}){
  const current=summary??await read(`data/summaries/${t.id}.json`);
  const {evidence,checked,errors,excluded}=await collectEvidence(t,{load,report,verifiedLinks:verifiedProfiles(t,current)});
  let papers=t.publications??[];
  if(excluded?.size)papers=papers.map(p=>({...p,sources:p.sources.filter(s=>!excluded.has(pageKey(s.url)))})).filter(p=>p.sources.length);
  const archive=splitArchive(evidence,papers);
  const removed=new Set(t.withdrawnPublications??[]);
  for(const p of papers)if(p.withdrawn||p.retracted)removed.add(p.id);
  if(removed.size){
    archive.publications=archive.publications.filter(p=>!removed.has(p.id));
    archive.evidence=archive.evidence.filter(e=>!removed.has(e.publication_id));
  }
  for(const field of ['publications','evidence']){
    if(archive[field].length)t[field]=archive[field];else delete t[field];
  }
  return {checked,errors,facts:archive.evidence.length,papers:archive.publications.length,links:archiveSources(t).length};
}
