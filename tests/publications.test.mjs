import test from 'node:test';
import assert from 'node:assert/strict';
import {splitArchive,publicationText} from '../scripts/lib/publications.mjs';

const source=(url,title='页面',fetched_at='2026-01-01T00:00:00Z')=>({url,title,fetched_at});
const ev=(text,url='https://example.ustc.edu.cn/a',type='成果与奖励')=>({type,text,sources:[source(url)]});

test('现有 论文 (年份) 标题 · 期刊 转为独立论文并从 evidence 移除',()=>{
  const {evidence,publications}=splitArchive([ev('论文 (2025) Measuring the motion of distant galaxies · Journal A')]);
  assert.deepEqual(evidence,[]);
  assert.equal(publications.length,1);
  const p=publications[0];
  assert.match(p.id,/^p[0-9a-f]{16}$/);
  assert.equal(p.title,'Measuring the motion of distant galaxies');
  assert.equal(p.year,2025);
  assert.equal(p.venue,'Journal A');
  assert.deepEqual(p.sources,[source('https://example.ustc.edu.cn/a')]);
});

test('论文格式支持 DOI 尾段并从期刊中剥离',()=>{
  const [a,b]=splitArchive([
    ev('论文 (2024) Title with a sufficiently long subject · Journal X · DOI: 10.1000/ABC.1','https://e.org/1'),
    ev('论文 (2023) Another long Chinese paper title here · DOI: https://doi.org/10.5555/xyz','https://e.org/2'),
  ]).publications;
  assert.equal(a.doi,'10.1000/abc.1');
  assert.equal(a.venue,'Journal X');
  assert.equal(b.doi,'10.5555/xyz');
  assert.equal(b.venue,undefined);
});

test('解析标准文献格式与作者',()=>{
  const sample=[
    '[1] Zhang, Y. H., & Di Ventra, M. (2026). Computation embodied in population geometry. Nature Communications, 17, 7775. https://doi.org/10.1038/s41467-026-00001-x',
    '1. Hou, L., Jin, B.*, & Wu, Y. (2024). Estimation and variable selection for high-dimensional spatial dynamic panel data models. Journal of Econometrics, 238(2), 105605.',
    'Sipling, Zhang & Di Ventra (2025) — Memory-induced long-range order in dynamical systems · Phys. Rev. E 112, 014124',
    '张三, 李四 (2024). 基于长程关联的量子多体系统表示学习研究. 物理学报, 73(2): 123-130',
  ];
  const {evidence,publications}=splitArchive(sample.map((text,i)=>ev(text,`https://e.org/${i}`)));
  assert.deepEqual(evidence,[]);
  assert.equal(publications.length,4);
  assert.deepEqual(publications[0].authors,['Zhang, Y. H.','Di Ventra, M.']);
  assert.equal(publications[0].doi,'10.1038/s41467-026-00001-x');
  assert.equal(publications[0].venue,'Nature Communications, 17, 7775');
  assert.deepEqual(publications[1].authors,['Hou, L.','Jin, B.','Wu, Y.']);
  assert.equal(publications[1].venue,'Journal of Econometrics, 238(2), 105605');
  assert.equal(publications[2].year,2025);
  assert.deepEqual(publications[2].authors,['Sipling','Zhang','Di Ventra']);
  assert.equal(publications[2].venue,'Phys. Rev. E 112, 014124');
  assert.deepEqual(publications[3].authors,['张三','李四']);
  assert.equal(publications[3].title,'基于长程关联的量子多体系统表示学习研究');
  assert.equal(publications[3].venue,'物理学报, 73(2): 123-130');
  const ellipsis=splitArchive([ev('[2] Du, Y., Zhu, Y., ... & Wu, Y. D. (2026). Artificial intelligence for representing quantum systems. Nature Review Physics.','https://e.org/5')]).publications[0];
  assert.deepEqual(ellipsis.authors,['Du, Y.','Zhu, Y.','Wu, Y. D.']);
});

test('新闻、项目与描述性事实不误判为论文',()=>{
  const entries=[
    ev('2025年06月26日 报道 · 我校在身份认证领域研究成果荣获IEEE ICC最佳论文奖：张三同学为论文的第一作者。','https://e.org/news','成果与奖励'),
    ev('1.国家自然科学基金青年项目(No.72603336, 2027—2029),主持','https://e.org/proj','项目与应用'),
    ev('相关成果发表于 Nature Communications、Physical Review Letters等期刊。','https://e.org/list'),
    ev('APS Global Physics Summit talk: AI-assisted MemComputing: Scientific Research as Meta-Optimization.','https://e.org/talk','研究工作'),
  ];
  const result=splitArchive(entries);
  assert.deepEqual(result.publications,[]);
  assert.equal(result.evidence.length,entries.length);
  assert.ok(result.evidence.every(item=>!('publication_id' in item)));
  assert.deepEqual(result.evidence.map(item=>item.text),entries.map(item=>item.text));
});

test('DOI 优先合并不同题名与多来源，稳定 ID 与顺序无关',()=>{
  const first=ev('论文 (2025) A long paper title about something specific · Journal A · DOI: 10.1000/ABC','https://e.org/1');
  const second=ev('[1] Someone (2025). Different displayed title that is long enough. Journal B. doi:10.1000/abc','https://e.org/2');
  const {publications}=splitArchive([first,second]);
  assert.equal(publications.length,1);
  const p=publications[0];
  assert.equal(p.doi,'10.1000/abc');
  assert.equal(p.title,'A long paper title about something specific');
  assert.equal(p.venue,'Journal A');
  assert.deepEqual(p.sources.map(s=>s.url),['https://e.org/1','https://e.org/2']);
  assert.equal(splitArchive([second,first]).publications[0].id,p.id);
});

test('同年长题名合并，不同论文、不同年份或短题名不误合并',()=>{
  const {publications}=splitArchive([
    ev('论文 (2025) Measuring the motion of distant galaxies · Journal A','https://e.org/1'),
    ev('作者 (2025). Measuring the motion of distant galaxies. Journal A','https://e.org/2'),
    ev('论文 (2025) Measuring the motion of nearby galaxies · Journal A','https://e.org/3'),
    ev('论文 (2024) Measuring the motion of distant galaxies · Journal A','https://e.org/4'),
    ev('论文 (2025) A short note · Journal A','https://e.org/5'),
    ev('论文 (2025) A short note · Journal B','https://e.org/6'),
  ]);
  assert.equal(publications.length,5);
  const merged=publications.find(p=>p.year===2025&&p.title.includes('distant'));
  assert.equal(merged.sources.length,2);
  assert.deepEqual(publications.map(p=>p.year).sort(),[2024,2025,2025,2025,2025]);
});

test('保留独立贡献或应用事实，确认关联时附 publication_id',()=>{
  const entries=[
    ev('[4] Zhang, Y. H., Sipling, C., & Di Ventra, M. (2026). Scientific discovery as meta-optimization: a combinatorial optimization case study. arXiv:2606.26728','https://e.org/paper'),
    ev('New preprint: Scientific discovery as meta-optimization — a combinatorial optimization case study, with C. Sipling and M. Di Ventra. First brick in the autonomous-research program.','https://e.org/preprint','研究工作'),
    ev('Research result applied in a production scheduling system and deployed at two factories.','https://e.org/app','项目与应用'),
    ev('APS Global Physics Summit talk: Scientific discovery as meta-optimization: a combinatorial optimization case study.','https://e.org/talk','研究工作'),
  ];
  const {evidence,publications}=splitArchive(entries);
  assert.equal(publications.length,1);
  const id=publications[0].id;
  assert.equal(evidence.length,3);
  assert.equal(evidence[0].publication_id,id);
  assert.ok(!('publication_id' in evidence[1]));
  assert.ok(!('publication_id' in evidence[2]));
});

test('保留历史论文与旧 id，新证据补全缺失元数据并追加来源',()=>{
  const historical={id:'pabcdefabcdefabcd',title:'Historic paper with a very long title',year:2019,venue:'Old Journal',sources:[source('https://e.org/hist')]};
  const filled=splitArchive([
    ev('[1] Author (2025). Measuring the motion of distant galaxies. Journal A','https://e.org/new'),
  ],[
    {id:'pabcdefabcdefabcd',title:'Measuring the motion of distant galaxies',year:2025,sources:[source('https://e.org/old')]},
  ]).publications;
  assert.equal(filled.length,1);
  assert.equal(filled[0].id,'pabcdefabcdefabcd');
  assert.equal(filled[0].venue,'Journal A');
  assert.deepEqual(filled[0].authors,['Author']);
  assert.deepEqual(filled[0].sources.map(s=>s.url),['https://e.org/old','https://e.org/new']);

  const retained=splitArchive([], [historical]);
  assert.deepEqual(retained.publications,[historical]);
});

test('来源按规范页面去重并保留多个出处',()=>{
  const {publications}=splitArchive([
    ev('论文 (2025) Measuring the motion of distant galaxies · Journal A','https://e.org/page?utm_source=x'),
    ev('作者 (2025). Measuring the motion of distant galaxies. Journal A','https://e.org/page/'),
  ]);
  assert.equal(publications.length,1);
  assert.equal(publications[0].sources.length,1);
});

test('幂等且不修改输入，历史中存在的旧 publication_id 保留',()=>{
  const inputEvidence=[
    ev('论文 (2025) Measuring the motion of distant galaxies · Journal A','https://e.org/1'),
    ev('New preprint: Measuring the motion of distant galaxies.','https://e.org/news','研究工作'),
  ];
  const previous=[{id:'pabcdef0123456789',title:'Old unrelated paper title long enough',year:2010,sources:[source('https://e.org/old')]}];
  const snapshotEvidence=structuredClone(inputEvidence);
  const snapshotPrevious=structuredClone(previous);
  const first=splitArchive(inputEvidence,previous);
  assert.deepEqual(inputEvidence,snapshotEvidence);
  assert.deepEqual(previous,snapshotPrevious);
  const second=splitArchive(first.evidence,first.publications);
  assert.deepEqual(second,first);
  const measuring=first.publications.find(p=>p.title==='Measuring the motion of distant galaxies');
  assert.deepEqual(first.evidence,[]);
  assert.deepEqual(measuring.sources.map(s=>s.url),['https://e.org/1','https://e.org/news']);

  const linked=[{...ev('Some paper contribution fact without title','https://e.org/f','研究工作'),publication_id:first.publications[0].id}];
  const kept=splitArchive(linked,first.publications);
  assert.equal(kept.evidence[0].publication_id,first.publications[0].id);
});

test('多 DOI 文本不抽取为单篇论文，空输入安全',()=>{
  const multi=ev('论文 (2025) Two references for one line · Journal · DOI: 10.1000/a · DOI: 10.1000/b','https://e.org/m');
  assert.deepEqual(splitArchive(undefined,null),{evidence:[],publications:[]});
  const result=splitArchive([multi,null,ev('正常事实，保留。','https://e.org/x','研究工作')]);
  assert.equal(result.publications.length,0);
  assert.equal(result.evidence.length,2);
  assert.equal(result.evidence[0].text,multi.text);
  assert.ok(result.evidence.every(item=>!('publication_id' in item)));
});

test('publicationText 输出紧凑完整单行，不含链接和内部 ID',()=>{
  const p={
    id:'p0123456789abcdef',
    title:'Measuring the motion of distant galaxies',
    year:2025,
    venue:'Journal A',
    doi:'10.1000/xyz',
    authors:['Zhang, Y. H.','Di Ventra, M.'],
    role:'第一作者',
    sources:[source('https://e.org/1')],
  };
  const text=publicationText(p);
  assert.equal(text,'Zhang, Y. H.; Di Ventra, M. (2025). Measuring the motion of distant galaxies(第一作者) · Journal A · DOI: 10.1000/xyz');
  assert.ok(!text.includes('\n'));
  assert.ok(!text.includes('https://'));
  assert.ok(!text.includes(p.id));
  assert.equal(publicationText({title:'Only title'}),'Only title');
  assert.equal(publicationText({title:'Title',venue:'https://example.org/x',authors:['A']}),'A. Title');
  assert.equal(publicationText(null),'');
});
