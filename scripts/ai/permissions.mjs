import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
const path=root=>join(root,'.task-work','ai','review-authorization.json');
export function readReviewAuthorization(root){
  try{const auth=JSON.parse(readFileSync(path(root),'utf8'));return auth.authorized&&auth.basis?.trim()?auth:null;}
  catch(e){if(e.code==='ENOENT')return null;throw e;}
}
export function reviewAuthorizedFor(root,s){
  const auth=readReviewAuthorization(root);
  return !!auth&&auth.source_ids.includes(s.authorization_parent??s.id);
}
export function authorizeReviews(root,{basis,source_ids}){
  if(!basis?.trim()||!source_ids?.length)throw Error('须提供许可依据和明确来源范围');
  const record={authorized:true,basis,source_ids,authorized_at:new Date().toISOString()};
  mkdirSync(dirname(path(root)),{recursive:true});writeFileSync(path(root),JSON.stringify(record));return record;
}
