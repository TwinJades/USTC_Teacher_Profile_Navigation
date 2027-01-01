import {mkdir,readFile,writeFile,copyFile,rename,cp,mkdtemp,rmdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {records,pool,read,save} from './lib/store.mjs';
import {project,validateSummary} from './lib/views.mjs';
import {absolute} from './lib/web.mjs';
import {stale} from './ai/version.mjs';
import {revisions,exportHistory,withdrawnReview} from './lib/history.mjs';
import {integrate} from './lib/library.mjs';
import {pageKey} from '../site/assets/catalog.mjs';
import {searchUrl} from './collectors/icourse.mjs';
import {storedCard,decisionData} from './lib/card.mjs';
import {archiveSources} from './lib/archive.mjs';

const teachers=await records();
const pending=[];
const history=revisions();
if(!teachers.length) throw Error('无档案，请先 npm run update');
await mkdir('.task-work',{recursive:true});
const work=await mkdtemp('.task-work/build-');
const dir=`${work}/site`;
for(const path of ['assets','data/teachers','data/decisions','data/agent/teachers','teacher'])await mkdir(`${dir}/${path}`,{recursive:true});
const output=(path,data)=>writeFile(`${dir}/${path}`,typeof data==='string'?data:JSON.stringify(data));
const repo=process.env.GITHUB_REPOSITORY;
async function template(page,base){
  const html=await readFile(`site/${page}.html`,'utf8');
  return html.replace('<head>',`<head>\n    <base href="${base}" />`).replace('name="repo" content=""',`name="repo" content="${/^[\w.-]+\/[\w.-]+$/.test(repo)?'https://github.com/'+repo:''}"`);
}
await build({entryPoints:['site/assets/app.mjs','site/assets/teacher.mjs'],bundle:true,format:'esm',outExtension:{'.js':'.mjs'},outdir:`${dir}/assets`,minify:true});
await copyFile('site/assets/style.css',`${dir}/assets/style.css`);
await output('index.html',await template('index','./'));
await output('.nojekyll','');
const detail=await template('teacher','../../');
const coverage=new Map((await read('data/units.json',[])).map(unit=>[unit,{records:0,profiles:0,summaries:0}]));
const rows=await pool(teachers,20,async t=>{
  const v=project(t);
  const {id,name,names,units,titles,roles,disciplines,age_group,links}=v;
  const summary=await read(`data/summaries/${id}.json`);
  const withdrawn=summary&&withdrawnReview(t,summary);
  if(summary&&!withdrawn){validateSummary(summary);v.summary={...summary,stale:stale(t,summary)};}
  if(v.summary)v.editions=await exportHistory(dir,t,v.summary,history.get(id));
  const receipt=await read(`data/card-scores/${id}.json`);
  if(receipt?.id===id){
    const stored=storedCard(t,summary,receipt);
    if(!stored||stored.pending)pending.push(id);
    if(stored){
      v.cardScore=stored.card;
      if(stored.pending)v.cardScore.pending=true;
      await output(`data/decisions/${id}.json`,{...decisionData(receipt),period:stored.period});
    }
  }
  v.linkChecks=t.linkChecks;
  integrate(v);
  delete v.linkChecks;
  if(v.summary)delete v.summary.library;
  if(!links.some(l=>l.kind==='icourse'))links.push({kind:'icourse',url:searchUrl(name),title:'评课社区 · 按姓名搜索（注意同名）'});
  const external=t.sources.flatMap(s=>s.external_summaries??[]);
  v.external_summaries=external.map(({url,title,text,permission_url,generated_at,fetched_at})=>{
    if(!absolute(url)||!title||!fetched_at||(text&&!absolute(permission_url)))throw Error(`外部总结缺少许可或来源 ${id}`);
    return {url,title,text,permission_url,generated_at,fetched_at};
  });
  const primary=links.filter(l=>['faculty','college','personal','lab','academic'].includes(l.kind)).sort((a,b)=>['personal','faculty','lab','college','academic'].indexOf(a.kind)-['personal','faculty','lab','college','academic'].indexOf(b.kind));
  for(const unit of units){
    if(!coverage.has(unit))coverage.set(unit,{records:0,profiles:0,summaries:0});
    const entry=coverage.get(unit); entry.records++;if(primary.some(l=>['faculty','personal'].includes(l.kind)))entry.profiles++;if(v.summary)entry.summaries++;
  }
  await mkdir(`${dir}/teacher/${id}`);
  const agentLinks=new Map();
  const evidenceLinks=archiveSources(v).map(s=>({...s,kind:'other'}));
  for(const l of [...links,...v.courses.map(c=>({kind:'teaching',title:c.name,url:c.url})),...v.library??[],...evidenceLinks]){
    const key=pageKey(l.url);
    if(!agentLinks.has(key)&&l.status!=='error')agentLinks.set(key,{kind:l.kind,title:l.title,url:l.url});
  }
  await Promise.all([output(`teacher/${id}/index.html`,detail.replace('<title>教师档案',`<title>${name.replaceAll('&','&amp;').replaceAll('<','&lt;')} · 教师档案`)),output(`data/teachers/${id}.json`,v),output(`data/agent/teachers/${id}.json`,{id,name,units,links:[...agentLinks.values()]})]);
  const has_icourse=v.courses.some(c=>new URL(c.url).hostname==='icourse.club');
  const has_official_courses=v.courses.some(c=>new URL(c.url).hostname==='faculty.ustc.edu.cn');
  return {id,name,names,units,titles,roles,disciplines,age_group,birth_year:v.birth_year,undergraduate:v.undergraduate?'欢迎本科生进组':undefined,directions:v.directions.filter(d=>d.length<36).slice(0,3),links:primary.slice(0,5),has_recruitment:!!v.recruitment.length,has_courses:!!v.courses.length,has_icourse,has_official_courses,has_summary:!!v.summary};
});
const collator=new Intl.Collator('zh-CN');rows.sort((a,b)=>collator.compare(a.name,b.name));
await output('data/index.json',rows);
await output('data/agent/index.json',rows.map(({id,name,names,units})=>({id,name,names,units})));
const courses={any:rows.filter(r=>r.has_courses).length,icourse:rows.filter(r=>r.has_icourse).length,official:rows.filter(r=>r.has_official_courses).length,both:rows.filter(r=>r.has_icourse&&r.has_official_courses).length};
await output('data/coverage.json',{generated_at:new Date().toISOString(),records:rows.length,courses,units:Object.fromEntries(coverage)});
await cp(`${dir}/data/agent`,`${work}/agent`,{recursive:true});
const swaps=[[dir,'dist',`${work}/previous-site`],[`${work}/agent`,'data/agent',`${work}/previous-agent`]];
const undo=[];
try {
  for(const [next,target,backup] of swaps){
    try {
      await rename(target,backup);
      undo.push([backup,target]);
    } catch(error){if(error.code!=='ENOENT')throw error;}
    await rename(next,target);
    undo.push([target,next]);
  }
} catch(error){
  for(const [from,to] of undo.reverse())await rename(from,to);
  throw error;
}

// Never sweep shared workspaces or permanently delete older output.
await save('.task-work/card-audit/pending.json',pending.sort());
const backup=resolve(work);
if(undo.length===swaps.length){
  await rmdir(work);
}else if(process.platform==='win32'){
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
    `$ErrorActionPreference='Stop'; Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($env:BUILD_BACKUP,'OnlyErrorDialogs','SendToRecycleBin','ThrowException')`],
    {env:{...process.env,BUILD_BACKUP:backup}});
}else if(process.platform==='darwin'){
  execFileSync('osascript',['-e','on run argv','-e','tell application "Finder" to delete (POSIX file (item 1 of argv) as alias)','-e','end run',backup]);
}else{
  execFileSync('gio',['trash',backup]);
}
console.log(`构建 ${rows.length} 份档案，${rows.filter(r=>r.has_courses).length} 份含授课，${rows.filter(r=>r.has_summary).length} 份含总结。覆盖报告 dist/data/coverage.json`);
