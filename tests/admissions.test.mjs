import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { collect, dslxRows, normalizeName, xsptRows } from '../scripts/collectors/admissions.mjs';

const expert = (id, name) =>
  `<a href="https://dslx.ustc.edu.cn/?menu=expert_paper&amp;expertid=${id}" target="_blank">${name}</a>&nbsp;&nbsp;`;

function dslxPage(body) {
  return `<!doctype html><html><head><title>招生导师一览表</title></head><body>
<table width="1180">
<thead><tr><td>一级学科代码/名称</td><td>学科代码</td><td>二级学科</td><td>指导教师（校内）</td><td>指导教师（校外）</td></tr></thead>
<tbody>${body}</tbody>
</table></body></html>`;
}

const deptRow = name => `<tr><td bgcolor="#6699CC" colspan="5">${name}</td></tr>`;

function row5(l1, code, l2, inner, outer) {
  return `<tr><td rowspan="2">${l1}</td><td>${code}</td><td>${l2}</td><td>${inner}</td><td>${outer}</td></tr>`;
}

function row4(code, l2, inner, outer) {
  return `<tr><td>${code}</td><td>${l2}</td><td>${inner}</td><td>${outer}</td></tr>`;
}

const dslxFixture = dslxPage(
  [
    deptRow('数学科学学院'),
    row5('0701数学', '070101', '基础数学', expert(6, '叶向东') + expert(715, '任&nbsp;广&nbsp;斌'), expert(900, '苗长兴')),
    row4('070102', '计算数学', expert(6, '叶向东') + expert(888, '陈发来'), ''),
    deptRow('物理学院'),
    row5('0702物理学', '070201', '理论物理', expert(101, '王 文'), ''),
  ].join('\n'),
);

const xsptTitle = '中国科学技术大学2027年招收攻读博士学位研究生导师名单';
const xsptData = {
  rows: [
    {
      dsbh: '6',
      dsxm: '叶 向东',
      yxsh: '001',
      yxmc: '数学科学学院',
      zydm: '070100',
      zymc: '数学',
      ksfsmc: '申请考核,硕博连读',
      yjfx: '1、动力系统\n2、遍历理论',
    },
    {
      dsbh: '6',
      dsxm: '叶 向东',
      yxsh: '001',
      yxmc: '数学科学学院',
      zydm: '070100',
      zymc: '数学',
      ksfsmc: '申请考核,硕博连读',
      yjfx: '1、动力系统\n2、遍历理论',
    },
    {
      dsbh: '6',
      dsxm: '叶 向东',
      yxsh: '001',
      yxmc: '数学科学学院',
      zydm: '071400',
      zymc: '统计学',
      ksfsmc: '申请考核,硕博连读',
      yjfx: '1、动力系统',
    },
    {
      dsbh: '77',
      dsxm: '叶向东',
      yxsh: '203',
      yxmc: '物理学院',
      zydm: '070200',
      zymc: '物理学',
      ksfsmc: '申请考核,硕博连读',
      yjfx: '1、量子信息',
    },
  ],
};

function assertSourceShape(source, { url, title }) {
  assert.equal(source.kind, 'admissions');
  assert.equal(source.url, url);
  assert.equal(source.title, title);
  assert.match(source.id, /^s[0-9a-f]{16}$/);
  assert.match(source.content_hash, /^[0-9a-f]{64}$/);
  assert.equal(new Date(source.fetched_at).toISOString(), source.fetched_at);
  assert.doesNotMatch(source.url, /#|(?:sessionid|token|ticket)=/i);
}

test('normalizeName trims, collapses spaces and joins spaced CJK names', () => {
  assert.equal(normalizeName(' 黄  文 '), '黄文');
  assert.equal(normalizeName('任\u00a0广\u00a0斌'), '任广斌');
  assert.equal(normalizeName('  ALESSANDRO   BEMPORAD '), 'ALESSANDRO BEMPORAD');
});

test('dslxRows extracts department, discipline, campus marker and expertid anchors', () => {
  const rows = dslxRows(load(dslxFixture), 2027);
  const byAnchor = new Map(rows.map(row => [row.anchors[0], row]));
  assert.equal(rows.length, 5);

  const ye = byAnchor.get('dslx:6');
  assert.equal(ye.name, '叶向东');
  assert.deepEqual(ye.anchors, ['dslx:6']);
  assertSourceShape(ye.source, {
    url: 'https://dslx.ustc.edu.cn/?menu=expertlist&year=2027',
    title: '2027年中国科学技术大学招生导师一览表',
  });
  assert.deepEqual(ye.source.facts.names, ['叶向东']);
  assert.deepEqual(ye.source.facts.units, ['数学科学学院']);
  assert.deepEqual(ye.source.facts.disciplines, ['070101 基础数学', '070102 计算数学']);
  assert.deepEqual(ye.source.facts.roles, ['招生导师（校内）']);
  assert.deepEqual(ye.source.facts.ids, ['dslx:6']);
  assert.equal(ye.source.facts.recruitment.length, 2);
  for (const item of ye.source.facts.recruitment) {
    assert.match(item, /^2027年中国科学技术大学招生导师一览表｜指导教师（校内）｜数学科学学院｜0701数学｜/);
  }
  assert.equal(ye.source.links[0].url, 'https://dslx.ustc.edu.cn/?menu=expert_paper&expertid=6');
  assert.equal(ye.source.links[0].kind, 'admissions');

  const ren = byAnchor.get('dslx:715');
  assert.equal(ren.name, '任广斌');

  const miao = byAnchor.get('dslx:900');
  assert.equal(miao.source.facts.disciplines[0], '070101 基础数学');
  assert.deepEqual(miao.source.facts.roles, ['招生导师（校外）']);
  assert.match(miao.source.facts.recruitment[0], /指导教师（校外）/);

  // Continuation row without its own first-level discipline keeps the carried 0701数学.
  const chen = byAnchor.get('dslx:888');
  assert.equal(chen.name, '陈发来');
  assert.deepEqual(chen.source.facts.units, ['数学科学学院']);
  assert.deepEqual(chen.source.facts.disciplines, ['070102 计算数学']);
  assert.match(chen.source.facts.recruitment[0], /0701数学｜070102 计算数学/);

  const wang = byAnchor.get('dslx:101');
  assert.equal(wang.name, '王文');
  assert.deepEqual(wang.source.facts.units, ['物理学院']);
  assert.deepEqual(wang.source.facts.disciplines, ['070201 理论物理']);
  assert.match(wang.source.facts.recruitment[0], /0702物理学｜070201 理论物理/);
});

test('dslxRows never merges by name and hashes each person entry, not the full page', () => {
  const pageA = dslxPage(deptRow('数学科学学院') + row5('0701数学', '070101', '基础数学', expert(6, '张伟') + expert(7, '李娜'), ''));
  const pageB = dslxPage(
    deptRow('数学科学学院') +
      row5('0701数学', '070101', '基础数学', expert(6, '张伟') + expert(7, '李娜'), '') +
      deptRow('物理学院') +
      row5('0702物理学', '070201', '理论物理', expert(8, '张伟'), ''),
  );

  const rowsB = dslxRows(load(pageB), 2027);
  const zhang = rowsB.filter(row => row.name === '张伟');
  assert.deepEqual(zhang.map(row => row.anchors[0]).sort(), ['dslx:6', 'dslx:8']);

  const fromA = dslxRows(load(pageA), 2027);
  const zhangA = fromA.find(row => row.anchors[0] === 'dslx:6');
  const zhangB = rowsB.find(row => row.anchors[0] === 'dslx:6');
  const other = rowsB.find(row => row.anchors[0] === 'dslx:7');
  assert.equal(zhangA.source.content_hash, zhangB.source.content_hash);
  assert.equal(zhangA.source.id, zhangB.source.id);
  assert.notEqual(zhangA.source.content_hash, other.source.content_hash);
  assert.notEqual(zhangA.source.id, other.source.id);
});

test('xsptRows groups by dsbh, keeps yearly qualification wording and never invents quotas', () => {
  const rows = xsptRows(xsptData, 2027, {
    url: 'https://xspt.ustc.edu.cn/zsml/bszsml/index/2027',
    title: xsptTitle,
  });
  assert.equal(rows.length, 2);
  const byAnchor = new Map(rows.map(row => [row.anchors[0], row]));

  // Same name with different dsbh stays two distinct people.
  const ye6 = byAnchor.get('dslx:6');
  const ye77 = byAnchor.get('dslx:77');
  assert.equal(ye6.name, '叶向东');
  assert.equal(ye77.name, '叶向东');
  assert.equal(rows.filter(row => row.name === '叶向东').length, 2);

  assertSourceShape(ye6.source, {
    url: 'https://xspt.ustc.edu.cn/zsml/bszsml/index/2027',
    title: xsptTitle,
  });
  assert.deepEqual(ye6.source.facts.names, ['叶向东']);
  assert.deepEqual(ye6.source.facts.units, ['数学科学学院']);
  assert.deepEqual(ye6.source.facts.disciplines, ['070100 数学', '071400 统计学']);
  assert.deepEqual(ye6.source.facts.directions, ['1、动力系统', '2、遍历理论']);
  assert.deepEqual(ye6.source.facts.ids, ['dslx:6']);
  assert.equal(ye6.source.facts.recruitment.length, 2);
  assert.match(ye6.source.facts.recruitment[0], /^中国科学技术大学2027年招收攻读博士学位研究生导师名单（2027年度博士招生资格）｜001 数学科学学院｜070100 数学｜考核方式：申请考核,硕博连读$/);
  assert.match(ye6.source.facts.recruitment[1], /071400 统计学/);

  const serialized = JSON.stringify(rows);
  assert.doesNotMatch(serialized, /名额|招生计划|招生人数/);

  const other = xsptRows(xsptData, 2028, { url: 'https://xspt.ustc.edu.cn/zsml/bszsml/index/2028' });
  const ye6Next = other.find(row => row.anchors[0] === 'dslx:6');
  assert.match(ye6Next.source.facts.recruitment[0], /（2028年度博士招生资格）/);
  assert.match(ye6Next.source.title, /2028/);
});

function mockAdmissions({ dslx, xspt, xsptJson }) {
  const requests = [];
  const asyncPage = async url => {
    requests.push(url);
    const html = dslx[url] ?? xspt?.[url];
    if (html instanceof Error) throw html;
    if (typeof html !== 'string') throw new Error(`404 ${url}`);
    return load(html);
  };
  const loadJson = async url => {
    requests.push(url);
    const value = xsptJson?.[url];
    if (value instanceof Error || value === undefined) throw new Error(`404 ${url}`);
    return value;
  };
  return { requests, page: asyncPage, json: loadJson };
}

test('collect auto-discovers the newest available years for dslx and xspt', async () => {
  const { page, json, requests } = mockAdmissions({
    dslx: {
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2028': '<script>alert("参数错误！")</script>',
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2027': dslxFixture.replaceAll('2027', '2027'),
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2026': dslxFixture.replaceAll('2027', '2026'),
    },
    xspt: {
      'https://xspt.ustc.edu.cn/zsml/bszsml/index/2028': new Error('HTTP 404'),
      'https://xspt.ustc.edu.cn/zsml/bszsml/index/2027': `<html><head><title>${xsptTitle}</title></head><body></body></html>`,
    },
    xsptJson: { 'https://xspt.ustc.edu.cn/zsml/bszsml/displayQuery/2027': xsptData },
  });

  const rows = await collect({ page, json, now: '2026-12-30T00:00:00Z' });
  assert.equal(rows.length, 5 + 2);
  assert.ok(requests.includes('https://dslx.ustc.edu.cn/?menu=expertlist&year=2027'));
  assert.ok(requests.includes('https://xspt.ustc.edu.cn/zsml/bszsml/displayQuery/2027'));
  assert.ok(!requests.some(url => url.includes('year=2026')));
  const dslxRow = rows.find(row => row.anchors[0] === 'dslx:6' && row.source.title.includes('一览表'));
  assert.equal(dslxRow.source.url, 'https://dslx.ustc.edu.cn/?menu=expertlist&year=2027');
  const xsptRow = rows.find(row => row.anchors[0] === 'dslx:6' && row.source.url.includes('xspt'));
  assert.equal(xsptRow.source.title, xsptTitle);

  // A later run picks a newly published year without code changes.
  const next = mockAdmissions({
    dslx: {
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2029': '<script>alert("参数错误！")</script>',
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2028': dslxPage(
        deptRow('数学科学学院') + row5('0701数学', '070101', '基础数学', expert(6, '张伟'), ''),
      ),
    },
    xspt: {},
    xsptJson: {},
  });
  const nextRows = await collect({ page: next.page, json: next.json, now: '2028-01-05T00:00:00Z' });
  assert.equal(nextRows.length, 1);
  assert.equal(nextRows[0].source.url, 'https://dslx.ustc.edu.cn/?menu=expertlist&year=2028');
  assert.equal(nextRows[0].source.title, '2028年中国科学技术大学招生导师一览表');
  assert.match(nextRows[0].source.facts.recruitment[0], /^2028年中国科学技术大学招生导师一览表/);
});

test('collect keeps dslx rows when xspt is unavailable and falls back to an older dslx year', async () => {
  const { page, json } = mockAdmissions({
    dslx: {
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2028': new Error('HTTP 503'),
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2027': new Error('HTTP 404'),
      'https://dslx.ustc.edu.cn/?menu=expertlist&year=2026': dslxFixture,
    },
    xspt: {},
    xsptJson: {},
  });
  const rows = await collect({ page, json, now: '2027-02-01T00:00:00Z' });
  assert.equal(rows.length, 5);
  assert.ok(rows.every(row => row.source.url === 'https://dslx.ustc.edu.cn/?menu=expertlist&year=2026'));
  assert.ok(rows.every(row => row.source.title.startsWith('2026年')));
});

test('collect throws when no dslx admissions list is reachable', async () => {
  const { page, json } = mockAdmissions({ dslx: {}, xspt: {}, xsptJson: {} });
  await assert.rejects(collect({ page, json, now: '2026-12-30T00:00:00Z' }), /dslx/);
});
