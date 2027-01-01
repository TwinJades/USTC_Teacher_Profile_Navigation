import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from 'cheerio';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { collect, readTeacherPage } from '../scripts/collectors/icourse.mjs';
import { mentors } from '../scripts/collectors/mentors.mjs';

const SITE = 'https://icourse.club';
const searchUrl = name => `${SITE}/search/?q=${encodeURIComponent(name)}`;
const teacherUrl = id => `${SITE}/teacher/${id}/`;
const courseUrl = id => `${SITE}/course/${id}/`;
const attr = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function teacherHtml({ name, homepage = '', count, courses, review = '', pagination = '' }) {
  const courseCount = count ?? courses.length;
  const items = courses.map(course => {
    const meta = `${course.terms || ''}${course.code ? ` &nbsp;课程号：${course.code}` : ''}`;
    const reviewHtml = course.reviewCount === undefined ? '' : course.reviewCount > 0
      ? `<div class="ud-pd-sm blue"><span class="text-muted px12">(${course.reviewCount} 人评价)</span></div>`
      : `<div class="ud-pd-sm blue"><span class="text-muted px12">暂无评价</span></div>`;
    return `<div class="ud-pd-md dashed">
      <span class="blue"><a class="px16" href="/course/${course.id}/">${course.name}</a></span>
      <span class="small grey align-bottom float-right">${meta}</span>
      ${reviewHtml}
    </div>`;
  }).join('\n');
  const homepageHtml = homepage
    ? `<p>教师主页：<a href="${attr(homepage)}" target="_blank"><bdi>${homepage}</bdi></a></p>`
    : '';
  return `<!doctype html><html><head><title>${name} - USTC评课社区</title>
    <meta name="description" content="${name}共有 ${courseCount} 门课程，0 个点评"></head><body>
    <div class="container"><div class="row float-element">
      <div class="col-md-8"><div class="bm-pd-lg">${items}</div></div>
      <div class="col-md-4 right-col">
        <div class="ud-pd-md dashed">
          <img class="avatar-lg circle" src="/static/image/teacher.jpg"/>
          <h3 class="blue"><bdi>${name}</bdi></h3><p></p>${homepageHtml}
        </div>
        <div class="ud-pd-md dashed"><ul class="list-unstyled dark-grey">
          <li class="ud-pd-sm">共 <span class="blue"><strong>${courseCount}</strong></span> 门课</li>
        </ul></div>
      </div>
    </div></div>
    ${pagination}
    ${review ? `<div class="review-content">${review}</div>` : ''}
    </body></html>`;
}

function searchHtml(name, total, courses, pagination = '') {
  const cards = courses.map(course => `<div class="ud-pd-md dashed"><div class="row"><div class="col-md-12 col-xs-12">
    <a class="px16" href="/course/${course.id}/">${course.title}</a>
  </div></div></div>`).join('\n');
  return `<!doctype html><html><head><title>搜索课程「${name}」 - USTC评课社区</title></head><body>
    <div class="ud-pd-sm"><span class="text-muted">共 ${total} 门课（当前第 1 页）</span></div>
    ${cards}
    ${pagination}
  </body></html>`;
}

function paginationHtml(hrefs) {
  return `<nav><ul class="pagination">${hrefs.map(href => `<li><a href="${attr(href)}">${href}</a></li>`).join('')}</ul></nav>`;
}

function courseHtml(teachers, review = '', options = {}) {
  const { header = '', description = '' } = typeof options === 'string' ? { header: options } : options;
  const cards = teachers.map(teacher => `<div class="col-md-4">
    <h3 class="blue"><a href="/teacher/${teacher.id}/"><bdi>${teacher.name}</bdi></a></h3>
  </div>`).join('\n');
  const headerHtml = header ? `<div class="col-md-8 inline-h3">${header}</div>` : '';
  const metaHtml = description ? `<meta name="description" content="${attr(description)}">` : '';
  return `<!doctype html><html><head><title>课程</title>${metaHtml}</head><body>
    <div class="container">${headerHtml}<div class="col-md-4 rl-pd-lg">${cards}</div>
    ${review ? `<div class="review-content">${review}</div>` : ''}</div>
  </body></html>`;
}

function courseHeader(terms, code = '') {
  return `<span class="small grey align-bottom left-pd-sm desktop">${terms}${code ? ` &nbsp;课程号：${code}` : ''}</span>`;
}

function filler(start, count) {
  return Array.from({ length: count }, (_, index) => ({
    id: String(start + index),
    name: `示例课程${index + 1}`,
    terms: '2020秋',
    code: 'TEST0001',
  }));
}

function mockPage(routes) {
  const calls = [];
  const page = async url => {
    calls.push(url);
    if (!(url in routes)) throw new Error(`Unexpected URL requested: ${url}`);
    return load(routes[url]);
  };
  return { page, calls };
}

test('主页优先：从省略的合授名单找到教师，已覆盖课程不再逐一打开',async()=>{
  await withCandidateFile(async candidateFile=>{
    const name='李明',homepage='https://faculty.ustc.edu.cn/lm/zh_CN/index.htm';
    const {page,calls}=mockPage({
      [searchUrl(name)]:searchHtml(name,2,[{id:1,title:'研讨（张甲, 王乙...）'},{id:2,title:'代数（王甲, 周乙...）'}]),
      [courseUrl(1)]:courseHtml([{name,id:100}]),
      [teacherUrl(100)]:teacherHtml({name,homepage,courses:[{id:1,name:'研讨'},{id:2,name:'代数',terms:'2026秋...'}]}),
    });
    const rows=await collect([{name,homepage}],{page,candidateFile,indexOnly:true});
    assert.deepEqual(calls,[searchUrl(name),courseUrl(1),teacherUrl(100)]);
    assert.deepEqual(rows[0].source.courses.map(c=>c.url),[courseUrl(1),courseUrl(2)]);
  });
});
test('co-teachers sharing a course retain separate discovery URLs without a personal homepage',async()=>{
  await withCandidateFile(async candidateFile=>{
    const team=[{id:101,name:'李明'},{id:102,name:'杨林'}];
    const routes={[courseUrl(1)]:courseHtml(team)};
    for(const {id,name} of team){
      routes[searchUrl(name)]=searchHtml(name,1,[{id:1,title:'合授课（李明、杨林）'}]);
      routes[teacherUrl(id)]=teacherHtml({name,courses:[{id:1,name:'合授课'}]});
    }
    const found={};
    const rows=await collect(team,{candidateFile,page:mockPage(routes).page,onDiscovery(t,urls){found[t.name]=urls;}});
    assert.deepEqual(found,{'李明':[teacherUrl(101)],'杨林':[teacherUrl(102)]});
    assert.deepEqual(rows,[]);
  });
});
test('mentor directory follows pagination and rejects ambiguous affiliations',async()=>{
  const roster=['甲院','乙院','乙院'].map((unit,i)=>({name:'李明',id:`t${i}`,sources:[{kind:'college',facts:{units:[unit]}}]}));
  const rows=await mentors(roster,async url=>{
    const second=url.endsWith('?page=2');
    return load(`<a href="/universities/257?page=2">2</a><div class="flex-column"><a class="h4" href="/pis/${second?2:1}">Ming Li (李明)</a><ul><li>${second?'甲院':'乙院'}</li></ul></div>`);
  });
  assert.deepEqual(rows.map(r=>r.anchors),[['t0','https://pi-review.com/pis/2']]);
});
async function withCandidateFile(fn) {
  const parent = join(process.cwd(), '.task-work');
  await mkdir(parent, { recursive: true });
  const dir = await mkdtemp(join(parent, 'test-icourse-'));
  const file = join(dir, 'candidates.json');
  try {
    return await fn(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function readCandidates(file) {
  return JSON.parse(await readFile(file, 'utf8')).candidates;
}

test('only independently linked teachers are included, even for previously known names', async () => {
  await withCandidateFile(async candidateFile => {
    const dingCourses = [
      { id: 14613, name: '计算物理A', terms: '2019秋', code: '02201202' },
      { id: 6304, name: '计算物理', terms: '2003秋', code: '00200601' },
      ...filler(431000, 15),
    ];
    const wangCourses = [
      { id: 19509, name: '数学分析(B1)', terms: '2024秋 2023秋 2022秋 2021秋 2020秋', code: 'MATH100604' },
      { id: 20153, name: '数学分析(B2)', terms: '2025春 2024春 2023春 2022春 2021春', code: 'MATH100705' },
      ...filler(432000, 14),
    ];
    const hanCourses = [
      { id: 21884, name: '量子力学A', terms: '2022秋', code: '02214802' },
      { id: 4159, name: '热学', terms: '2020春 2015春 2008春 2006春', code: '02209401' },
      ...filler(433000, 22),
    ];
    const routes = {
      [searchUrl('丁泽军')]: searchHtml('丁泽军', 17, [{ id: 6304, title: '计算物理（丁泽军）' }]),
      [courseUrl(6304)]: courseHtml([{ id: 43, name: '丁泽军' }]),
      [teacherUrl(43)]: teacherHtml({
        name: '丁泽军', homepage: 'http://micro.ustc.edu.cn/index.php?cat=member&abbname=DingZJ&class=staff',
        count: 17, courses: dingCourses,
      }),
      [searchUrl('汪琥庭')]: searchHtml('汪琥庭', 16, [{ id: 19509, title: '数学分析(B1)（汪琥庭）' }]),
      [courseUrl(19509)]: courseHtml([{ id: 249, name: '汪琥庭' }]),
      [teacherUrl(249)]: teacherHtml({ name: '汪琥庭', count: 16, courses: wangCourses }),
      [searchUrl('韩良')]: searchHtml('韩良', 24, [{ id: 21884, title: '量子力学A（韩良）' }]),
      [courseUrl(21884)]: courseHtml([{ id: 99, name: '韩良' }]),
      [teacherUrl(99)]: teacherHtml({
        name: '韩良', homepage: 'http://hep.ustc.edu.cn/~hanl/',
        count: 24, courses: hanCourses,
      }),
    };
    const { page, calls } = mockPage(routes);
    const teachers = [
      {
        id: 't0000000000000001',
        name: '丁泽军',
        sources: [{
          url: 'https://faculty.ustc.edu.cn/dingzejun/zh_CN/index.htm',
          kind: 'faculty',
          links: [{ kind: 'homepage', title: '教师主页', url: 'http://micro.ustc.edu.cn/index.php?cat=member&abbname=DingZJ&class=staff' }],
        }],
      },
      {
        id: 't0000000000000002',
        name: '汪琥庭',
        sources: [{ url: 'https://math.ustc.edu.cn/2024/0828/c12345a/page.htm', kind: 'college' }],
      },
      {
        id: 't0000000000000003',
        name: '韩良',
        sources: [{ url: 'http://faculty.ustc.edu.cn/hanliang/zh_CN/index.htm', kind: 'faculty' }],
      },
    ];

    const rows = await collect(teachers, { page, candidateFile });

    assert.deepEqual(rows.map(row => row.name), ['丁泽军']);
    assert.deepEqual(rows.map(row => row.anchors), [
      [teacherUrl(43), 't0000000000000001'],
    ]);
    for (const row of rows) {
      const source = row.source;
      assert.match(source.id, /^s[0-9a-f]{16}$/);
      assert.equal(source.url, row.anchors[0]);
      assert.equal(source.kind, 'icourse');
      assert.equal(source.title, `${row.name} - USTC评课社区`);
      assert.equal(new Date(source.fetched_at).toISOString(), source.fetched_at);
      assert.match(source.content_hash, /^[0-9a-f]{64}$/);
      assert.deepEqual(source.facts, { names: [row.name] });
      assert.equal(source.courses.length, source.url === teacherUrl(43) ? 17 : source.url === teacherUrl(249) ? 16 : 24);
      assert.ok(source.courses.every(course => course.url.startsWith(`${SITE}/course/`)));
    }

    const ding = rows[0].source;
    assert.deepEqual(ding.links, [{
      kind: 'homepage',
      title: '教师主页',
      url: 'http://micro.ustc.edu.cn/index.php?cat=member&abbname=DingZJ&class=staff',
    }]);
    const dingPhysics = ding.courses.find(course => course.url === courseUrl(14613));
    assert.deepEqual(dingPhysics, {
      name: '计算物理A', code: '02201202', url: courseUrl(14613), terms: ['2019秋'],
    });
    const dingOld = ding.courses.find(course => course.url === courseUrl(6304));
    assert.deepEqual(dingOld, {
      name: '计算物理', code: '00200601', url: courseUrl(6304), terms: ['2003秋'],
    });

    const candidates = await readCandidates(candidateFile);
    const byId = new Map(candidates.map(entry => [entry.icourse_id, entry]));
    assert.equal(byId.get('43').status, 'confirmed');
    assert.equal(byId.get('43').evidence.homepage_matches.length, 1);
    assert.equal(byId.get('43').evidence.search_course_count, 17);
    assert.equal(byId.get('249').status, 'unconfirmed');
    assert.equal(byId.get('99').status, 'unconfirmed');
    assert.deepEqual(byId.get('99').evidence.homepage_urls, ['http://hep.ustc.edu.cn/~hanl/']);
    assert.equal(byId.get('99').evidence.homepage_matches.length, 0);
    assert.equal(byId.get('99').evidence.unique_name_and_course_count, true);
    assert.equal(byId.get('99').display_name, '韩良');
    assert.equal(byId.get('99').url, teacherUrl(99));

    assert.ok(calls.every(url => !/search-reviews|latest_reviews|\/review/i.test(url)));
  });
});

test('collect separates same-name teachers and never mixes their courses or rows', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('王伟')]: searchHtml('王伟', 3, [
        { id: 7101, title: '课程一（王伟）' },
        { id: 7102, title: '课程二（王伟）' },
      ]),
      [courseUrl(7101)]: courseHtml([{ id: 501, name: '王伟' }]),
      [courseUrl(7102)]: courseHtml([{ id: 502, name: '王伟' }]),
      [teacherUrl(501)]: teacherHtml({
        name: '王伟',
        homepage: 'https://people.example.edu/wangwei-a/',
        count: 2,
        courses: [
          { id: 7101, name: '课程一', terms: '2024秋', code: 'A100' },
          { id: 7103, name: '课程三', terms: '2023秋', code: 'A100' },
        ],
      }),
      [teacherUrl(502)]: teacherHtml({
        name: '王伟',
        homepage: 'https://people.example.edu/wangwei-b/',
        count: 1,
        courses: [{ id: 7102, name: '课程二', terms: '2024春', code: 'B200' }],
      }),
    };
    const { page } = mockPage(routes);

    const matched = await collect([{
      name: '王伟',
      sources: [{ url: 'https://people.example.edu/wangwei-b/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(matched.length, 1);
    assert.deepEqual(matched[0].anchors, [teacherUrl(502)]);
    assert.deepEqual(matched[0].source.courses.map(course => course.url), [courseUrl(7102)]);
    assert.deepEqual(matched[0].source.courses.map(course => course.name), ['课程二']);
    assert.deepEqual(matched[0].source.links.map(link => link.url), ['https://people.example.edu/wangwei-b/']);

    const matchedCandidates = await readCandidates(candidateFile);
    assert.equal(matchedCandidates.find(entry => entry.icourse_id === '502').status, 'confirmed');
    assert.equal(matchedCandidates.find(entry => entry.icourse_id === '501').status, 'ambiguous');
    assert.deepEqual(
      matchedCandidates.find(entry => entry.icourse_id === '501').evidence.observed_teacher_ids,
      ['501', '502'],
    );

    const unmatched = await collect([{ name: '王伟' }], { page, candidateFile });
    assert.deepEqual(unmatched, []);
  });

  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('王伟')]: searchHtml('王伟', 3, [
        { id: 7101, title: '课程一（王伟）' },
        { id: 7102, title: '课程二（王伟）' },
      ]),
      [courseUrl(7101)]: courseHtml([{ id: 501, name: '王伟' }]),
      [courseUrl(7102)]: courseHtml([{ id: 502, name: '王伟' }]),
      [teacherUrl(501)]: teacherHtml({
        name: '王伟', homepage: 'https://people.example.edu/wangwei-a/', count: 2,
        courses: [{ id: 7101, name: '课程一', terms: '2024秋', code: 'A100' }, { id: 7103, name: '课程三', terms: '2023秋', code: 'A100' }],
      }),
      [teacherUrl(502)]: teacherHtml({
        name: '王伟', homepage: 'https://people.example.edu/wangwei-b/', count: 1,
        courses: [{ id: 7102, name: '课程二', terms: '2024春', code: 'B200' }],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{ name: '王伟' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.deepEqual(candidates.map(entry => entry.icourse_id).sort(), ['501', '502']);
    assert.ok(candidates.every(entry => entry.status === 'ambiguous'));
  });
});

test('collect stores unconfirmed candidates in .task-work instead of returning uncertain rows', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('李明')]: searchHtml('李明', 3, [{ id: 7201, title: '课程一（李明）' }]),
      [courseUrl(7201)]: courseHtml([{ id: 601, name: '李明' }]),
      [teacherUrl(601)]: teacherHtml({
        name: '李明',
        homepage: 'https://people.example.edu/other/',
        count: 2,
        courses: [
          { id: 7201, name: '课程一', terms: '2024秋', code: 'C100' },
          { id: 7202, name: '课程二', terms: '2023秋', code: 'C100' },
        ],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '李明',
      sources: [{ url: 'https://example.edu/liming/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].icourse_id, '601');
    assert.equal(candidates[0].status, 'unconfirmed');
    assert.equal(candidates[0].reason, 'insufficient_identity_evidence');
    assert.equal(candidates[0].evidence.unique_name_and_course_count, false);
    assert.equal(candidates[0].evidence.search_course_count, 3);
    assert.equal(candidates[0].evidence.teacher_course_count, 2);
  });
});

test('collect keeps courses with missing codes separate and collects no reviews or summaries', async () => {
  await withCandidateFile(async candidateFile => {
    const reviewSentinel = 'PRIVATE_REVIEW_SENTINEL_DO_NOT_COLLECT';
    const routes = {
      [searchUrl('张三')]: searchHtml('张三', 2, [
        { id: 8011, title: '重复课（张三）' },
        { id: 8012, title: '重复课（张三）' },
      ]),
      [courseUrl(8011)]: courseHtml([{ id: 801, name: '张三' }], reviewSentinel),
      [courseUrl(8012)]: courseHtml([{ id: 801, name: '张三' }]),
      [teacherUrl(801)]: teacherHtml({
        name: '张三',
        homepage: 'https://people.example.edu/zhangsan/',
        count: 2,
        courses: [
          { id: 8011, name: '重复课', terms: '2020秋 2019秋...', code: '' },
          { id: 8012, name: '重复课', terms: '2018春', code: 'ABC123' },
        ],
        review: reviewSentinel,
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      id: 't0000000000000004',
      name: '张三',
      sources: [{ url: 'https://people.example.edu/zhangsan/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].anchors, [teacherUrl(801), 't0000000000000004']);
    const { source } = rows[0];
    assert.equal(source.courses.length, 2);
    assert.deepEqual(source.courses, [
      { name: '重复课', code: '', url: courseUrl(8011), terms: ['2020秋', '2019秋'] },
      { name: '重复课', code: 'ABC123', url: courseUrl(8012), terms: ['2018春'] },
    ]);
    assert.ok(!JSON.stringify(rows).includes(reviewSentinel));
    assert.deepEqual(calls, [searchUrl('张三'), courseUrl(8011), courseUrl(8012), teacherUrl(801)]);
    assert.ok(calls.every(url => !/search-reviews|latest_reviews|review\/\d+/i.test(url)));

    const candidates = await readCandidates(candidateFile);
    assert.ok(!JSON.stringify(candidates).includes(reviewSentinel));
  });
});

test('collect does not confirm an unverified teacher from name and course count alone', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('王五')]: searchHtml('王五', 2, [{ id: 7301, title: '课程一（王五）' }]),
      [courseUrl(7301)]: courseHtml([{ id: 602, name: '王五' }]),
      [teacherUrl(602)]: teacherHtml({
        name: '王五',
        homepage: 'https://people.example.edu/wangwu-course-page/',
        count: 2,
        courses: [
          { id: 7301, name: '课程一', terms: '2024秋', code: 'D100' },
          { id: 7302, name: '课程二', terms: '2023秋', code: 'D100' },
        ],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{ name: '王五' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].status, 'unconfirmed');
    assert.equal(candidates[0].evidence.unique_name_and_course_count, true);
    assert.deepEqual(candidates[0].evidence.homepage_matches, []);
  });
});

test('collect reuses an existing icourse anchor incrementally without searching again', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = {
      [teacherUrl(801)]: teacherHtml({
        name: '张三',
        homepage: 'https://people.example.edu/zhangsan/',
        count: 1,
        courses: [{ id: 8011, name: '重复课', terms: '2020秋', code: '' }],
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '张三',
      sources: [{ url: teacherUrl(801), kind: 'icourse' },{url:'https://people.example.edu/zhangsan/',kind:'personal'}],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].anchors, [teacherUrl(801)]);
    assert.deepEqual(calls, [teacherUrl(801)]);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates[0].status, 'confirmed');
    assert.equal(candidates[0].evidence.existing_icourse_anchor, true);
  });
});

test('collect reuses an existing icourse anchor without searching even when no homepage is listed', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = {
      [teacherUrl(820)]: teacherHtml({
        name: '周知',
        count: 1,
        courses: [{ id: 8021, name: '课程一', terms: '2024秋', code: 'E1' }],
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '周知',
      sources: [{ url: teacherUrl(820), kind: 'icourse' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].anchors, [teacherUrl(820)]);
    assert.deepEqual(calls, [teacherUrl(820)]);
  });
});

test('collect follows search pagination without repeating or looping pages', async () => {
  await withCandidateFile(async candidateFile => {
    const p1 = searchUrl('周明');
    const p2 = `${SITE}/search/?q=${encodeURIComponent('周明')}&page=2&term=`;
    const routes = {
      [p1]: searchHtml('周明', 2, [{ id: 9001, title: '课程一（周明）' }], paginationHtml([p2])),
      [p2]: searchHtml('周明', 2, [
        { id: 9001, title: '课程一（周明）' },
        { id: 9002, title: '课程二（周明）' },
      ], paginationHtml([p1, p2])),
      [courseUrl(9001)]: courseHtml([{ id: 701, name: '周明' }]),
      [courseUrl(9002)]: courseHtml([{ id: 701, name: '周明' }]),
      [teacherUrl(701)]: teacherHtml({
        name: '周明',
        homepage: 'https://people.example.edu/zhouming/',
        count: 2,
        courses: [
          { id: 9001, name: '课程一', terms: '2024秋', code: 'Z1', reviewCount: 3 },
          { id: 9002, name: '课程二', terms: '2023秋', code: 'Z2' },
        ],
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '周明',
      sources: [{ url: 'https://people.example.edu/zhouming/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].source.courses.map(course => course.url), [courseUrl(9001), courseUrl(9002)]);
    assert.deepEqual(rows[0].source.courses, [
      { name: '课程一', code: 'Z1', url: courseUrl(9001), terms: ['2024秋'], review_count: 3 },
      { name: '课程二', code: 'Z2', url: courseUrl(9002), terms: ['2023秋'] },
    ]);
    assert.equal(calls.filter(url => url === p1).length, 1);
    assert.equal(calls.filter(url => url === p2).length, 1);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates.find(entry => entry.icourse_id === '701').evidence.search_course_count, 2);
  });
});

test('collect follows teacher page pagination and merges courses without loops', async () => {
  await withCandidateFile(async candidateFile => {
    const p2 = `${teacherUrl(702)}?page=2`;
    const routes = {
      [searchUrl('陈晨')]: searchHtml('陈晨', 1, [{ id: 9101, title: '课程一（陈晨）' }]),
      [courseUrl(9101)]: courseHtml([{ id: 702, name: '陈晨' }]),
      [teacherUrl(702)]: teacherHtml({
        name: '陈晨',
        homepage: 'https://people.example.edu/chenchen/',
        count: 2,
        courses: [{ id: 9101, name: '课程一', terms: '2024秋', code: 'C1' }],
        pagination: paginationHtml([p2]),
      }),
      [p2]: teacherHtml({
        name: '陈晨',
        homepage: 'https://people.example.edu/chenchen/',
        count: 2,
        courses: [{ id: 9102, name: '课程二', terms: '2023秋', code: 'C2' }],
        pagination: paginationHtml([teacherUrl(702), p2]),
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '陈晨',
      sources: [{ url: 'https://people.example.edu/chenchen/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].anchors, [teacherUrl(702)]);
    assert.deepEqual(rows[0].source.courses.map(course => course.url), [courseUrl(9101), courseUrl(9102)]);
    assert.equal(calls.filter(url => url === teacherUrl(702)).length, 1);
    assert.equal(calls.filter(url => url === p2).length, 1);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates[0].evidence.teacher_course_count, 2);
    assert.equal(candidates[0].evidence.parsed_course_count, 2);
  });
});

test('collect probes every search course instead of stopping after three', async () => {
  await withCandidateFile(async candidateFile => {
    const searchCourses = Array.from({ length: 6 }, (_, index) => ({
      id: 9201 + index,
      title: `课程${index + 1}（林远）`,
    }));
    const routes = {
      [searchUrl('林远')]: searchHtml('林远', 6, searchCourses),
    };
    searchCourses.forEach((course, index) => {
      routes[courseUrl(course.id)] = courseHtml([
        index === 5 ? { id: 703, name: '林远' } : { id: 800 + index, name: `其他${index}` },
      ]);
    });
    routes[teacherUrl(703)] = teacherHtml({
      name: '林远',
      homepage: 'https://people.example.edu/linyuan/',
      count: 1,
      courses: [{ id: 9206, name: '课程6', terms: '2024秋', code: 'L6' }],
    });
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '林远',
      sources: [{ url: 'https://people.example.edu/linyuan/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].anchors, [teacherUrl(703)]);
    assert.deepEqual(rows[0].source.courses.map(course => course.url), [courseUrl(9206)]);
    for (const course of searchCourses) {
      assert.equal(calls.filter(url => url === courseUrl(course.id)).length, 1);
    }
  });
});

test('co-teachers confirm from separate homepages and share one course page fetch', async () => {
  await withCandidateFile(async candidateFile => {
    const team = [
      { id: 711, name: '许静', homepage: 'https://people.example.edu/xujing/' },
      { id: 712, name: '方磊', homepage: 'https://people.example.edu/fanglei/' },
    ];
    const routes = {
      [searchUrl('许静')]: searchHtml('许静', 1, [{ id: 9301, title: '合授课（许静、方磊）' }]),
      [searchUrl('方磊')]: searchHtml('方磊', 1, [{ id: 9301, title: '合授课（许静、方磊）' }]),
      [courseUrl(9301)]: courseHtml([{ id: 711, name: '许静' }, { id: 712, name: '方磊' }]),
      [teacherUrl(711)]: teacherHtml({
        name: '许静',
        homepage: team[0].homepage,
        count: 1,
        courses: [{ id: 9301, name: '合授课', terms: '2024秋', code: 'H1' }],
      }),
      [teacherUrl(712)]: teacherHtml({
        name: '方磊',
        homepage: team[1].homepage,
        count: 1,
        courses: [{ id: 9301, name: '合授课', terms: '2024秋', code: 'H1' }],
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect(team.map(member => ({
      name: member.name,
      sources: [{ url: member.homepage, kind: 'personal' }],
    })), { page, candidateFile });
    assert.deepEqual(rows.map(row => row.name), ['许静', '方磊']);
    assert.deepEqual(rows.map(row => row.anchors), [[teacherUrl(711)], [teacherUrl(712)]]);
    assert.ok(rows.every(row => row.source.courses[0].url === courseUrl(9301)));
    assert.equal(calls.filter(url => url === courseUrl(9301)).length, 1);
  });
});

test('collect records search, course probe, pagination, and teacher page failures with reasons', async () => {
  await withCandidateFile(async candidateFile => {
    const { page } = mockPage({});
    const rows = await collect([{ name: '无结果' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.ok(candidates.some(entry => entry.status === 'error' && entry.url === searchUrl('无结果') && /search_failed/.test(entry.reason)));
  });

  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('吴空')]: searchHtml('吴空', 2, [
        { id: 9401, title: '课程一（吴空）' },
        { id: 9402, title: '课程二（吴空）' },
      ]),
      [courseUrl(9401)]: courseHtml([{ id: 704, name: '吴空' }]),
      [courseUrl(9402)]: courseHtml([{ id: 704, name: '吴空' }]),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{ name: '吴空' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    const failed = candidates.find(entry => entry.status === 'error' && entry.icourse_id === '704');
    assert.ok(failed);
    assert.match(failed.reason, /^teacher_page_failed: /);
    assert.match(failed.reason, /Unexpected URL requested/);
  });

  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('赵缺')]: searchHtml('赵缺', 2, [
        { id: 9501, title: '课程一（赵缺）' },
        { id: 9502, title: '课程二（赵缺）' },
      ]),
      [courseUrl(9502)]: courseHtml([{ id: 705, name: '赵缺' }]),
      [teacherUrl(705)]: teacherHtml({
        name: '赵缺',
        homepage: 'https://people.example.edu/zhaoque/',
        count: 1,
        courses: [{ id: 9502, name: '课程二', terms: '2024秋', code: 'Q2' }],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '赵缺',
      sources: [{ url: 'https://people.example.edu/zhaoque/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    const candidates = await readCandidates(candidateFile);
    const failed = candidates.find(entry => entry.status === 'error' && entry.url === courseUrl(9501));
    assert.ok(failed);
    assert.match(failed.reason, /^course_failed: /);
    const confirmed = candidates.find(entry => entry.icourse_id === '705');
    assert.equal(confirmed.status, 'confirmed');
    assert.ok(confirmed.evidence.course_errors.some(entry => entry.url === courseUrl(9501)));
  });

  await withCandidateFile(async candidateFile => {
    const p2 = `${SITE}/search/?q=${encodeURIComponent('钱页')}&page=2&term=`;
    const routes = {
      [searchUrl('钱页')]: searchHtml('钱页', 2, [{ id: 9601, title: '课程一（钱页）' }], paginationHtml([p2])),
      [courseUrl(9601)]: courseHtml([{ id: 706, name: '钱页' }]),
      [teacherUrl(706)]: teacherHtml({
        name: '钱页',
        homepage: 'https://people.example.edu/qianye/',
        count: 1,
        courses: [{ id: 9601, name: '课程一', terms: '2024秋', code: 'Y1' }],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '钱页',
      sources: [{ url: 'https://people.example.edu/qianye/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    const candidates = await readCandidates(candidateFile);
    const failed = candidates.find(entry => entry.status === 'error' && entry.url === p2);
    assert.ok(failed);
    assert.match(failed.reason, /^search_page_failed: /);
    const confirmed = candidates.find(entry => entry.icourse_id === '706');
    assert.ok(confirmed.evidence.search_page_errors.some(entry => entry.url === p2));
  });
});

test('collect records review counts only when present and complete terms from course pages', async () => {
  await withCandidateFile(async candidateFile => {
    const reviewSentinel = 'COURSE_REVIEW_BODY_SENTINEL_DO_NOT_COLLECT';
    const routes = {
      [searchUrl('孙研')]: searchHtml('孙研', 1, [{ id: 9701, title: '课程甲（孙研）' }]),
      [courseUrl(9701)]: courseHtml([{ id: 707, name: '孙研' }], reviewSentinel, {
        header: courseHeader('2024秋 2023秋 2022秋 2021春 2020秋', 'X1'),
        description: '7.0 分，5 人评价',
      }),
      [courseUrl(9703)]: courseHtml([{ id: 707, name: '孙研' }], '', {
        header: courseHeader('2021秋 2020秋 2019秋', ''),
        description: 'None 分，0 人评价',
      }),
      [teacherUrl(707)]: teacherHtml({
        name: '孙研',
        homepage: 'https://people.example.edu/sunyan/',
        count: 3,
        courses: [
          { id: 9701, name: '课程甲', terms: '2024秋 2023秋...', code: 'X1', reviewCount: 5 },
          { id: 9702, name: '课程乙', terms: '2026夏 2022春', code: 'X2', reviewCount: 0 },
          { id: 9703, name: '课程丙', terms: '2021秋 2020秋...', code: '', reviewCount: 0 },
        ],
        review: reviewSentinel,
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '孙研',
      sources: [{ url: 'https://people.example.edu/sunyan/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0].source.courses, [
      { name: '课程甲', code: 'X1', url: courseUrl(9701), terms: ['2024秋', '2023秋', '2022秋', '2021春', '2020秋'], review_count: 5 },
      { name: '课程乙', code: 'X2', url: courseUrl(9702), terms: ['2026夏', '2022春'], review_count: 0 },
      { name: '课程丙', code: '', url: courseUrl(9703), terms: ['2021秋', '2020秋', '2019秋'], review_count: 0 },
    ]);
    assert.ok(!JSON.stringify(rows).includes(reviewSentinel));
    const candidates = await readCandidates(candidateFile);
    assert.ok(!JSON.stringify(candidates).includes(reviewSentinel));
    assert.equal(calls.filter(url => url === courseUrl(9701)).length, 1);
    assert.ok(calls.every(url => !/search-reviews|latest_reviews|review\/\d+/i.test(url)));
  });
});

test('shared directory homepages never confirm a teacher', async () => {
  await withCandidateFile(async candidateFile => {
    const shared = 'https://people.example.edu/faculty/';
    const routes = {
      [searchUrl('周同')]: searchHtml('周同', 1, [{ id: 9801, title: '课程一（周同）' }]),
      [courseUrl(9801)]: courseHtml([{ id: 708, name: '周同' }]),
      [teacherUrl(708)]: teacherHtml({
        name: '周同',
        homepage: shared,
        count: 1,
        courses: [{ id: 9801, name: '课程一', terms: '2024秋', code: 'S1' }],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '周同',
      sources: [{ url: shared, kind: 'college' }],
    }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates[0].status, 'unconfirmed');
    assert.equal(candidates[0].reason, 'shared_homepage_not_exclusive');
    assert.deepEqual(candidates[0].evidence.homepage_matches, []);
    assert.ok(candidates[0].evidence.shared_homepage_matches.length > 0);
  });

  await withCandidateFile(async candidateFile => {
    const shared = 'https://people.example.edu/shared-group/';
    const routes = {
      [searchUrl('钱同')]: searchHtml('钱同', 2, [
        { id: 9811, title: '课程一（钱同）' },
        { id: 9812, title: '课程二（钱同）' },
      ]),
      [courseUrl(9811)]: courseHtml([{ id: 709, name: '钱同' }]),
      [courseUrl(9812)]: courseHtml([{ id: 710, name: '钱同' }]),
      [teacherUrl(709)]: teacherHtml({
        name: '钱同',
        homepage: shared,
        count: 1,
        courses: [{ id: 9811, name: '课程一', terms: '2024秋', code: 'S1' }],
      }),
      [teacherUrl(710)]: teacherHtml({
        name: '钱同',
        homepage: shared,
        count: 1,
        courses: [{ id: 9812, name: '课程二', terms: '2024春', code: 'S2' }],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '钱同',
      sources: [{ url: shared, kind: 'personal' }],
    }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.deepEqual(candidates.map(entry => entry.status), ['ambiguous', 'ambiguous']);
    assert.ok(candidates.every(entry => entry.evidence.homepage_matches.length === 0));
  });
});

test('collect records unmatched search and teacher lookup reasons', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = { [searchUrl('查无')]: searchHtml('查无', 0, []) };
    const { page } = mockPage(routes);
    const rows = await collect([{ name: '查无' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.equal(candidates[0].status, 'unmatched');
    assert.equal(candidates[0].reason, 'no_search_results');
  });

  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('李四')]: searchHtml('李四', 2, [{ id: 9901, title: '课程一（李四）' }]),
      [courseUrl(9901)]: courseHtml([{ id: 811, name: '其他人' }]),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{ name: '李四' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.ok(candidates.some(entry => entry.status === 'unmatched' && entry.reason === 'no_matching_teacher_page'));
  });

  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('李四')]: searchHtml('李四', 2, [{ id: 9901, title: '课程一（王五）' }]),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{ name: '李四' }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    assert.ok(candidates.some(entry => entry.status === 'unmatched' && entry.reason === 'no_search_course_matches_name'));
  });
});

test('failed teacher pagination or incomplete course lists never emit replacement rows', async () => {
  await withCandidateFile(async candidateFile => {
    const p2 = `${teacherUrl(721)}?page=2`;
    const routes = {
      [searchUrl('韩分')]: searchHtml('韩分', 1, [{ id: 9951, title: '课程一（韩分）' }]),
      [courseUrl(9951)]: courseHtml([{ id: 721, name: '韩分' }]),
      [teacherUrl(721)]: teacherHtml({
        name: '韩分',
        homepage: 'https://people.example.edu/hanfen/',
        count: 2,
        courses: [{ id: 9951, name: '课程一', terms: '2024秋', code: 'F1' }],
        pagination: paginationHtml([p2]),
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '韩分',
      sources: [{ url: 'https://people.example.edu/hanfen/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    const candidate = candidates.find(entry => entry.icourse_id === '721');
    assert.equal(candidate.status, 'error');
    assert.equal(candidate.reason, 'teacher_page_pagination_failed');
    assert.equal(candidate.evidence.teacher_pages_complete, false);
  });

  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('周缺')]: searchHtml('周缺', 1, [{ id: 9961, title: '课程一（周缺）' }]),
      [courseUrl(9961)]: courseHtml([{ id: 722, name: '周缺' }]),
      [teacherUrl(722)]: teacherHtml({
        name: '周缺',
        homepage: 'https://people.example.edu/zhouque/',
        count: 3,
        courses: [{ id: 9961, name: '课程一', terms: '2024秋', code: 'G1' }],
      }),
    };
    const { page } = mockPage(routes);
    const rows = await collect([{
      name: '周缺',
      sources: [{ url: 'https://people.example.edu/zhouque/', kind: 'personal' }],
    }], { page, candidateFile });
    assert.deepEqual(rows, []);
    const candidates = await readCandidates(candidateFile);
    const candidate = candidates.find(entry => entry.icourse_id === '722');
    assert.equal(candidate.status, 'error');
    assert.equal(candidate.reason, 'incomplete_course_list');
    assert.equal(candidate.evidence.course_list_complete, false);
  });
});

test('untrusted icourse URLs in non-teacher sources or anchors do not bypass search', async () => {
  await withCandidateFile(async candidateFile => {
    const routes = {
      [searchUrl('蒋核')]: searchHtml('蒋核', 1, [{ id: 9971, title: '课程一（蒋核）' }]),
      [courseUrl(9971)]: courseHtml([{ id: 723, name: '蒋核' }]),
      [teacherUrl(723)]: teacherHtml({
        name: '蒋核',
        count: 1,
        courses: [{ id: 9971, name: '课程一', terms: '2024秋', code: 'N1' }],
      }),
    };
    const { page, calls } = mockPage(routes);
    const rows = await collect([{
      name: '蒋核',
      sources: [{ url: teacherUrl(723), kind: 'other' }],
      anchors: [teacherUrl(723)],
    }], { page, candidateFile });
    assert.deepEqual(rows, []);
    assert.ok(calls.includes(searchUrl('蒋核')));
    assert.ok(calls.includes(teacherUrl(723)));
    const candidates = await readCandidates(candidateFile);
    const candidate = candidates.find(entry => entry.icourse_id === '723');
    assert.equal(candidate.status, 'unconfirmed');
    assert.equal(candidate.evidence.existing_icourse_anchor, false);
  });
});

test('readTeacherPage returns complete public course metadata without writing candidates', async () => {
  const reviewSentinel = 'READ_ONLY_REVIEW_BODY_SENTINEL';
  const routes = {
    [teacherUrl(720)]: teacherHtml({
      name: '何讲',
      homepage: 'https://people.example.edu/hejiang/',
      count: 2,
      courses: [
        { id: 9951, name: '课程一', terms: '2024秋 2023秋...', code: 'R1', reviewCount: 4 },
        { id: 9952, name: '课程二', terms: '2026夏', code: 'R2', reviewCount: 0 },
      ],
      review: reviewSentinel,
    }),
    [courseUrl(9951)]: courseHtml([{ id: 720, name: '何讲' }], reviewSentinel, {
      header: courseHeader('2024秋 2023秋 2022秋', 'R1'),
      description: '7.5 分，4 人评价',
    }),
  };
  const { page, calls } = mockPage(routes);
  const result = await readTeacherPage(teacherUrl(720), { page });
  assert.equal(result.id, '720');
  assert.equal(result.url, teacherUrl(720));
  assert.equal(result.name, '何讲');
  assert.equal(result.courseCount, 2);
  assert.deepEqual(result.courses, [
    { name: '课程一', code: 'R1', url: courseUrl(9951), terms: ['2024秋', '2023秋', '2022秋'], review_count: 4 },
    { name: '课程二', code: 'R2', url: courseUrl(9952), terms: ['2026夏'], review_count: 0 },
  ]);
  assert.ok(!JSON.stringify(result).includes(reviewSentinel));
  assert.ok(calls.every(url => !/search-reviews|latest_reviews|review\/\d+/i.test(url)));
});
