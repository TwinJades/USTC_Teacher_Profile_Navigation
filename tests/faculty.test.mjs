import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import {
  FACULTY_DISCIPLINES_PAGE,
  FACULTY_SEARCH_PAGE,
  canonicalTeacherUrl,
  collect,
  facultyFacts,
  facultyPageSize,
  getUnitTree,
  normalizeFacultyName,
  normalizeFacultyRecord,
  parseDisciplineList,
  parseSearchPayload,
  parseUnitTree,
  resolveUnit,
  searchUrl,
} from '../scripts/collectors/faculty.mjs';

const unitTreeHtml = `<!doctype html><html><body>
<div class="select_tit" id="tsites_teacher_query_college_id"></div>
<ul class="select_list">
  <li id="xy1214" onclick="create_advance_search_conditon.selectByCollege(this,1214)">|--教学院系</li>
  <li id="xy1002" onclick="create_advance_search_conditon.selectByCollege(this,1002)">|----数学科学学院</li>
  <li id="xy1003" onclick="create_advance_search_conditon.selectByCollege(this,1003)">|------数学系</li>
  <li id="xy1093" onclick="create_advance_search_conditon.selectByCollege(this,1093)">|----物理学院</li>
  <li id="xy1212" onclick="create_advance_search_conditon.selectByCollege(this,1212)">|--校领导</li>
</ul>
</body></html>`;

const disciplineHtml = `<!doctype html><html><body>
<a class="sub_one_a" href="xkjslb.jsp?urltype=tsites.DisciplineTeacherList&amp;wbtreeid=1015&amp;st=0&amp;id=5008&amp;lang=zh_CN#disciplineteacher">计算机科学与技术</a>
<a class="sub_one_a" href="xkjslb.jsp?urltype=tsites.DisciplineTeacherList&amp;wbtreeid=1015&amp;st=0&amp;id=4948&amp;lang=zh_CN#disciplineteacher"> 力学 </a>
<a href="xkjslb.jsp?urltype=tree.TreeTempUrl&amp;wbtreeid=1015&amp;id=9999">不是学科教师列表</a>
</body></html>`;

function rawRecord(overrides = {}) {
  return {
    a: 1,
    name: '张三',
    ename: 'Zhang San',
    url: 'http://faculty.ustc.edu.cn/zhangsan/zh_CN/index.htm',
    collegeName: '数学科学学院&nbsp;&nbsp;',
    unit: '数学系',
    prorank: '教授',
    gtutor: '硕士生导师',
    doctorTutor: '博士生导师',
    academician: '',
    mail: '',
    phone: '',
    address: '',
    ...overrides,
  };
}

function assertSourceShape(source, { url, title } = {}) {
  assert.equal(source.kind, 'faculty');
  assert.match(source.id, /^s[0-9a-f]{16}$/);
  assert.match(source.content_hash, /^[0-9a-f]{64}$/);
  assert.equal(new Date(source.fetched_at).toISOString(), source.fetched_at);
  assert.doesNotMatch(source.url, /#|(?:sessionid|token|ticket)=/i);
  if (url !== undefined) assert.equal(source.url, url);
  if (title !== undefined) assert.equal(source.title, title);
}

test('facultyPageSize clamps page size and falls back for invalid values', () => {
  assert.equal(facultyPageSize(2), 2);
  assert.equal(facultyPageSize(500), 100);
  assert.equal(facultyPageSize('0'), 100);
  assert.equal(facultyPageSize('bad'), 100);
});

test('searchUrl builds stable paginated advanced-search URLs without fragments or sessions', () => {
  const url = searchUrl({ collegeId: '1002', disciplineId: '5008', page: 2, pageSize: 500 });
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, 'https://faculty.ustc.edu.cn/system/resource/tsites/advancesearch.jsp');
  assert.equal(parsed.hash, '');
  assert.equal(parsed.searchParams.get('collegeid'), '1002');
  assert.equal(parsed.searchParams.get('disciplineid'), '5008');
  assert.equal(parsed.searchParams.get('pageindex'), '2');
  assert.equal(parsed.searchParams.get('pagesize'), '100');
  assert.equal(parsed.searchParams.get('productType'), '0');
  assert.equal(parsed.searchParams.get('viewUniqueId'), '1066239');
  assert.equal(parsed.searchParams.get('siteOwner'), '2006639312');
  assert.equal(searchUrl().includes('collegeid=&'), true);
  assert.equal(searchUrl().includes('disciplineid=0'), true);
  assert.equal(searchUrl().includes('pageindex=1'), true);
});

test('canonicalTeacherUrl normalizes faculty and external profile URLs safely', () => {
  assert.equal(
    canonicalTeacherUrl('http://faculty.ustc.edu.cn/zhangsan/zh_CN/index.htm?x=1#top'),
    'https://faculty.ustc.edu.cn/zhangsan/zh_CN/index.htm',
  );
  assert.equal(
    canonicalTeacherUrl('/ZhAng/zh_CN/index.htm'),
    'https://faculty.ustc.edu.cn/ZhAng/zh_CN/index.htm',
  );
  assert.equal(canonicalTeacherUrl('http://rui.github.io'), 'http://rui.github.io/');
  assert.equal(canonicalTeacherUrl('https://bs.ustc.edu.cn/chinese/profile-2754.html#top'), 'https://bs.ustc.edu.cn/chinese/profile-2754.html');
  assert.equal(
    canonicalTeacherUrl('https://faculty.ustc.edu.cn/yqliang/index.jsp'),
    'https://faculty.ustc.edu.cn/yqliang/index.jsp',
  );
  assert.equal(canonicalTeacherUrl('https://faculty.ustc.edu.cn/'), '');
  assert.equal(canonicalTeacherUrl('https://faculty.ustc.edu.cn/search.jsp?wbtreeid=1016'), '');
  assert.equal(canonicalTeacherUrl('javascript:alert(1)'), '');
  assert.equal(canonicalTeacherUrl(''), '');
});

test('normalizeFacultyName trims and joins spaced Chinese names without collapsing English names', () => {
  assert.equal(normalizeFacultyName(' 张  三 '), '张三');
  assert.equal(normalizeFacultyName('任\u00a0广\u00a0斌'), '任广斌');
  assert.equal(normalizeFacultyName('  Zhang   San '), 'Zhang San');
  assert.equal(normalizeFacultyName(''), '');
});

test('normalizeFacultyRecord cleans units, keeps available facts and skips invalid records', () => {
  const record = normalizeFacultyRecord(
    rawRecord({
      collegeName: '电子工程与信息科学系&nbsp;&nbsp;信息与智能学部',
      unit: '电子工程与信息科学系',
      academician: '中国科学院院士',
      mail: 'zhangsan@ustc.edu.cn',
      phone: '0551-63600000',
      address: '力四楼304',
    }),
  );
  assert.deepEqual(record.units, ['电子工程与信息科学系', '信息与智能学部']);
  assert.equal(record.title, '教授');
  assert.deepEqual(record.roles, ['硕士生导师', '博士生导师']);
  assert.deepEqual(record.honors, ['中国科学院院士']);
  assert.equal(record.email, 'zhangsan@ustc.edu.cn');
  assert.equal(record.phone, '0551-63600000');
  assert.equal(record.office, '力四楼304');

  const facts = facultyFacts(record);
  assert.deepEqual(facts.names, ['张三', 'Zhang San']);
  assert.deepEqual(facts.units, ['电子工程与信息科学系', '信息与智能学部']);
  assert.deepEqual(facts.titles, ['教授']);
  assert.deepEqual(facts.roles, ['硕士生导师', '博士生导师']);
  assert.deepEqual(facts.honors, ['中国科学院院士']);
  assert.deepEqual(facts.emails, ['zhangsan@ustc.edu.cn']);
  assert.deepEqual(facts.phones, ['0551-63600000']);
  assert.deepEqual(facts.offices, ['力四楼304']);
  assert.deepEqual(facts.ids, ['faculty:1']);

  const truncated = normalizeFacultyRecord(
    rawRecord({ collegeName: '核科学技术学院&nbsp;&nbsp;', unit: '核科学技术学院/国...' }),
  );
  assert.deepEqual(truncated.units, ['核科学技术学院']);

  const bare = normalizeFacultyRecord(
    rawRecord({ ename: '', prorank: '', gtutor: '', doctorTutor: '', academician: '', mail: '', phone: '', address: '' }),
  );
  assert.deepEqual(facultyFacts(bare), {
    names: ['张三'],
    units: ['数学系', '数学科学学院'],
    ids: ['faculty:1'],
  });

  const external = normalizeFacultyRecord(
    rawRecord({ a: 4517, name: '张瑞', url: 'http://rui.github.io', collegeName: '数学科学学院&nbsp;&nbsp;' }),
  );
  assert.equal(external.anchor, 'faculty:4517');
  assert.equal(external.profileUrl, 'http://rui.github.io/');
  const sharedA = normalizeFacultyRecord(rawRecord({ a: 10, name: '甲', url: 'https://lab.example/' }));
  const sharedB = normalizeFacultyRecord(rawRecord({ a: 11, name: '乙', url: 'https://lab.example/' }));
  assert.notEqual(sharedA.anchor, sharedB.anchor);
  assert.equal(sharedA.profileUrl, sharedB.profileUrl);

  assert.equal(normalizeFacultyRecord(rawRecord({ name: '' })), null);
  assert.equal(normalizeFacultyRecord(rawRecord({ url: 'javascript:alert(1)' })), null);
  assert.equal(normalizeFacultyRecord(rawRecord({ url: 'https://faculty.ustc.edu.cn/' })), null);
  assert.equal(normalizeFacultyRecord(null), null);
});

test('parseSearchPayload validates official payload shape and computes page count from total', () => {
  const parsed = parseSearchPayload(
    {
      totalnum: 5,
      teacherData: [rawRecord({ a: 1 }), rawRecord({ a: 2, name: '李四' })],
    },
    { pageSize: 2 },
  );
  assert.equal(parsed.total, 5);
  assert.equal(parsed.totalPages, 3);
  assert.equal(parsed.records.length, 2);

  const filtered = parseSearchPayload(
    {
      totalnum: 2,
      teacherData: [rawRecord(), rawRecord({ name: '', url: 'https://evil.example/x' })],
    },
    { pageSize: 2 },
  );
  assert.equal(filtered.records.length, 1);

  const empty = parseSearchPayload({ totalnum: 0, teacherData: [] });
  assert.deepEqual(empty, { total: 0, totalPages: 0, records: [] });

  assert.throws(() => parseSearchPayload(null), /响应格式异常/);
  assert.throws(() => parseSearchPayload({ totalnum: 2 }), /响应格式异常/);
  assert.throws(() => parseSearchPayload({ totalnum: 'many', teacherData: [] }), /总数异常/);
  assert.throws(() => parseSearchPayload({ totalnum: 0, teacherData: [rawRecord()] }), /总数与记录不一致/);
  assert.throws(
    () => parseSearchPayload({ totalnum: 1, teacherData: [rawRecord({ name: '', url: 'https://evil.example/x' })] }),
    /没有可解析的记录/,
  );
});

test('parseUnitTree builds hierarchy and resolveUnit accepts id, name and path selectors', () => {
  const tree = parseUnitTree(load(unitTreeHtml));
  assert.equal(tree.length, 2);
  assert.deepEqual(
    tree.map(node => ({ id: node.id, name: node.name, path: node.path })),
    [
      { id: '1214', name: '教学院系', path: '教学院系' },
      { id: '1212', name: '校领导', path: '校领导' },
    ],
  );
  assert.equal(tree[0].children.length, 2);
  assert.equal(tree[0].children[0].path, '教学院系/数学科学学院');
  assert.equal(tree[0].children[0].children[0].path, '教学院系/数学科学学院/数学系');

  assert.equal(resolveUnit(tree, '1003').name, '数学系');
  assert.equal(resolveUnit(tree, 'xy1002').name, '数学科学学院');
  assert.equal(resolveUnit(tree, '数学科学学院').id, '1002');
  assert.equal(resolveUnit(tree, '数学科学学院/数学系').id, '1003');
  assert.equal(resolveUnit(tree, '教学院系/数学科学学院/数学系').id, '1003');
  assert.equal(resolveUnit(tree, { path: '教学院系/物理学院' }).id, '1093');
  assert.equal(resolveUnit(tree, { id: 1212 }).name, '校领导');

  assert.throws(() => resolveUnit(tree, '不存在学院'), /未找到单位/);
  assert.throws(() => resolveUnit(tree, '1002/数学系'), /未找到单位/);
  assert.throws(() => resolveUnit(tree, ''), /不能为空/);
});

test('parseDisciplineList extracts only discipline teacher-list links', () => {
  assert.deepEqual(parseDisciplineList(load(disciplineHtml)), [
    { id: '5008', name: '计算机科学与技术' },
    { id: '4948', name: '力学' },
  ]);
  assert.deepEqual(parseDisciplineList(load('<html><body></body></html>')), []);
});

test('getUnitTree rejects pages without a unit hierarchy', async () => {
  await assert.rejects(() => getUnitTree(async () => load('<html><body>维护中</body></html>')), /未解析到院系单位层级/);
  const tree = await getUnitTree(async url => {
    assert.equal(url, FACULTY_SEARCH_PAGE);
    return load(unitTreeHtml);
  });
  assert.equal(tree[0].id, '1214');
});

test('collect paginates the roster, hashes per-person entries and appends discipline rows', async () => {
  const zhang = rawRecord({ a: 1, name: '张三' });
  const li = rawRecord({
    a: 2,
    name: '李四',
    url: 'https://faculty.ustc.edu.cn/lisi/zh_CN/index.htm',
    prorank: '副教授',
    gtutor: '',
    doctorTutor: '',
  });
  const wang = rawRecord({
    a: 3,
    name: '王五',
    url: 'https://faculty.ustc.edu.cn/wangwu/zh_CN/index.htm',
    collegeName: '物理学院&nbsp;&nbsp;',
    unit: '物理系',
    prorank: '特任教授',
  });
  const calls = [];

  const jsonStub = async input => {
    const url = new URL(input);
    const collegeId = url.searchParams.get('collegeid') || '';
    const disciplineId = url.searchParams.get('disciplineid') || '0';
    const pageNumber = Number(url.searchParams.get('pageindex'));
    calls.push({ collegeId, disciplineId, pageNumber });
    assert.equal(url.searchParams.get('pagesize'), '2');
    assert.equal(url.hash, '');

    if (disciplineId === '5008') {
      return { totalnum: 2, teacherData: [zhang, li] };
    }
    if (disciplineId === '4948') {
      return { totalnum: 0, teacherData: [] };
    }
    if (pageNumber === 1) {
      return { totalnum: 3, teacherData: [zhang, li] };
    }
    if (pageNumber === 2) {
      return { totalnum: 3, teacherData: [wang] };
    }
    throw new Error(`unexpected page ${pageNumber}`);
  };
  const pageStub = async url => {
    assert.equal(url, FACULTY_DISCIPLINES_PAGE);
    return load(disciplineHtml);
  };

  const rows = await collect({ json: jsonStub, page: pageStub, pageSize: 2 });
  assert.equal(rows.length, 5);
  assert.deepEqual(new Set(rows.map(row => row.anchors[0])).size, 3);
  assert.deepEqual(
    calls.filter(call => call.disciplineId === '0').map(call => call.pageNumber),
    [1, 2],
  );
  assert.deepEqual(
    calls.filter(call => call.disciplineId !== '0').map(call => call.disciplineId).sort(),
    ['4948', '5008'],
  );
  assert.equal(calls.filter(call => call.disciplineId !== '0').every(call => call.collegeId === ''), true);

  const roster = rows.filter(row => !row.source.title.startsWith('学科方向：'));
  const disciplines = rows.filter(row => row.source.title.startsWith('学科方向：'));
  assert.equal(roster.length, 3);
  assert.equal(disciplines.length, 2);

  const rosterZhang = roster.find(row => row.name === '张三');
  const rosterLi = roster.find(row => row.name === '李四');
  const rosterWang = roster.find(row => row.name === '王五');
  assert.deepEqual(rosterZhang.anchors, ['https://faculty.ustc.edu.cn/zhangsan/zh_CN/index.htm']);
  assertSourceShape(rosterZhang.source, {
    url: searchUrl({ page: 1, pageSize: 2 }),
    title: '中国科学技术大学教师名录（第 1 页）',
  });
  assertSourceShape(rosterLi.source, {
    url: searchUrl({ page: 1, pageSize: 2 }),
    title: '中国科学技术大学教师名录（第 1 页）',
  });
  assertSourceShape(rosterWang.source, {
    url: searchUrl({ page: 2, pageSize: 2 }),
    title: '中国科学技术大学教师名录（第 2 页）',
  });
  assert.notEqual(rosterZhang.source.id, rosterLi.source.id);
  assert.notEqual(rosterZhang.source.content_hash, rosterLi.source.content_hash);
  assert.deepEqual(rosterZhang.source.facts.names, ['张三', 'Zhang San']);
  assert.deepEqual(rosterZhang.source.facts.units, ['数学系', '数学科学学院']);
  assert.deepEqual(rosterZhang.source.facts.titles, ['教授']);
  assert.deepEqual(rosterZhang.source.facts.roles, ['硕士生导师', '博士生导师']);
  assert.deepEqual(rosterZhang.source.facts.ids, ['faculty:1']);
  assert.deepEqual(rosterZhang.source.links, [
    { kind: 'faculty', title: '教师主页', url: rosterZhang.anchors[0] },
  ]);
  assert.deepEqual(rosterLi.source.facts.titles, ['副教授']);
  assert.equal(rosterLi.source.facts.roles, undefined);
  assert.deepEqual(rosterWang.source.facts.units, ['物理系', '物理学院']);

  const disciplineZhang = disciplines.find(row => row.name === '张三');
  const disciplineLi = disciplines.find(row => row.name === '李四');
  assert.ok(disciplineZhang);
  assert.ok(disciplineLi);
  assert.deepEqual(disciplineZhang.anchors, rosterZhang.anchors);
  assert.deepEqual(disciplineZhang.source.facts.disciplines, ['计算机科学与技术']);
  assertSourceShape(disciplineZhang.source, {
    url: searchUrl({ disciplineId: '5008', page: 1, pageSize: 2 }),
    title: '学科方向：计算机科学与技术教师名录（第 1 页）',
  });
  assert.notEqual(disciplineZhang.source.id, rosterZhang.source.id);
  assert.notEqual(disciplineZhang.source.content_hash, disciplineLi.source.content_hash);
  assert.equal(disciplineZhang.source.content_hash === rosterZhang.source.content_hash, false);
});

test('collect rejects a failed or malformed page instead of returning partial fabricated rows', async () => {
  const record = rawRecord();
  const failedPage = async input => {
    const pageNumber = Number(new URL(input).searchParams.get('pageindex'));
    if (pageNumber === 1) return { totalnum: 3, teacherData: [record] };
    throw new Error('网络断开');
  };
  await assert.rejects(
    () => collect({ json: failedPage, includeDisciplines: false, pageSize: 1 }),
    /第 2 页抓取失败：网络断开/,
  );

  const malformedPage = async () => ({ totalnum: 1 });
  await assert.rejects(
    () => collect({ json: malformedPage, includeDisciplines: false, pageSize: 10 }),
    /响应格式异常/,
  );

  const emptySecondPage = async input => {
    const pageNumber = Number(new URL(input).searchParams.get('pageindex'));
    return pageNumber === 1
      ? { totalnum: 3, teacherData: [record] }
      : { totalnum: 3, teacherData: [] };
  };
  await assert.rejects(
    () => collect({ json: emptySecondPage, includeDisciplines: false, pageSize: 1 }),
    /第 2 页为空/,
  );

  const changedTotal = async input => {
    const pageNumber = Number(new URL(input).searchParams.get('pageindex'));
    return pageNumber === 1
      ? { totalnum: 3, teacherData: [record] }
      : { totalnum: 4, teacherData: [rawRecord({ a: 2, name: '李四' })] };
  };
  await assert.rejects(
    () => collect({ json: changedTotal, includeDisciplines: false, pageSize: 1 }),
    /总数与首页不一致/,
  );
});

test('collect supports unit hierarchy filters and uses the selected unit as a single query scope', async () => {
  const math = rawRecord({ a: 8, name: '陈老师', url: 'https://faculty.ustc.edu.cn/chen/zh_CN/index.htm' });
  const calls = [];
  const pageStub = async url => {
    assert.equal(url, FACULTY_SEARCH_PAGE);
    return load(unitTreeHtml);
  };
  const jsonStub = async input => {
    const url = new URL(input);
    calls.push({
      collegeId: url.searchParams.get('collegeid'),
      disciplineId: url.searchParams.get('disciplineid'),
      pageNumber: Number(url.searchParams.get('pageindex')),
    });
    return { totalnum: 1, teacherData: [math] };
  };

  const rows = await collect({
    unit: '数学科学学院',
    json: jsonStub,
    page: pageStub,
    includeDisciplines: false,
    pageSize: 10,
  });
  assert.equal(rows.length, 1);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], { collegeId: '1002', disciplineId: '0', pageNumber: 1 });
  assert.equal(rows[0].source.title, '数学科学学院教师名录（第 1 页）');
  assertSourceShape(rows[0].source, {
    url: searchUrl({ collegeId: '1002', page: 1, pageSize: 10 }),
    title: '数学科学学院教师名录（第 1 页）',
  });

  await assert.rejects(
    () =>
      collect({
        unit: '不存在学院',
        json: async () => {
          throw new Error('不应请求名录');
        },
        page: async () => load(unitTreeHtml),
        includeDisciplines: false,
      }),
    /未找到单位/,
  );
});

test('collect handles an empty roster and rejects an unparsable discipline directory', async () => {
  const empty = await collect({
    json: async () => ({ totalnum: 0, teacherData: [] }),
    page: async () => {
      throw new Error('不应请求学科页');
    },
    includeDisciplines: false,
  });
  assert.deepEqual(empty, []);

  await assert.rejects(
    () =>
      collect({
        json: async () => ({ totalnum: 1, teacherData: [rawRecord()] }),
        page: async () => load('<html><body>暂无学科</body></html>'),
        pageSize: 10,
      }),
    /未解析到学科方向目录/,
  );
});
