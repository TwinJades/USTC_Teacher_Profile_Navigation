import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from 'cheerio';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { collect } from '../scripts/collectors/icourse.mjs';
import { mentors } from '../scripts/collectors/mentors.mjs';

const SITE = 'https://icourse.club';
const searchUrl = name => `${SITE}/search/?q=${encodeURIComponent(name)}`;
const teacherUrl = id => `${SITE}/teacher/${id}/`;
const courseUrl = id => `${SITE}/course/${id}/`;
const attr = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function teacherHtml({ name, homepage = '', count, courses, review = '' }) {
  const courseCount = count ?? courses.length;
  const items = courses.map(course => {
    const meta = `${course.terms || ''}${course.code ? ` &nbsp;课程号：${course.code}` : ''}`;
    return `<div class="ud-pd-md dashed">
      <span class="blue"><a class="px16" href="/course/${course.id}/">${course.name}</a></span>
      <span class="small grey align-bottom float-right">${meta}</span>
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
    ${review ? `<div class="review-content">${review}</div>` : ''}
    </body></html>`;
}

function searchHtml(name, total, courses) {
  const cards = courses.map(course => `<div class="ud-pd-md dashed"><div class="row"><div class="col-md-12 col-xs-12">
    <a class="px16" href="/course/${course.id}/">${course.title}</a>
  </div></div></div>`).join('\n');
  return `<!doctype html><html><head><title>搜索课程「${name}」 - USTC评课社区</title></head><body>
    <div class="ud-pd-sm"><span class="text-muted">共 ${total} 门课（当前第 1 页）</span></div>
    ${cards}
  </body></html>`;
}

function courseHtml(teachers, review = '') {
  const cards = teachers.map(teacher => `<div class="col-md-4">
    <h3 class="blue"><a href="/teacher/${teacher.id}/"><bdi>${teacher.name}</bdi></a></h3>
  </div>`).join('\n');
  return `<!doctype html><html><head><title>课程</title></head><body>
    <div class="container"><div class="col-md-4 rl-pd-lg">${cards}</div>
    ${review ? `<div class="review-content">${review}</div>` : ''}</div>
  </body></html>`;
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
    assert.deepEqual(calls, [searchUrl('张三'), courseUrl(8011), teacherUrl(801)]);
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
