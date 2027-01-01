import {readTeacherPage} from '../collectors/icourse.mjs';
import {withdrawnReview} from './history.mjs';
import {makeSource} from './web.mjs';

// A reviewed link authorizes discovery, not importing every class on a page.
// Require agreement on the course URL as well as the current teacher identity.
export async function reviewedCourseMetadata(t,summary,load=readTeacherPage){
  if(!summary?.courses?.length||withdrawnReview(t,summary))return [];
  const ids=summary.identities??[];
  const excluded=new Set(ids.filter(a=>a.status!=='confirmed').map(a=>a.url));
  const urls=new Set(ids.filter(a=>a.status==='confirmed'&&/^https:\/\/icourse\.club\/teacher\/\d+\/$/.test(a.url)&&!excluded.has(a.url)).map(a=>a.url));
  if(urls.size!==1)return [];
  const [url]=urls;
  if(t.sources.some(s=>s.kind==='icourse'&&!s.review&&(s.url!==url||s.match_method!=='reviewed_courses'||s.withdrawn||s.status==='withdrawn')))return [];
  const entries=new Map(summary.courses.filter(c=>!excluded.has(c.url)).map(c=>[c.url,c]));
  const info=await load(url);
  if(info.name!==t.name||info.pageErrors.length||info.courseErrors.length||info.courseCount!==null&&info.courses.length!==info.courseCount)throw Error('教师页身份或分页不完整');
  const courses=info.courses.filter(c=>{
    const ref=entries.get(c.url);
    if(!ref||ref.code&&c.code&&ref.code!==c.code)return false;
    const normalize=value=>value.normalize('NFKC').replace(/\s/g,'');
    const title=normalize(ref.name),name=normalize(c.name);
    if(title===name)return true;
    const suffix=title.match(/\(([^()]*)\)$/);
    return !!suffix&&title.slice(0,suffix.index)===name&&suffix[1].split(/[,、;]/).includes(normalize(t.name));
  });
  if(!courses.length)return [];
  const source=makeSource({url,kind:'icourse',title:info.title,match_method:'reviewed_courses',facts:{names:[info.name]},courses},JSON.stringify(courses));
  return [{name:t.name,source,anchors:[t.id,url]}];
}
