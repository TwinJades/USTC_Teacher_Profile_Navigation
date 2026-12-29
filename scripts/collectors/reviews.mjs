import {makeSource,page} from '../lib/web.mjs';
import {reviewAuthorizedFor} from '../ai/permissions.mjs';

export function visibleReviews($,course) {
  const rows=[];
  $('.review[id^="review-"]').each((_,el)=>{
    const review=$(el);
    const id=review.attr('id');
    if(!/^review-\d+$/.test(id)||review.is('[hidden],.hidden,[aria-hidden=true]'))return;
    const content=review.find('.review-content').first().clone();
    content.find('script,style,blockquote,.ai-summary,[hidden],[aria-hidden=true]').remove();
    const body=content.text().replace(/\s+/g,' ').trim();
    if(!body||/仅登录|已隐藏|已屏蔽|仅学生可见|已删除/.test(body))return;
    const term=review.find('.left-pd-md').first().text().trim();
    const url=course.url+'#'+id;
    rows.push({source:makeSource({kind:'icourse',review:true,url,title:`${course.name} ${term} · 学生反馈`,fulltext:true},body),body});
  });
  return rows;
}
export async function collectReviews(teacher,root=process.cwd(),load=page){
  const out=[];
  for(const source of teacher.sources){
    if(source.kind!=='icourse'||!source.courses?.length||!reviewAuthorizedFor(root,source))continue;
    for(const course of source.courses){
      if(!/^https:\/\/icourse\.club\/course\/\d+\/$/.test(course.url))continue;
      const $=await load(course.url);
      for(const {source:child} of visibleReviews($,course))out.push({...child,authorization_parent:source.id});
    }
  }
  return out;
}
