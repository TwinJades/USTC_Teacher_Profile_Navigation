import {readdir} from 'node:fs/promises';
export async function assignments(items,{flat=false,limit,dir='.task-work/direct'}={}){
  const slots=flat?10:5;
  const count=Math.min(Number(limit??slots),slots);
  const files=new Set(await readdir(dir).catch(e=>{if(e.code!=='ENOENT')throw e;return [];}));
  const reviewers=[],authors=[];
  for(const {teacher_id:id,name,action,summary_exists} of items){
    if(files.has(`${id}.result.md`))continue;
    const task={teacher_id:id,name,action};
    if(!flat){authors.push({...task,role:'teacher-lead'});if(authors.length>=count)break;continue;}
    const roles=summary_exists?['author-1']:['author-1','author-2','author-3'];
    const missing=roles.filter(role=>!files.has(`${id}.${role}.md`));
    if(!missing.length){reviewers.push({...task,role:'verifier'});if(reviewers.length>=count)break;}
    else for(const role of missing)if(authors.length<count)authors.push({...task,role});
  }
  return {mode:flat?'flat':'nested',slots,tasks:[...reviewers,...authors].slice(0,count)};
}
