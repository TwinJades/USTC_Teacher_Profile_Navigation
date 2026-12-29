import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from 'cheerio';
import {
  collect,
  discoverFacultyLinks,
  nextPageUrl,
  parseNameToken,
  parseRosterPage,
  splitList,
} from '../scripts/collectors/colleges.mjs';

const tablePage = `<!doctype html><html><head><title>师资队伍</title></head><body>
<div class="wp_articlecontent"><table cellspacing="0" cols="5">
  <tr><td colspan="5"><strong>教授</strong></td></tr>
  <tr><td>姓 名</td><td>研究方向</td><td>电子邮箱</td><td>办公电话</td><td>办公地点</td></tr>
  <tr>
    <td><a href="https://faculty.ustc.edu.cn/zhangsan/zh_CN/index.htm">张 三</a></td>
    <td>代数</td><td>zs@ustc.edu.cn</td><td>0551-63600001</td><td>新楼101</td>
  </tr>
  <tr>
    <td>李 四</td><td>微分方程；动力系统</td><td>ls@ustc.edu.cn</td><td></td><td>新楼202</td>
  </tr>
  <tr><td colspan="5"><strong>副教授</strong></td></tr>
  <tr>
    <td><a href="/2024/0101/c123a456/page.htm">王 五</a></td>
    <td>计算几何</td><td>ww@ustc.edu.cn</td><td></td><td>新楼303</td>
  </tr>
</table></div></body></html>`;

const physicsPage = `<!doctype html><html><head><title>物理学院2027年研究生招生博导信息</title></head><body>
<div class="wp_articlecontent">
  <div class="card" data-subject="光学/量子科学与技术" data-recruit="1" data-double="是">
    <div class="card-header">
      <div class="card-title">张伟<span class="double-employ-tag">双聘导师</span></div>
      <div class="subject-tag">光学/量子科学与技术</div>
    </div>
    <div class="card-body">
      <div class="info-item"><div class="info-label">研究方向：</div><div class="info-content">冷原子量子网络</div></div>
      <div class="info-item"><div class="info-label">联系邮箱：</div><div class="info-content">wzhang@ustc.edu.cn</div></div>
      <div class="info-item"><div class="info-label">办公地点：</div><div class="info-content">量子信息实验室405</div></div>
      <div class="info-item"><div class="info-label">个人主页：</div><div class="info-content"><a href="https://faculty.ustc.edu.cn/zhangwei/zh_CN/index.htm">https://faculty.ustc.edu.cn/zhangwei/zh_CN/index.htm</a></div></div>
      <div class="info-item"><div class="info-label">2027年招生：</div><div class="info-content"><span class="recruit-count">1人</span></div></div>
    </div>
    <div class="card-footer">信息更新时间：2027年招生季</div>
  </div>
</div></body></html>`;

const inlinePage = `<!doctype html><html><head><title>理论物理</title></head><body>
<div class="wp_articlecontent"><div class="paging_content">
  <p><strong><span>教授/博导：</span></strong><br /></p>
  <p><span>卢建新&nbsp;&nbsp;&nbsp;&nbsp;完绍龙&nbsp;&nbsp;&nbsp;&nbsp;张&nbsp; &nbsp;扬</span></p>
  <p><strong><span>副教授：</span></strong></p>
  <p><span>杨焕雄&nbsp;&nbsp;&nbsp;&nbsp;秦&nbsp;&nbsp;敢</span></p>
</div></div></body></html>`;

const textTablePage = `<!doctype html><html><head><title>客座兼职教授</title></head><body>
<div class="wp_articlecontent"><table>
  <tr><td>邓云凯 兼职博导，中国科学院电子所研究员</td><td>通信与信息系统</td></tr>
  <tr><td>洪 文 兼职博导，中国科学院电子所研究员</td><td>信号与信息处理</td></tr>
  <tr><td>郭东宁 客座教授，美国西北大学副教授</td><td>通信与信息系统</td></tr>
</table></div></body></html>`;

const gridTablePage = `<!doctype html><html><head><title>师资队伍</title></head><body>
<div class="wp_articlecontent"><table>
  <tr><td colspan="2"><strong>正高级（教授、研究员、特任研究员）</strong></td></tr>
  <tr><td><a href="/2020/0408/c1a2/page.htm">梁 樑</a></td><td><a href="/2020/0408/c1a3/page.htm">魏玖长</a></td></tr>
  <tr><td colspan="2"><strong>特任副研究员</strong></td></tr>
  <tr><td><a href="/2022/0916/c1a4/page.htm">李 莲君</a></td><td></td></tr>
</table></div></body></html>`;

const noisyPage = `<!doctype html><html><head><title>副教授</title></head><body>
<div class="header"><ul class="menu"><li><a href="/news/list.htm">科学研究</a></li></ul></div>
<div class="Content"><ul class="TeacherList">
  <li><a href="/2021/0826/c1a1/page.htm"><div class="info"><div class="tit">陈永艳</div>
    <p class="p">陈永艳，女，副教授，2015年从事博士后研究，2020年聘为特任副研究员。</p>
  </div></a></li>
</ul></div>
<footer><a href="/login">登录</a></footer>
</body></html>`;

function parse(html, options) {
  return parseRosterPage(load(html), options);
}

test('data/units.json lists unique official teaching units', () => {
  const units = JSON.parse(readFileSync(new URL('../data/units.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(units));
  assert.ok(units.length >= 35);
  assert.equal(new Set(units).size, units.length);
  for (const unit of units) {
    assert.equal(typeof unit, 'string');
    assert.equal(unit, unit.trim());
    assert.ok(unit.length >= 3);
  }
  for (const required of [
    '数学科学学院',
    '物理学院',
    '计算机科学与技术学院',
    '人工智能与数据科学学院',
    '网络空间安全学院',
    '马克思主义学院',
    '信息科学技术学院',
    '集成电路学院、国家示范性微电子学院',
    '软件学院',
    '生命科学与医学部',
    '化学与材料科学学院',
    '工程科学学院',
    '公共管理学院',
    '人文与社会科学学院',
  ]) {
    assert.ok(units.includes(required), `missing ${required}`);
  }
  assert.ok(!units.some(unit => /实验室|研究院|研究所/.test(unit)));
});

test('parseNameToken normalizes spaced names, titles and annotations', () => {
  assert.deepEqual(parseNameToken('陈 卿'), { name: '陈卿', titles: [], roles: [] });
  assert.deepEqual(parseNameToken('张立康博士后').name, '张立康');
  assert.deepEqual(parseNameToken('张立康博士后').titles, ['博士后']);
  assert.deepEqual(parseNameToken('古继宝 教授').titles, ['教授']);
  assert.deepEqual(parseNameToken('梁 昊（博导）'), { name: '梁昊', titles: ['博士生导师'], roles: [] });
  assert.equal(parseNameToken('陈宇翱(双聘)').roles[0], '双聘');
  assert.equal(parseNameToken('陈峻 Tuan Tran').name, '陈峻 Tuan Tran');
  assert.equal(parseNameToken('Andrew Macpherson').name, 'Andrew Macpherson');
  assert.equal(parseNameToken('吴 奇 **').name, '吴奇');
  for (const rejected of ['教授', '教授名单', '研究方向', '统计与金融系', '驻校艺术家', '内科学（呼吸系病）', '2024-05-30']) {
    assert.equal(parseNameToken(rejected), null, rejected);
  }
});

test('splitList expands numbered and delimited research directions', () => {
  assert.deepEqual(splitList('微分方程；动力系统'), ['微分方程', '动力系统']);
  assert.deepEqual(splitList('1. 光学成像 2. 生物医学'), ['光学成像', '生物医学']);
  assert.deepEqual(splitList('研究方向：\n凝聚态物理\n量子材料'), ['凝聚态物理', '量子材料']);
});

test('parseRosterPage parses header tables with sections and keeps teachers without profile pages', () => {
  const rows = parse(tablePage, {
    url: 'https://math.ustc.edu.cn/azcp/list.htm',
    unit: '数学科学学院',
    title: '师资队伍',
  });
  assert.deepEqual(rows.map(row => row.name), ['张三', '李四', '王五']);
  const [zhang, li, wang] = rows;
  assert.deepEqual(zhang.source.facts.titles, ['教授']);
  assert.deepEqual(zhang.source.facts.directions, ['代数']);
  assert.deepEqual(zhang.source.facts.emails, ['zs@ustc.edu.cn']);
  assert.deepEqual(zhang.source.facts.phones, ['0551-63600001']);
  assert.deepEqual(zhang.source.facts.offices, ['新楼101']);
  assert.deepEqual(zhang.anchors, ['https://faculty.ustc.edu.cn/zhangsan/zh_CN/index.htm']);
  assert.equal(zhang.source.links[0].kind, 'faculty');
  assert.equal(li.anchors[0], 'college:数学科学学院:李四:ls@ustc.edu.cn');
  assert.deepEqual(li.source.facts.directions, ['微分方程', '动力系统']);
  assert.deepEqual(wang.source.facts.titles, ['副教授']);
  assert.deepEqual(wang.anchors, ['https://math.ustc.edu.cn/2024/0101/c123a456/page.htm']);
  assert.equal(wang.source.links[0].kind, 'college');
  assert.notEqual(zhang.source.content_hash, li.source.content_hash);
  for (const row of rows) {
    assert.equal(row.source.url, 'https://math.ustc.edu.cn/azcp/list.htm');
    assert.equal(row.source.kind, 'college');
    assert.match(row.source.id, /^s[0-9a-f]{16}$/);
    assert.match(row.source.content_hash, /^[0-9a-f]{64}$/);
  }
});

test('parseRosterPage parses physics supervisor cards with recruitment and dual-appointment tags', () => {
  const rows = parse(physicsPage, {
    url: 'https://physics.ustc.edu.cn/2026/0414/c12975a726612/page.htm',
    unit: '物理学院',
    title: '物理学院2027年研究生招生博导信息',
  });
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(row.name, '张伟');
  assert.deepEqual(row.source.facts.titles, ['博士生导师']);
  assert.deepEqual(row.source.facts.roles, ['双聘导师']);
  assert.deepEqual(row.source.facts.disciplines, ['光学', '量子科学与技术']);
  assert.deepEqual(row.source.facts.directions, ['冷原子量子网络']);
  assert.deepEqual(row.source.facts.emails, ['wzhang@ustc.edu.cn']);
  assert.deepEqual(row.source.facts.offices, ['量子信息实验室405']);
  assert.deepEqual(row.source.facts.recruitment, ['2027年招生：1人']);
  assert.deepEqual(row.anchors, ['https://faculty.ustc.edu.cn/zhangwei/zh_CN/index.htm']);
});

test('parseRosterPage parses inline rosters and keeps teachers without personal pages', () => {
  const rows = parse(inlinePage, {
    url: 'https://mphy.ustc.edu.cn/2851/list.htm',
    unit: '物理学院',
    dept: '近代物理系',
    title: '理论物理',
  });
  assert.deepEqual(rows.map(row => row.name), ['卢建新', '完绍龙', '张扬', '杨焕雄', '秦敢']);
  const lu = rows[0];
  assert.deepEqual(lu.source.facts.titles, ['教授', '博士生导师']);
  assert.deepEqual(lu.anchors, ['college:物理学院:卢建新']);
  assert.deepEqual(lu.source.facts.units, ['物理学院', '近代物理系']);
  const yang = rows[3];
  assert.deepEqual(yang.source.facts.titles, ['副教授']);
  assert.equal(yang.anchors[0], 'college:物理学院:杨焕雄');
});

test('parseRosterPage parses unheaded description tables without treating directions as people', () => {
  const rows = parse(textTablePage, {
    url: 'https://eeis.ustc.edu.cn/2585/list.htm',
    unit: '信息科学技术学院',
    dept: '电子工程与信息科学系',
    title: '客座兼职教授',
  });
  assert.deepEqual(rows.map(row => row.name), ['邓云凯', '洪文', '郭东宁']);
  const [deng, hong, guo] = rows;
  assert.deepEqual(deng.source.facts.roles, ['兼职']);
  assert.ok(deng.source.facts.titles.includes('博士生导师'));
  assert.deepEqual(deng.source.facts.directions, ['通信与信息系统']);
  assert.deepEqual(hong.source.facts.directions, ['信号与信息处理']);
  assert.deepEqual(guo.source.facts.roles, ['客座']);
  assert.ok(guo.source.facts.titles.includes('教授'));
});

test('parseRosterPage parses grid tables with rank category headings', () => {
  const rows = parse(gridTablePage, {
    url: 'https://sppm.ustc.edu.cn/szdw_35641/list.htm',
    unit: '公共管理学院',
    title: '师资队伍',
  });
  assert.deepEqual(rows.map(row => row.name), ['梁樑', '魏玖长', '李莲君']);
  assert.deepEqual(rows[0].source.facts.roles, ['正高级']);
  assert.deepEqual(rows[2].source.facts.titles, ['特任副研究员']);
  assert.deepEqual(rows[0].anchors, ['https://sppm.ustc.edu.cn/2020/0408/c1a2/page.htm']);
});

test('parseRosterPage ignores navigation, footer, and long biography text', () => {
  const rows = parse(noisyPage, {
    url: 'https://jcyx.ustc.edu.cn/fjs/list.htm',
    unit: '基础医学院',
    title: '副教授',
  });
  assert.deepEqual(rows.map(row => row.name), ['陈永艳']);
  assert.deepEqual(rows[0].source.facts.titles, ['副教授']);
  assert.deepEqual(rows[0].anchors, ['https://jcyx.ustc.edu.cn/2021/0826/c1a1/page.htm']);
});

test('nextPageUrl follows real next links and ignores decorative pageNext anchors', () => {
  const nextPage = load('<a class="next" href="/szdw/list2.htm">下一页&gt;&gt;</a>');
  assert.equal(nextPageUrl(nextPage, 'https://cs.ustc.edu.cn/szdw/list.htm'), 'https://cs.ustc.edu.cn/szdw/list2.htm');
  const tail = load('<a href="/1451/list2.htm">下一页&gt;&gt;</a>');
  assert.equal(nextPageUrl(tail, 'https://www.tj.ustc.edu.cn/1451/list.htm'), 'https://www.tj.ustc.edu.cn/1451/list2.htm');
  const decorative = load('<a class="pgNext" href="/25970/list5.htm">&gt;&gt;</a>');
  assert.equal(nextPageUrl(decorative, 'https://auto.ustc.edu.cn/25970/list.htm'), '');
  const scripted = load('<a class="next" href="javascript:void(0);">下一页</a>');
  assert.equal(nextPageUrl(scripted, 'https://cs.ustc.edu.cn/szdw/list.htm'), '');
});

test('discoverFacultyLinks selects faculty links and excludes jobs, news and research teams', () => {
  const $ = load(`<html><body>
    <a href="/szdw/list.htm">师资队伍</a>
    <a href="/bsds/list.htm">博士生导师</a>
    <a href="/js/list.htm">教师总表</a>
    <a href="/rcyj/list.htm">人才招聘</a>
    <a href="/news/list.htm">新闻动态</a>
    <a href="/td/list.htm">森林火灾防控团队</a>
  </body></html>`);
  const links = discoverFacultyLinks($, 'https://safetyse.ustc.edu.cn/');
  assert.deepEqual(links.sort(), [
    'https://safetyse.ustc.edu.cn/bsds/list.htm',
    'https://safetyse.ustc.edu.cn/js/list.htm',
    'https://safetyse.ustc.edu.cn/szdw/list.htm',
  ]);
});

test('collect isolates failed sources and paginates a healthy source with per-person entry hashes', async () => {
  const page1 = `<!doctype html><html><head><title>教授</title></head><body>
    <div class="news_list"><ul>
      <li class="news"><div class="news_title"><a href="/2020/0426/c1a1/page.htm">安 虹</a></div><div class="news_tel">han@ustc.edu.cn</div></li>
      <li class="news"><div class="news_title"><a href="/2020/0827/c1a2/page.htm">蔡晓辉</a></div><div class="news_tel">caixiaohui@ustc.edu.cn</div></li>
    </ul><a class="next" href="/js/list2.htm">下一页</a></div>
  </body></html>`;
  const page2 = `<!doctype html><html><head><title>教授</title></head><body>
    <div class="news_list"><ul>
      <li class="news"><div class="news_title"><a href="/2020/0920/c1a3/page.htm">陈恩红</a></div><div class="news_tel">cheneh@ustc.edu.cn</div></li>
    </ul></div>
  </body></html>`;
  const fixtures = new Map([
    ['https://cs.ustc.edu.cn/js/list.htm', page1],
    ['https://cs.ustc.edu.cn/js/list2.htm', page2],
  ]);
  const loadPage = async url => {
    if (!fixtures.has(url)) throw new Error(`HTTP 404 ${url}`);
    return load(fixtures.get(url));
  };
  const errors = [];
  const rows = await collect({
    page: loadPage,
    discover: false,
    onError: (scope, error) => errors.push({ scope, message: error.message }),
    directory: [
      {
        unit: '计算机科学与技术学院',
        home: 'https://cs.ustc.edu.cn/',
        pages: ['https://cs.ustc.edu.cn/js/list.htm'],
      },
      {
        unit: '物理学院',
        home: 'https://physics.ustc.edu.cn/',
        pages: ['https://physics.ustc.edu.cn/missing/list.htm'],
      },
    ],
  });
  assert.deepEqual(rows.map(row => row.name).sort(), ['安虹', '蔡晓辉', '陈恩红']);
  assert.equal(rows.length, 3);
  const [first, second, third] = ['安虹', '蔡晓辉', '陈恩红'].map(name => rows.find(row => row.name === name));
  assert.equal(first.source.url, 'https://cs.ustc.edu.cn/js/list.htm');
  assert.equal(second.source.url, 'https://cs.ustc.edu.cn/js/list.htm');
  assert.equal(third.source.url, 'https://cs.ustc.edu.cn/js/list2.htm');
  assert.notEqual(first.source.content_hash, second.source.content_hash);
  assert.equal(first.source.kind, 'college');
  assert.deepEqual(first.anchors, ['https://cs.ustc.edu.cn/2020/0426/c1a1/page.htm']);
  assert.ok(errors.some(item => item.scope.includes('physics.ustc.edu.cn') && item.message.includes('HTTP 404')));
});
