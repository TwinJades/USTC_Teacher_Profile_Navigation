import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {collectEvidence, mergeEvidence, newsFacts} from '../scripts/collectors/evidence.mjs';
import {pageKey} from '../site/assets/catalog.mjs';

test('课程保留主讲与助教角色，消除同页旧版裸记录，过滤办公地点和空标题',async()=>{
  const url='https://faculty.ustc.edu.cn/person/zh_CN/index.htm';
  const result=await collectEvidence({name:'王强',sources:[],evidence:[fact('2025秋 代数',url)]},{verifiedLinks:[{url,kind:'faculty'}],load:async address=>load(address===url?'<main><p>办公地点：办公楼101</p><p>简历：</p><p>某大学（助教）：</p><p>2025秋 代数</p><p>某大学（主讲教师）：</p><p>2026春 几何</p></main>':'')});
  assert.deepEqual(result.evidence.map(e=>e.text),['某大学(助教):2025秋 代数','某大学(主讲教师):2026春 几何']);
});
const fetched = '2026-12-31T00:00:00.000Z';
const clean = text => text.normalize('NFKC').replace(/\s+/g, ' ').trim();
const fact = (text, url = 'https://example.ustc.edu.cn/page.htm', type = '研究工作') => ({
  type,
  text,
  sources: [{url, title: '旧来源', fetched_at: fetched}],
});

test('已确认的中科院主页完整保留履历、服务、长句与短句，过滤模板和隐私', async () => {
  const url = 'https://people.cas.cn/wangqiang/';
  const childUrl = 'https://people.cas.cn/wangqiang/research';
  const extraChildren = Array.from({length: 14}, (_, i) => `https://people.cas.cn/wangqiang/section${i + 1}/`);
  const longLine = '2024年，课题组在量子材料与拓扑物态方向取得系列进展：' +
    '通过先进谱学与理论计算相结合的方法系统研究了新型量子材料的电子结构、激发态动力学、拓扑边界态以及强关联效应，'.repeat(9) +
    '相关成果得到同行广泛关注';
  assert.ok(longLine.length > 320);
  const profileHtml = `<html><head><title>王强 教师个人主页</title></head><body>
    <nav>首页 | 学院概况 | 师资队伍 | 科学研究 | 通知公告</nav>
    <main>
      <h2>工作经历</h2>
      <p>2016年9月至2020年6月，在中国科学院大学学习，取得博士学位。</p>
      <p>任物理学院副院长</p>
      <p>${longLine}</p>
      <p>担任中国物理学会理事、《中国科学》编委。</p>
      <article class="paper"><span class="year-label">2025</span><h3 class="paper-title">Topological quantum states in layered materials</h3><div class="paper-meta"><em>Nature Physics</em><a href="https://doi.org/10.1038/s41567-025-01234-5">DOI</a></div></article>
      <ul><li>Zhang, Y., &amp; Li, M. (2024). Long-range entanglement in a tunable quantum simulator. Physical Review B, 109, 123456. https://doi.org/10.1103/PhysRevB.109.123456</li></ul>
      ${Array.from({length: 40}, (_, i) => `<p>202${i % 5}年第${i + 1}项学术成果：关于量子材料方向的研究进展。</p>`).join('')}
      <p>版权所有 © 中国科学技术大学 联系电话：0551-63601234 电子邮箱：wangqiang@cas.cn</p>
      <p>出生年月：1980年5月</p>
      <p>浏览次数：1234</p>
      <p>首页 &gt; 师资队伍 &gt; 王强</p>
      <p>更多&gt;&gt;</p>
      <p>欢迎报考本课题组</p>
      <p>2022年发表论文，后因故撤稿。</p>
      <a href="/wangqiang/research">研究方向</a>
      <a href="https://other.example.org/research">研究方向</a>
      ${extraChildren.map((_, i) => `<a href="/wangqiang/section${i + 1}/">学术服务</a>`).join('')}
    </main>
  </body></html>`;
  const childHtml = '<main><p>主要研究量子拓扑材料。</p></main>';
  const extraHtml = i => `<main><p>第${i}项学术服务：担任期刊编委。</p></main>`;
  const archiveUrl = 'https://old.ustc.edu.cn/2020/0101/c1a2/page.htm';
  const loads = [];
  const t = {
    id: 't0000000000000001',
    name: '王强',
    sources: [{kind: 'college', url: archiveUrl, facts: {emails: ['wangqiang@cas.cn']}}],
    icourse_candidates: ['https://icourse.club/teacher/123/'],
    evidence: [],
  };
  const result = await collectEvidence(t, {
    verifiedLinks: [{url, title: '王强主页', kind: 'faculty'}],
    report: () => {},
    load: async u => {
      loads.push(u);
      if (u === archiveUrl) return load('<title>王强</title><main><p>wangqiang@cas.cn</p><p>2010年曾任物理学院讲师。</p></main>');
      if (u === url) return load(profileHtml);
      if (u === childUrl) return load(childHtml);
      const section = u.match(/\/section(\d+)\/$/);
      if (section) return load(extraHtml(section[1]));
      if (u.startsWith('https://news.ustc.edu.cn/')) return load('<html><body></body></html>');
      throw Error(`unexpected ${u}`);
    },
  });
  const texts = result.evidence.map(entry => entry.text);
  assert.ok(loads.includes(archiveUrl));
  assert.ok(!loads.some(u => u.includes('icourse.club')));
  assert.ok(loads.includes(url));
  assert.ok(loads.includes(childUrl));
  for (const child of extraChildren) assert.ok(loads.includes(child));
  assert.equal(texts.filter(text => /第\d+项学术成果/.test(text)).length, 40);
  assert.ok(texts.includes('任物理学院副院长'));
  assert.equal(result.evidence.find(entry => entry.text === '任物理学院副院长').type, '任职履历');
  assert.ok(texts.includes(clean('2016年9月至2020年6月，在中国科学院大学学习，取得博士学位。')));
  assert.ok(texts.includes(clean('担任中国物理学会理事、《中国科学》编委。')));
  assert.equal(result.evidence.find(entry => entry.text === clean('担任中国物理学会理事、《中国科学》编委。')).type, '学术服务');
  assert.ok(texts.includes(clean(longLine)));
  assert.ok(texts.includes('2010年曾任物理学院讲师。'));
  assert.ok(texts.includes(clean('第1项学术服务：担任期刊编委。')));
  assert.ok(texts.includes(clean('第14项学术服务：担任期刊编委。')));
  assert.ok(texts.includes('论文 (2025) Topological quantum states in layered materials · Nature Physics · DOI: 10.1038/s41567-025-01234-5'), texts.join('\n'));
  assert.ok(texts.includes('Zhang, Y., & Li, M. (2024). Long-range entanglement in a tunable quantum simulator. Physical Review B, 109, 123456. https://doi.org/10.1103/PhysRevB.109.123456'));
  for (const bad of ['版权所有', '联系电话', '电子邮箱', '出生年月', '浏览次数', '首页', '更多', '欢迎报考', '撤稿']) {
    assert.ok(!texts.some(text => text.includes(bad)), bad);
  }
  assert.ok(!texts.includes('工作经历'));
  assert.ok(!result.excluded.has(pageKey(url)));
});

test('冲突与撤回来源进入 excluded，网页不可达时保留历史证据', async () => {
  const page = 'https://people.ustc.edu.cn/liming/';
  const oldUrl = 'https://people.ustc.edu.cn/liming/old.htm';
  const withdrawn = 'https://people.ustc.edu.cn/liming/withdrawn.htm';
  const t = {
    id: 't0000000000000002',
    name: '李明',
    sources: [{kind: 'faculty', url: page, facts: {emails: ['liming@ustc.edu.cn'], units: ['物理学院']}}],
    withdrawnReviews: [withdrawn],
    evidence: [
      fact('网页移除前的研究成果', oldUrl),
      fact('应排除的已撤回记录', withdrawn),
      fact('冲突页面的旧记录', page),
    ],
  };
  const result = await collectEvidence(t, {
    verifiedLinks: [
      {url: page, title: '李明主页', kind: 'faculty'},
      {url: oldUrl, title: '旧页面', kind: 'faculty'},
    ],
    report: () => {},
    load: async u => {
      if (u === page) return load('<title>李明</title><main><p>other@ustc.edu.cn</p><p>2025年发表顶刊论文。</p></main>');
      if (u.startsWith('https://news.ustc.edu.cn/')) return load('<html><body></body></html>');
      throw Error('offline');
    },
  });
  const texts = result.evidence.map(entry => entry.text);
  assert.ok(result.excluded instanceof Set);
  assert.ok(result.excluded.has(pageKey(page)));
  assert.ok(result.excluded.has(pageKey(withdrawn)));
  assert.ok(!result.excluded.has(pageKey(oldUrl)));
  assert.ok(!texts.includes('2025年发表顶刊论文。'));
  assert.ok(!texts.includes('应排除的已撤回记录'));
  assert.ok(texts.includes('网页移除前的研究成果'));
  assert.ok(!texts.includes('冲突页面的旧记录'));
});

test('网页更新或移除内容后历史证据仍保留', async () => {
  const url = 'https://people.ustc.edu.cn/liming/';
  const t = {
    id: 't0000000000000004',
    name: '李明',
    sources: [{kind: 'faculty', url, facts: {emails: ['liming@ustc.edu.cn'], units: ['物理学院']}}],
    evidence: [fact('历史任职记录', url)],
  };
  const result = await collectEvidence(t, {
    verifiedLinks: [{url, title: '李明主页', kind: 'faculty'}],
    report: () => {},
    load: async u => {
      if (u === url) return load('<title>李明</title><main><p>2026年发表最新研究成果。</p></main>');
      if (u.startsWith('https://news.ustc.edu.cn/')) return load('<html><body></body></html>');
      throw Error('offline');
    },
  });
  const texts = result.evidence.map(entry => entry.text);
  assert.ok(texts.includes('历史任职记录'));
  assert.ok(texts.some(text => text.includes('2026年发表最新研究成果。')));
});

test('校新闻按真实分页增量遍历，不截断前18条，不把他人事迹归到本人', async () => {
  const newsBase = 'https://news.ustc.edu.cn';
  const knownUrl = `${newsBase}/info/1055/1000.htm`;
  const page1Articles = Array.from({length: 19}, (_, i) => `${newsBase}/info/1055/${1001 + i}.htm`);
  const page2Article = `${newsBase}/info/1055/1020.htm`;
  const t = {
    id: 't0000000000000003',
    name: '李明',
    sources: [{kind: 'college', url: 'https://physics.ustc.edu.cn/list.htm', facts: {units: ['物理学院'], emails: ['liming@ustc.edu.cn']}}],
    evidence: [fact('此前报道记录', knownUrl)],
  };
  const loads = [];
  const result = await collectEvidence(t, {
    report: () => {},
    load: async u => {
      loads.push(u);
      const parsed = new URL(u);
      if (parsed.hostname === 'news.ustc.edu.cn' && parsed.pathname === '/ssjg.jsp') {
        const page = parsed.searchParams.get('currentnum');
        if (!page || page === '1') {
          const links = [
            `<li><a class="col-sm-10" href="info/1055/1000.htm">物理学院李明团队取得研究进展</a></li>`,
            ...page1Articles.map((article, i) => `<li><a class="col-sm-10" href="${article.replace(newsBase, '')}">物理学院李明团队取得第${i + 1}项研究进展</a></li>`),
          ].join('');
          return load(`<html><body><ul>${links}</ul><a href="/ssjg.jsp?wbtreeid=1001&searchScope=1&currentnum=2&newskeycode2=x">下一页</a>共有 2 页 当前第 1 页</body></html>`);
        }
        if (page === '2') {
          return load('<html><body><ul><li><a class="col-sm-10" href="info/1055/1020.htm">物理学院李明获得重要教学成果</a></li></ul>共有 2 页 当前第 2 页</body></html>');
        }
      }
      if (u === page2Article) {
        return load('<html><body><div class="v_news_content"><p>化学学院李明获得教学奖。</p><p>物理学院王强在李明教授指导下发表论文。</p><p>2026年12月2日，物理学院李明指导学生完成科研项目。</p></div></body></html>');
      }
      const article = u.match(/\/info\/1055\/(10\d\d)\.htm$/);
      if (article) {
        return load(`<html><body><div class="v_news_content"><p>2026年12月1日，物理学院李明在研究中取得第${article[1]}项成果。</p><p>化学学院李明获得教学奖。</p></div></body></html>`);
      }
      throw Error(`unexpected ${u}`);
    },
  });
  for (const article of page1Articles) assert.ok(loads.includes(article), article);
  assert.ok(loads.includes(page2Article));
  assert.ok(!loads.includes(knownUrl));
  const texts = result.evidence.map(entry => entry.text);
  assert.ok(texts.includes('此前报道记录'));
  assert.ok(texts.some(text => text.includes('物理学院李明在研究中取得第1019项成果。')));
  assert.ok(result.evidence.some(entry => entry.sources.some(source => source.url === page2Article) && entry.text.includes('物理学院李明指导学生完成科研项目。')));
  assert.ok(!texts.some(text => text.includes('化学学院')));
  assert.ok(!texts.some(text => text.includes('王强')));
  assert.equal(result.evidence.filter(entry => entry.sources.some(source => source.url === page2Article)).length, 1);
});

test('新闻句子需有单位或项目锚点归属，不能只凭同名', () => {
  const $ = load('<div class="v_news_content"><p>物理学院王强在李明教授指导下发表论文。化学学院李明获得教学奖。物理学院李明发表论文。</p></div>');
  assert.deepEqual(newsFacts($, '李明', ['物理学院'], []), ['物理学院李明发表论文。']);
});

test('同一 DOI 的不同论文写法合并，不同 DOI 同名论文不合并，保留 publication_id', () => {
  const first = fact('论文 (2025) Long-range order in thermal oscillator networks · Nature Physics · DOI: 10.1038/s41567-025-01234-5');
  const copy = fact('Zhang, Y. (2025). Long-range order in thermal oscillator networks. Nature Physics. doi:10.1038/S41567-025-01234-5', 'https://other.example.org/2');
  copy.publication_id = 'p-1';
  const other = fact('论文 (2025) Long-range order in thermal oscillator networks · Nature Physics · DOI: 10.1038/s41567-025-99999-9', 'https://other.example.org/3');
  const merged = mergeEvidence([first, copy, other]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].sources.length, 2);
  assert.equal(merged[0].publication_id, 'p-1');
  assert.equal(merged[1].sources.length, 1);
});
