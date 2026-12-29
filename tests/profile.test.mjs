import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { enrich, discover } from '../scripts/collectors/profile.mjs';
import { clean, hash } from '../scripts/lib/web.mjs';

const loadHtml = (html, url) => load(html, { baseURI: url });
const visibleClean = (html, url) => {
  const $ = loadHtml(html, url);
  $('span[_tsites_encrypt_field]').remove();
  return clean($);
};

function pageFromMap(map) {
  return async url => {
    const html = typeof map === 'function' ? map(url) : map[url];
    if (!html) throw new Error(`unexpected page ${url}`);
    return loadHtml(html, url);
  };
}

const xiaojunbinUrl = 'https://faculty.ustc.edu.cn/xiaojunbin/zh_CN/index.htm';
const xiaojunbinFixture = `<!doctype html><html><head>
<title>中国科学技术大学 肖俊斌--中文主页--首页</title>
<meta name="keywords" content="肖俊斌,中国科学技术大学">
</head><body>
<div class="nav"><a href="/xiaojunbin/zh_CN/zdylm/1030628/list/index.htm">招生信息</a><a href="https://scholar.google.com/citations?user=wrong">导航中的学术链接</a></div>
<div class="main clearfix">
  <div class="main-left">
    <div class="field">
      <div class="xx_p">博士生导师</div>
      <div class="xx_p">硕士生导师</div>
      <div class="xx_p">教师姓名：肖俊斌</div>
      <div class="xx_p">教师英文名称：Junbin Xiao</div>
      <div class="xx_p">电子邮箱：<span _tsites_encrypt_field="_tsites_encrypt_field" id="_tsites_encryp_tsteacher_tsemail" style="display:none;">5bf565b4f2ba1bb17a005a4daf22f5d595a92dc6d97ce4991af243bdca4399695ed3e3f0ac82f669c3ad276e9d2fd236ef7985de61d527214e576689048ce138dde95e376665f62e9bd9aacac840e22325bdb23cefc4ba0b7c7af6e7018be67decfa8b4434ef8a067ba409c72bce5e114160a3cd740cef7d8bed5c1648e2fe62</span></div>
      <div class="xx_p">学历：博士研究生毕业</div>
      <div class="xx_p">办公地点：中国科学技术大学高新校区1号学科楼A438</div>
      <div class="xx_p">学位：哲学博士学位</div>
      <div class="xx_p">职称：特任教授</div>
      <div class="xx_p">毕业院校：新加坡国立大学</div>
      <div class="xx_p">所属院系：信息科学技术学院</div>
      <div class="xx_p">学科：计算机科学与技术&nbsp;&nbsp;&nbsp;&nbsp;信息与通信工程</div>
    </div>
  </div>
  <div class="main-right">
    <div class="box-2">
      <div class="index-title">个人简介</div>
      <div class="text">
        <p><strong>肖俊斌</strong>，现任中国科学技术大学信息科学技术学院特任教授，博士生导师，国家优秀青年科学基金项目（海外）获得者。2023年博士毕业于新加坡国立大学计算机科学系（NExT++实验室），师从<a href="https://www.chuatatseng.com">蔡达成教授</a>，合作导师<a href="https://www.comp.nus.edu.sg/~ayao/">Angela Yao教授</a>。</p>
        <p><strong>研究：</strong>围绕视频多模态智能开展多模态大模型基础研究（可靠性、可行性、高效性）。</p>
        <p><strong>招生：</strong>依托中科大信息科学技术学院6系招生，通常每年有1个博士生指标（直博or校内硕博），3个保研和1个统考硕士指标。欢迎对计算机视觉与多模态人工智能、具身交互智能、视频理解与分析等方向感兴趣的同学联系。</p>
        <p>最终录取同学需通过<a href="https://ustc.fmclab.cn/home/">未来媒体计算实验室</a>统一考核。论文详见<a href="https://scholar.google.com/citations?user=3pxbyHYAAAAJ&amp;hl=zh-CN">谷歌学术主页</a>，代码见<a href="https://github.com/huangyn">GitHub 主页</a>，个人主页见 https://xiaojunbin.github.io 。</p>
      </div>
    </div>
    <div class="box-2">
      <div class="index-title">教育经历</div>
      <div class="text"><p><span>[1]&nbsp;2011——2015</span><br/><span>四川大学&nbsp;&gt;&nbsp;计算机科学与技术&nbsp;&gt;&nbsp;工学学士学位&nbsp;&gt;&nbsp;本科</span></p>
      <p><span>[2]&nbsp;2015——2018</span><br/><span>中国科学院计算技术研究所&nbsp;&gt;&nbsp;计算机应用技术&nbsp;&gt;&nbsp;学术硕士&nbsp;&gt;&nbsp;硕士研究生</span></p>
      <p><span>[3]&nbsp;2018——2023</span><br/><span>新加坡国立大学&nbsp;&gt;&nbsp;计算机科学&nbsp;&gt;&nbsp;哲学博士学位&nbsp;&gt;&nbsp;博士研究生毕业</span></p></div>
    </div>
    <div class="box-2">
      <div class="index-title">工作经历</div>
      <div class="text"><p><span style="color:#039">[1]&nbsp;2023-2026</span><br/><span>新加坡国立大学&nbsp;&gt;&nbsp;计算机科学系&nbsp;&gt;&nbsp;博士后研究员</span></p>
      <p><span style="color:#039">[2]&nbsp;2026-至今</span><br/><span>中国科学技术大学&nbsp;&gt;&nbsp;信息科学技术学院&nbsp;&gt;&nbsp;特任教授（博导）</span></p></div>
    </div>
    <div class="box-2">
      <div class="index-title">研究方向</div>
      <div class="text"><p><a href="/xiaojunbin/zh_CN/yjfx/1030624/content/8190.htm#yjfx">（1）第一视角具身交互</a></p><p><a href="/xiaojunbin/zh_CN/yjfx/1030624/content/8191.htm#yjfx">（2）可信多模态智能</a></p><p><a href="/xiaojunbin/zh_CN/yjfx/1030624/content/8192.htm#yjfx">（3）跨模态视频理解与分析</a></p></div>
    </div>
    <div class="box-2">
      <div class="index-title">团队成员</div>
      <div class="text"><p>暂无内容</p></div>
    </div>
  </div>
</div>
</body></html>`;

const collegeUrl = 'https://cs.ustc.edu.cn/2020/0806/c23235a460096/page.htm';
const collegeFixture = `<!doctype html><html><head>
<title>李向阳</title>
<meta name="keywords" content="计算机科学与技术学院">
</head><body>
<div class="nav"><a href="/main.htm">首页</a><a href="/js_23235/list.htm">教授</a></div>
<div class="article">
  <h1 class="arti_title">李向阳</h1>
  <div class="entry"><div class="read"><div class="wp_articlecontent">
    <p>电话：（0551）63600107</p>
    <p>电话：13800138000</p>
    <p>手机：13900139000</p>
    <p>E- Mail： xiangyangli@ustc.edu.cn</p>
    <p>个人主页：<a href="http://staff.ustc.edu.cn/~xiangyangli/">http://staff.ustc.edu.cn/~xiangyangli/</a></p>
    <p>办公地址：高新校区信智楼B808</p>
    <p>主要研究方向：工业智能，智能物联网，量子计算，行业大模型，数据可信空间，安全与隐私，计算经济学</p>
    <p>李向阳（英文用名Xiang-Yang Li），中国科学技术大学计算机科学与技术学院教授、博士生导师、新创讲席教授。现任中国科大信息与智能学部执行部长，计算机科学与技术学院执行院长，软件学院执行院长，安徽省工业互联网智能软件与理论实验室主任，中国科大-蔚来联合实验室主任，中国科大-阿里联合实验室主任，中国科大-华为鲲鹏昇腾中心主任。</p>
    <p>由于在智能物联网和移动计算的设计、优化、系统实现方面的贡献，获ACM Fellow、IEEE Fellow和ACM杰出科学家（ACM Distinguished Scientist）称号。获批国家特聘专家，国家自然科学基金杰出青年基金获得者，国家重点研发计划物联网安全项目首席科学家。带领下一代移动计算与数据创新团队（LINKE）入选第一批全国高校黄大年式教师团队。</p>
    <p>1995年获得清华大学计算机科学和工商管理双学士学位，1999年获得美国伊利诺伊大学厄巴纳-香槟分校硕士学位，2001年获得该校博士学位。曾任美国伊利诺伊理工大学计算机科学系助理教授、副教授、教授，清华大学EMC讲席教授，微软亚洲研究院访问教授。</p>
    <p>获奖情况：</p>
    <p>1. 教育部自然科学一等奖（2025）</p>
    <p>2. 安徽省科技进步一等奖（2025）</p>
    <p>3. ACM Fellow (会士) (2019)</p>
    <p>十篇代表性论著：</p>
    <p>1. Xiang-Yang Li; Mu Yuan, PacketGame: Multi-Stream Packet Gating for Concurrent Video Inference at Scale, ACM SIGCOMM 2023.</p>
    <p>2. Mu Yuan; Xiang-Yang Li, InFi: end-to-end learnable input filter for mobile-centric inference, ACM MobiCom, 2022.</p>
  </div></div></div>
</div>
</body></html>`;

const personalUrl = 'http://staff.ustc.edu.cn/~xiangyangli/';
const personalFixture = `<!doctype html><html><head><title>Xiang-Yang Li</title></head><body>
<div id="page">
  <h1>Xiang-Yang Li</h1>
  <p>Professor at USTC. Email: xiangyangli@ustc.edu.cn</p>
  <a href="research.html">Research</a>
  <a href="http://scholar.google.com/citations?user=JURtNb0AAAAJ&amp;hl=en">Google Scholar</a>
  <a href="https://github.com/xiangyangli">GitHub</a>
  <a href="https://xiangyangli.github.io/">My Homepage</a>
  <a href="https://example.org/advisor">Advisor Friend</a>
  <a href="https://team.ustc.edu.cn/linke/zh_CN/index.htm">课题组主页</a>
  <a href="https://missing.example.org/lab">访问失败实验室</a>
</div>
</body></html>`;

const discoverTargets = {
  'http://staff.ustc.edu.cn/~xiangyangli/': personalFixture,
  'https://xiangyangli.github.io/': `<!doctype html><html><head><title>Xiang-Yang Li's Homepage</title></head><body><main><h1>Xiang-Yang Li</h1><p>I am a professor at USTC working on IoT, wireless networks and data privacy.</p><a href="https://dblp.org/pid/12/345.html">DBLP</a></main></body></html>`,
  'https://github.com/xiangyangli': `<!doctype html><html><body><main><h1>xiangyangli (Xiang-Yang Li)</h1><p>Professor at USTC, research in mobile computing and IoT security.</p></main></body></html>`,
  'https://team.ustc.edu.cn/linke/zh_CN/index.htm': `<!doctype html><html><head><title>LINKE 课题组</title></head><body><main><h1>下一代移动计算与数据创新团队</h1><p>课题组负责人：李向阳 教授。邮箱：linke@ustc.edu.cn</p><p>课题组欢迎优秀本科生进组读研。</p></main></body></html>`,
  'http://scholar.google.com/citations?user=JURtNb0AAAAJ&hl=en': `<!doctype html><html><body><main><h1>Xiang-Yang Li - Google Scholar</h1><p>Professor, University of Science and Technology of China. Cited by 30000. Verified email at ustc.edu.cn</p></main></body></html>`,
};

function facultyRow(name = '肖俊斌', url = xiaojunbinUrl, id = 's0123456789abcdef') {
  return {
    name,
    source: { id, url, kind: 'faculty', title: name, fetched_at: '2026-01-01T00:00:00.000Z', content_hash: 'a'.repeat(64) },
    anchors: ['dslx:1000', url],
  };
}

test('faculty enrichment keeps identity and source id, extracts facts, links and fulltext hash', async () => {
  const row = facultyRow();
  const out = await enrich(row, {
    page: pageFromMap({ [xiaojunbinUrl]: xiaojunbinFixture }),
  });

  assert.equal(out.name, '肖俊斌');
  assert.deepEqual(out.anchors, row.anchors);
  assert.equal(out.source.id, 's0123456789abcdef');
  assert.equal(out.source.url, xiaojunbinUrl);
  assert.equal(out.source.kind, 'faculty');
  assert.equal(out.source.fulltext, true);
  assert.match(out.source.content_hash, /^[0-9a-f]{64}$/);
  assert.equal(out.source.content_hash, hash(visibleClean(xiaojunbinFixture, xiaojunbinUrl)));

  const facts = out.source.facts;
  assert.ok(facts.names.includes('肖俊斌'));
  assert.ok(facts.names.includes('Junbin Xiao'));
  assert.deepEqual(facts.units, ['信息科学技术学院']);
  assert.deepEqual(facts.disciplines, ['计算机科学与技术', '信息与通信工程']);
  assert.deepEqual(facts.directions, ['第一视角具身交互', '可信多模态智能', '跨模态视频理解与分析']);
  assert.ok(facts.titles.includes('特任教授'));
  assert.ok(facts.roles.includes('博士生导师'));
  assert.ok(facts.roles.includes('硕士生导师'));
  // Hidden anti-spam ciphertext is never decoded and never enters facts or body text.
  assert.equal(facts.emails, undefined);
  assert.ok(!JSON.stringify(out.source).includes('5bf565b4'));
  assert.deepEqual(facts.offices, ['中国科学技术大学高新校区1号学科楼A438']);
  assert.equal(facts.education.length, 3);
  assert.ok(facts.education[2].includes('新加坡国立大学'));
  assert.equal(facts.experience.length, 2);
  assert.ok(facts.experience.some(item => item.includes('博士后研究员')));
  assert.ok(facts.recruitment.some(item => item.includes('博士生指标')));
  assert.ok(facts.recruitment.some(item => item.includes('3个保研')));
  assert.ok(facts.groups.includes('未来媒体计算实验室'));
  assert.ok(facts.ids.includes('dslx:1000'));
  assert.ok(facts.ids.includes('scholar:3pxbyHYAAAAJ'));
  assert.ok(facts.ids.includes('github:huangyn'));

  const links = out.source.links;
  assert.deepEqual(
    links.map(link => [link.kind, link.url]),
    [
      ['lab', 'https://ustc.fmclab.cn/home/'],
      ['academic', 'https://scholar.google.com/citations?user=3pxbyHYAAAAJ&hl=zh-CN'],
      ['personal', 'https://github.com/huangyn'],
      ['personal', 'https://xiaojunbin.github.io/'],
    ],
  );
  // Advisor homepages linked in the bio are not the teacher's own entries.
  assert.ok(!links.some(link => /chuatatseng|comp\.nus\.edu\.sg/.test(link.url)));
});

test('college detail enrichment extracts contact, directions, titles, roles and honors without paper noise', async () => {
  const row = {
    name: '李向阳',
    source: { id: 'scollege000000001', url: collegeUrl, kind: 'college', title: '李向阳' },
    anchors: [collegeUrl],
  };
  const out = await enrich(row, { page: pageFromMap({ [collegeUrl]: collegeFixture }) });
  assert.equal(out.source.id, row.source.id);
  assert.equal(out.source.url, collegeUrl);
  assert.equal(out.source.fulltext, true);

  const facts = out.source.facts;
  assert.ok(facts.names.includes('李向阳'));
  assert.ok(facts.names.includes('Xiang-Yang Li'));
  assert.deepEqual(facts.units, ['计算机科学与技术学院']);
  assert.deepEqual(facts.emails, ['xiangyangli@ustc.edu.cn']);
  assert.deepEqual(facts.phones, ['（0551）63600107']);
  assert.ok(!facts.phones.some(phone => /13800138000|13900139000/.test(phone)));
  assert.deepEqual(facts.offices, ['高新校区信智楼B808']);
  assert.deepEqual(facts.directions, ['工业智能', '智能物联网', '量子计算', '行业大模型', '数据可信空间', '安全与隐私', '计算经济学']);
  assert.ok(facts.titles.includes('教授'));
  assert.ok(facts.titles.includes('新创讲席教授'));
  assert.deepEqual(facts.roles, ['博士生导师']);
  assert.ok(facts.experience.some(item => item.includes('计算机科学与技术学院执行院长')));
  assert.ok(facts.education.some(item => item.includes('清华大学')));
  assert.ok(facts.education.some(item => item.includes('博士学位')));
  assert.ok(facts.experience.some(item => item.includes('伊利诺伊理工大学')));
  assert.ok(facts.honors.some(item => item.includes('教育部自然科学一等奖')));
  assert.ok(facts.honors.some(item => item.includes('ACM Fellow')));
  assert.ok(!facts.honors.some(item => /PacketGame|InFi|十篇/.test(item)));
  assert.ok(facts.groups.includes('下一代移动计算与数据创新团队'));

  assert.deepEqual(out.source.links, [
    { kind: 'personal', title: '个人主页', url: 'http://staff.ustc.edu.cn/~xiangyangli/' },
  ]);
});

test('faculty page name mismatch leaves the row untouched', async () => {
  const row = facultyRow('另一位老师');
  const out = await enrich(row, { page: pageFromMap({ [xiaojunbinUrl]: xiaojunbinFixture }) });
  assert.deepEqual(out, row);
});

test('enrich supplements existing source facts and links, filters old invalid units and keeps rest of source', async () => {
  const row = facultyRow();
  row.source.facts = {
    names: ['肖俊斌'],
    units: ['旧单位（无效）', '信息科学技术学院'],
    roles: ['硕士生导师'],
    ids: ['faculty:1000'],
    offices: ['原办公地点'],
  };
  row.source.links = [{ kind: 'personal', title: '原个人主页', url: 'https://xiaojunbin.github.io/' }];
  const out = await enrich(row, {
    page: pageFromMap({ [xiaojunbinUrl]: xiaojunbinFixture }),
  });
  assert.equal(out.source.id, row.source.id);
  assert.deepEqual(out.source.facts.units, ['信息科学技术学院']);
  assert.ok(out.source.facts.ids.includes('faculty:1000'));
  assert.ok(out.source.facts.ids.includes('scholar:3pxbyHYAAAAJ'));
  assert.ok(out.source.facts.roles.includes('硕士生导师'));
  assert.ok(out.source.facts.roles.includes('博士生导师'));
  assert.ok(out.source.facts.offices.includes('原办公地点'));
  assert.equal(out.source.links[0].title, '原个人主页');
  assert.equal(out.source.links.filter(link => link.url === 'https://xiaojunbin.github.io/').length, 1);
});

test('enrich ignores non-research source kinds and page fetch failures set error status', async () => {
  const admissions = {
    name: '肖俊斌',
    source: { id: 'sadm', url: 'https://dslx.ustc.edu.cn/?menu=expert_paper&expertid=1000', kind: 'admissions', title: '招生' },
    anchors: ['dslx:1000'],
  };
  assert.deepEqual(await enrich(admissions, { page: pageFromMap({}) }), admissions);

  const row = facultyRow();
  const out = await enrich(row, {
    page: async () => {
      throw new Error('network down');
    },
  });
  assert.equal(out.source.id, row.source.id);
  assert.equal(out.source.status, 'error');
  assert.equal(out.name, row.name);
  assert.deepEqual(out.anchors, row.anchors);
});

test('discover follows personal homepage entries into extra sourced rows, skipping self, advisors and failures', async () => {
  const row = {
    name: '李向阳',
    source: { id: 'spersonal00000001', url: personalUrl, kind: 'personal', title: '个人主页', fulltext: true },
    anchors: [personalUrl],
  };
  const rows = await discover(row, { page: pageFromMap(discoverTargets) });
  const summary = rows.map(item => [item.source.kind, item.source.url, item.anchors[0]]);
  assert.deepEqual(summary, [
    ['personal', 'https://github.com/xiangyangli', 'https://github.com/xiangyangli'],
    ['personal', 'https://xiangyangli.github.io/', 'https://xiangyangli.github.io'],
    ['lab', 'https://team.ustc.edu.cn/linke/zh_CN/index.htm', 'https://team.ustc.edu.cn/linke/zh_CN/index.htm'],
    ['academic', 'http://scholar.google.com/citations?user=JURtNb0AAAAJ&hl=en', 'https://scholar.google.com/citations?user=JURtNb0AAAAJ'],
  ]);
  for (const item of rows) {
    assert.equal(item.name, '李向阳');
    assert.equal(item.source.fulltext, true);
    assert.match(item.source.id, /^s[0-9a-f]{16}$/);
    assert.match(item.source.content_hash, /^[0-9a-f]{64}$/);
    assert.ok(item.source.content_hash === hash(visibleClean(discoverTargets[item.source.url], item.source.url)));
  }
  const lab = rows.find(item => item.source.kind === 'lab');
  assert.deepEqual(lab.source.facts.emails, ['linke@ustc.edu.cn']);
  assert.ok(lab.source.facts.recruitment.some(text => text.includes('本科生')));
  assert.equal(lab.source.facts.undergraduate, '课题组欢迎优秀本科生进组读研。');
  const ghPages = rows.find(item => item.source.url === 'https://xiangyangli.github.io/');
  assert.ok(ghPages.source.facts.ids.includes('dblp:12/345'));
});
