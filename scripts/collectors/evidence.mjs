import {absolute, page} from '../lib/web.mjs';
import {pageKey} from '../../site/assets/catalog.mjs';

const tidy = text => String(text ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
const norm = text => tidy(text).toLowerCase().replace(/[\s，,。；;：:、.]/g, '');
const letters = text => (String(text).match(/\p{L}/gu) ?? []).length;
const member = (text, name) => String(text).replace(/\s/g, '').includes(String(name).replace(/\s/g, ''));
const escapeRegExp = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const GENERIC_UNITS = new Set([
  '中国科学技术大学', '中国科大', '中国科学院', '国科大', '中国科学院大学', 'USTC',
  'University of Science and Technology of China',
]);

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(?<!\d)(?:1[3-9]\d{9}|0\d{2,3}[-\s]?\d{7,8}|\+?86[-\s]?1[3-9]\d{9})(?!\d)/;
const ID_RE = /(?<!\d)\d{17}[\dXx](?!\d)/;
const PRIVACY_RE = /出生(?:年月|日期|年份|于)?|年龄\s*[:：]|身份证|护照号|家庭住址|现住址|住宅地址|微信号?|QQ号?|政治面貌|婚姻状况|健康状况|(?:中共)?党员|籍贯\s*[:：]|性别\s*[:：]|民族\s*[:：]|联系电话|办公电话|个人电话|手机号|手机\s*[:：]|电话\s*[:：]|传真\s*[:：]|(?:通讯|联系|办公|学校|学院|单位)?地址\s*[:：]|邮编|邮政编码|联系方式|联系信息|电子邮箱|邮箱\s*[:：]|e-?mail|email\s*[:：]|phone\s*[:：]|tel\s*[:：]|fax\s*[:：]/i;
const TEMPLATE_RE = /版权所有|Copyright|All Rights Reserved|ICP备|ICP证|公网安备|技术支持|主办\s*[:：]|承办\s*[:：]|主办单位|承办单位|浏览次数|访问次数|浏览量|访问量|点击(?:量|次数)|总访问|今日访问|当前位置|您的位置|返回顶部|打印本页|关闭窗口|分享到|扫一扫|二维码|友情链接|快速链接|相关链接|相关教师|相关新闻|相关资讯|相关推荐|相关阅读|相关文章|推荐阅读|热门文章|最新文章|其他教师|站内搜索|网站地图|管理员登录|后台管理|隐私政策|用户协议|免责声明|关于我们|联系(?:我们|邮箱)|网站声明|网站建设|校内网|VPN|邮箱系统|校园地图|无障碍|长者模式|繁体|手机版|云平台|Cookie|JavaScript|验证码|安全验证|请输入|请选择|暂无(?:内容|数据|信息)|未找到|加载中|请稍候|责任编辑|供稿|审核\s*[:：]|来源\s*[:：]|发布(?:时间|日期)?\s*[:：]|更新时间|阅读量|字体大小|字号\s*[:：]|收藏(?:本页)?|上一篇|下一篇|更多\s*>>|查看更多|点击查看|返回列表|返回首页|欢迎(?:报考|加入|申请|咨询)|招生简章|报考指南|未来几年|我们正站|期待与|将自主|示意图/i;
const NAV_EXACT = /^(?:首页|home|english|中文|简体|繁体|登录|注册|搜索|更多|更多\s*>>|查看更多|返回|返回顶部|关闭|打印|分享|收藏|上一页|下一页|尾页|末页|导航|网站导航|menu|search|login|contact|about|index|main|skip to content|english version|中文版|英文版|首页\s*[>»].*)$/i;
const HEADING = /^(?:个人简介|个人介绍|教师简介|简介|个人简历|教育经历|学习经历|工作经历|工作简历|任职经历|任职履历|学术服务|社会兼职|学术兼职|主要兼职|研究方向|研究领域|研究兴趣|科研项目|科研项目及成果|论文|发表论文|代表性论文|代表性论著|著作|专利|获奖信息|获奖情况|荣誉奖励|荣誉与奖励|奖励|教学|教学信息|教学成果|课程|招生|招生信息|招生简章|团队成员|团队介绍|研究团队|课题组|基本信息|个人信息|联系方式|联系信息|其他联系方式|学术交流|学术活动|学术任职|学术成果|研究成果|主要成果|教育背景|工作履历|个人资料|学院概况|学校概况|机构设置|院系设置|师资队伍|人才培养|教育教学|科学研究|招生就业|党建工作|党的建设|学生工作|合作交流|国际交流|社会服务|校友之家|信息公开|新闻动态|通知公告|学术活动|校园生活|人才招聘|校园风光|专题网站|常用链接|快捷通道)$/;
const NAV_TERMS = /首页|学院概况|学校概况|机构设置|院系设置|师资队伍|人才培养|教育教学|科学研究|招生就业|招生信息|党建工作|党的建设|学生工作|合作交流|国际交流|社会服务|校友之家|信息公开|新闻动态|通知公告|学术活动|校园生活|人才招聘|校园风光|专题网站|友情链接/;

const categories = [
  ['学生指导', /指导.{0,15}(?:学生|本科|硕士|博士|研究生|团队|论文|竞赛)|指导教师|学生竞赛|指导.{0,10}获/],
  ['学术服务', /学术服务|学术兼职|社会兼职|主要兼职|审稿人?|同行评议|同行评审|编委|编委会|副主编|主编|副编辑|客座编辑|编辑委员会|程序委员会|会议主席|分会主席|大会主席|学术委员|学会.{0,12}(?:理事|委员|会员|主席|副理事长|常务理事|监事)|理事|评审专家|评委|仲裁|评审人|organizing committee|program committee|steering committee|associate editor|guest editor|editorial board|reviewer|\beditor\b/i],
  ['任职履历', /工作经历|教育经历|学习经历|任职经历|工作简历|工作履历|履历|曾任|现任|历任|就职|入职|工作于|任教|曾于|现任于|担任.{0,20}(?:教授|副教授|讲师|研究员|副研究员|助理教授|博士后|主任|副主任|院长|副院长|所长|副所长|校长|副校长|书记|副书记|系主任|部长|处长|主席)|(?:^|[,，。；;])\s*(?:曾|现)?任.{0,15}(?:教授|副教授|讲师|研究员|副研究员|助理教授|博士后|主任|副主任|院长|副院长|所长|副所长|校长|副校长|书记|副书记|系主任|部长|处长|主席|理事|委员)|(?:19|20)\d{2}\s*[年.\-/].{0,40}(?:任|工作|毕业|获.{0,10}学位|就读|进入|加入|学习|博士后|教授|副教授|研究员|讲师|助教|访问学者)/],
  ['课程教学', /课程|教学|开课|主讲|授课|讲授|教材|教改|teaching|course/i],
  ['项目与应用', /基金|项目|系统建设|投入使用|部署|研制|专利|课题|grant/i],
  ['成果与奖励', /论文|发表|出版|专著|奖|荣誉|获得.{0,8}奖|获奖|荣获|\(20\d\d\)|publication|paper|journal|conference|arxiv|\bdoi\b/i],
  ['研究工作', /研究|方向|领域|科研|实验|探测|理论|方法|算法/i],
];

const hostAllowed = url => /(?:^|\.)(?:ustc\.edu\.cn|ucas\.ac\.cn|ucas\.edu\.cn|cas\.cn|ac\.cn)$|\.github\.io$/.test(new URL(url).hostname);
const profilePath = /\/(?:page\.htm|[^/]+\/(?:zh_CN|en)\/index\.htm|~[^/]+\/?)$/i;
const topic = /论文|科研|科研项目|研究成果|研究方向|研究领域|研究兴趣|研究内容|研究组|科研团队|教学|授课|课程|获奖|荣誉|学生指导|招生|学术服务|学术兼职|社会兼职|学术交流|学术活动|工作经历|教育经历|任职经历|工作履历|教育背景|任职履历|履历|出版|专著|专利|团队成员|团队介绍|研究团队|课题组|CV|publications?|papers?|research|teaching|projects?|awards?|courses?|service|education|experience|biography|group|members?|talks?/i;
const newsTopic = /科研|研究|论文|成果|进展|学术|教学|课程|讲授|授课|开课|获奖|荣获|获.{0,6}奖|获得|获评|入选|当选|牵头|主持|竞赛|突破|发现|实验|探测|巡天|创新|团队|项目|基金|出版|专著|专利|会议|论坛|报告|讲座|院士|人才|培养|学生|指导|招生|平台|装置|任职|履历|审稿|编委|学会|理事|服务/;

const NAME_CONT = '(?=$|[\\s，,。；;：:、（）()·！？!?]|教授|副教授|特任教授|讲席教授|研究员|副研究员|院士|老师|博士|校长|副校长|院长|副院长|主任|副主任|所长|副所长|书记|副书记|团队|等|同志|先生|女士|与|和|及|在|是|为|于|曾|任|担任|获|获评|获批|受聘|被聘|聘为|获聘|晋升|将|已|的|指导|发表|主持|领导|带领|牵头|负责|参与|承担|完成|取得|开展|从事|创建|建立|组建|当选|入选|荣获|应邀|出席|作|做|讲|说|表示|指出|介绍|认为|提出|获得|开发|研制|设计|先后|长期|一直|主要|多次|致力|专注|独立|合作|联合|共同|被|现任|曾任)';

function hasName(text, name) {
  const compact = String(text).replace(/\s/g, '');
  const target = String(name ?? '').replace(/\s/g, '');
  if (!target) return false;
  const follow = new RegExp(NAME_CONT);
  let index = compact.indexOf(target);
  while (index >= 0) {
    const rest = compact.slice(index + target.length);
    if (!/^[\u4e00-\u9fff]/.test(rest) || follow.test(rest)) return true;
    index = compact.indexOf(target, index + 1);
  }
  return false;
}

function attributed(sentence, name, units, anchors) {
  const compact = String(sentence).replace(/\s/g, '');
  const target = String(name ?? '').replace(/\s/g, '');
  if (!target || !compact.includes(target)) return false;
  const n = escapeRegExp(target);
  const roles = '(?:教授|副教授|特任教授|讲席教授|研究员|副研究员|院士|老师|博士|同志|校长|副校长|院长|副院长|主任|副主任|所长|副所长|书记|副书记|首席科学家|团队负责人)?';
  for (const raw of units ?? []) {
    const unit = String(raw ?? '').replace(/\s/g, '');
    if (!unit) continue;
    const u = escapeRegExp(unit);
    const patterns = [
      new RegExp(u + roles + n + NAME_CONT),
      new RegExp(n + roles + '[,，、]?' + u),
      new RegExp(n + roles + '在' + u),
      new RegExp(n + '\\(' + u + '\\)'),
      new RegExp(u + '的' + roles + n + NAME_CONT),
      new RegExp('在' + u + '(?:工作|任教|任职|就读|学习|攻读|担任)?(?:的)?' + roles + n + NAME_CONT),
    ];
    if (patterns.some(pattern => pattern.test(compact))) return true;
    const at = compact.indexOf(target);
    if (at >= 0) {
      const tail = compact.slice(at + target.length);
      if (tail.startsWith(`(${unit})`) || tail.startsWith(`（${unit}）`)) return true;
    }
  }
  for (const raw of anchors ?? []) {
    const anchor = String(raw ?? '').replace(/\s/g, '');
    if (!anchor) continue;
    if (compact.includes(`“${anchor}”号`) && compact.includes(`${target}院士`) && /领导|首席科学家|负责人/.test(compact)) return true;
    const at = compact.indexOf(anchor);
    const nameAt = compact.indexOf(target);
    if (at >= 0 && nameAt >= 0 && Math.abs(nameAt - at) <= 24 && new RegExp(n + '(?:院士|教授|研究员|首席科学家|负责人|领导)').test(compact) && /领导|首席科学家|负责人|带领|牵头|主持/.test(compact)) return true;
  }
  return false;
}

function looksLikeMenu(line) {
  if (/[|｜]/.test(line) && line.split(/[|｜]/).length >= 3 && !/[。；;]/.test(line)) return true;
  if (/[>»]/.test(line) && line.split(/[>»]/).length >= 2 && !/[。；;]/.test(line)) return true;
  const hits = (line.match(new RegExp(NAV_TERMS.source, 'g')) ?? []).length;
  if (hits >= 3 && !/[。；;]/.test(line)) return true;
  const tokens = line.split(/\s+/).filter(Boolean);
  if (tokens.length >= 4 && !/[。；;，,]/.test(line) && tokens.every(token => NAV_TERMS.test(token) || HEADING.test(token.replace(/[：:]\s*$/, '')) || /^(?:首页|home|about|contact|login|search|menu|news|events|research|teaching|admissions)$/i.test(token))) return true;
  return false;
}

function isNoise(text) {
  const line = tidy(text);
  if (!line) return true;
  if (letters(line) < 2) return true;
  const compact=line.replace(/\s/g,'');
  if (/^(?:姓名|职称\(职级\)|学历\/学位|基本情况|主要研究方向|教育和工作经历|代表性研究成果|简历|近几年代表论著|中文主页|其他栏目|语种|个人主页|办公室|电子邮件|邮箱|discipline|bydepartment|byname|faculty&research|readon|recent|filter|all|selectedpapers|viewallpublications→?)[:：]?$/i.test(compact))return true;
  if (/办公地点|办公室[:：]|开通时间|\d{4}年\d{1,2}月生|(?:个人主页|中文版|英文版|englishversion):https?:|^(?:我的个人主页|这里是.*老师的主页|Itishomepageof)|^\d{4}·[a-z]+$/i.test(compact))return true;
  if (!/[\p{L}\p{N}]/u.test(line)) return true;
  if (EMAIL_RE.test(line) || PHONE_RE.test(line) || ID_RE.test(line)) return true;
  if (PRIVACY_RE.test(line) || TEMPLATE_RE.test(line)) return true;
  if (NAV_EXACT.test(line) || /^(?:首页|当前位置|您的位置)\s*[>»]/.test(line)) return true;
  if (HEADING.test(line.replace(/[：:]\s*$/, ''))) return true;
  if (looksLikeMenu(line)) return true;
  if (/^[\d\s.,，。；;：:\-—/()（）]+$/.test(line)) return true;
  if (/^(?:https?:\/\/|www\.)\S+$/i.test(line)) return true;
  if (/已撤回|撤稿|撤回声明|撤回公告|撤销(?:论文|成果|奖项|称号|资格)|被撤销|retracted|retraction notice/i.test(line)) return true;
  return false;
}

function extractDois(text) {
  const matches = [...String(text ?? '').matchAll(/\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/g)]
    .map(match => match[0].replace(/[.,;:。；，]+$/, ''));
  return [...new Set(matches)];
}

function extractArxiv(text) {
  return String(text ?? '').match(/arXiv\s*[:：]?\s*(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})/i)?.[1] ?? '';
}

function formatPaper(year, title, venue, doi, arxiv) {
  let cleanTitle = tidy(title).replace(/^[\s:：,，.。;；\-–—]+|[\s,，;；.。]+$/g, '');
  let cleanVenue = tidy(venue).replace(/^in\s+/i, '').replace(/^[\s:：,，.。;；\-–—]+|[\s,，;；.。]+$/g, '');
  if (doi) {
    const pattern = new RegExp(`(?:·|\\|)?\\s*(?:DOI\\s*[:：]?\\s*)?${escapeRegExp(doi)}`, 'ig');
    cleanVenue = tidy(cleanVenue.replace(pattern, ' '));
  }
  if (arxiv && /^arxiv(?:\s+preprint)?$/i.test(cleanVenue)) cleanVenue = `arXiv:${arxiv}`;
  if (!cleanTitle) return '';
  const parts = [cleanTitle];
  if (cleanVenue) parts.push(cleanVenue);
  if (doi) parts.push(`DOI: ${doi}`);
  else if (arxiv && !parts.join(' ').toLowerCase().includes(arxiv.toLowerCase())) parts.push(`arXiv:${arxiv}`);
  return `论文 (${year}) ${parts.join(' · ')}`;
}

function cleanPaperRest(rest, doi) {
  let text = String(rest ?? '');
  text = text.replace(/https?:\/\/(?:dx\.)?doi\.org\/10\.[^\s，,；;。]+/gi, ' ');
  if (doi) text = text.replace(new RegExp(`(?:DOI\\s*[:：]?\\s*|doi\\s*[:：]?\\s*)?${escapeRegExp(doi)}`, 'ig'), ' ');
  else text = text.replace(/\b(?:DOI\s*[:：]?\s*|doi\s*[:：]?\s*)?10\.\d{4,9}\/[^\s，,；;。]+/ig, ' ');
  return tidy(text).replace(/^[\s·|.,，;；:：]+|[\s·|.,，;；:：]+$/g, '');
}

function normalizePaperLine(line) {
  const text = tidy(line);
  const match = text.match(/^论文\s*\(((?:19|20)\d{2})\)\s*(.+)$/);
  if (!match) return null;
  const doi = extractDois(text)[0] ?? '';
  const arxiv = extractArxiv(text);
  const rest = cleanPaperRest(match[2], doi);
  const parts = rest.split(/\s*·\s*/).map(tidy).filter(Boolean);
  const title = parts.shift() ?? '';
  const venue = parts.join(' · ');
  return formatPaper(match[1], title, venue, doi, arxiv) || null;
}

function articlePaper($, item) {
  const text = tidy(item.text());
  const year = (tidy(item.prevAll('.year-label').first().text()).match(/(?:19|20)\d{2}/) ?? tidy(item.find('.year,.paper-year').first().text()).match(/(?:19|20)\d{2}/) ?? text.match(/\((?:19|20)\d{2}\)|(?:19|20)\d{2}/))?.[0]?.replace(/[()]/g, '');
  const title = tidy(item.find('.paper-title').first().text()) || tidy(item.find('h2,h3,h4,.title').first().text());
  const venue = tidy(item.find('.paper-meta em').first().text()) || tidy(item.find('.venue,.journal,.paper-venue').first().text());
  if (!year || !title) return '';
  const links = item.find('a[href]').toArray().map(link => $(link).attr('href') ?? '').join(' ');
  const doi = extractDois(`${text} ${links}`)[0] ?? '';
  const arxiv = extractArxiv(`${text} ${links}`);
  return formatPaper(year, title, venue, doi, arxiv);
}

function profileFacts($, root) {
  const lines = [];
  root.find('.teach_topR_qh,button,select,figcaption').remove();
  for(const el of root.find('.rightfont').toArray()){
    const row=$(el),text=tidy(row.text()).replace(/^\[\d+\]\s*/, '');
    if(/^(?:19|20)\d{2}.*(?:--|至今)/.test(text))row.text(text);
  }
  root.find('script,style,noscript,template,nav,footer,header,form,aside,iframe,[hidden],.nav,.menu,.footer,.header,.sidebar,.side-nav,.sub-nav,.breadcrumb,.position,.pagination,.pager,.share,.toolbar,.login,.searchbox,.friend,.friend-link,.links,.copyright,.site-footer,.site-header,.topbar,.top-bar').remove();
  for (const paper of root.find('article.paper,.paper-item,.publication-item').toArray()) {
    const item = $(paper);
    const line = articlePaper($, item);
    if (line) lines.push(line);
    item.remove();
  }
  root.find('br').replaceWith('\n');
  root.find('p,li,div,h2,h3,tr,section,article,dd,dt,td').append('\n');
  let teachingRole='';
  for (const raw of root.text().split(/\n|(?<=[。！？!?])/)) {
    const line = tidy(raw);
    if (!line)continue;
    if(/^.{1,50}\((?:主讲教师|助教)\):$/.test(line)){teachingRole=line;continue;}
    if(!/^(?:19|20)\d\d[春夏秋冬]/.test(line))teachingRole='';
    if (isNoise(line)) continue;
    lines.push(teachingRole?teachingRole+line:normalizePaperLine(line) ?? line);
  }
  return [...new Set(lines)];
}

function classify(text) {
  for (const [type, pattern] of categories) if (pattern.test(text)) return type;
  return '其他公开资料';
}

export function mergeEvidence(records) {
  const byFact = new Map();
  const paperTitles = new Map();
  const doiKeys = new Map();
  const keyDois = new Map();
  const paperKey = text => {
    const raw = String(text ?? '');
    let match = raw.match(/^\s*论文\s*[（(]((?:19|20)\d{2})[）)]\s*(.+)$/);
    let year;
    let rest;
    if (match) {
      year = match[1];
      rest = match[2];
    } else {
      match = raw.match(/[（(]((?:19|20)\d{2})[）)]\s*[.．。,，、:：—–-]?\s*(.+)$/);
      if (!match) return '';
      year = match[1];
      rest = match[2];
    }
    let title = rest.split(/\s*·\s*/)[0];
    if (!/^\s*论文/.test(raw)) {
      const split = title.match(/^(.{3,}?)[.．。]\s+/);
      if (split) title = split[1];
    }
    const clean = norm(title).replace(/[–—−\-]/g, '');
    if (clean.length < (/[a-z]/.test(clean) ? 16 : 10)) return '';
    return `${year}:${clean}`;
  };
  for (const record of records ?? []) {
    if (!record || typeof record.text !== 'string') continue;
    const text = record.text;
    const dois = extractDois(text);
    const doi = dois.length === 1 ? dois[0].toLowerCase() : '';
    const paper = paperKey(text);
    let key = '';
    if (doi) {
      const titleKey = paper ? paperTitles.get(paper) : undefined;
      if (doiKeys.has(doi)) key = doiKeys.get(doi);
      else if (titleKey && !(keyDois.get(titleKey)?.size)) key = titleKey;
      else key = `doi:${doi}`;
      doiKeys.set(doi, key);
      if (!keyDois.has(key)) keyDois.set(key, new Set());
      keyDois.get(key).add(doi);
    } else if (paper && paperTitles.has(paper)) {
      key = paperTitles.get(paper);
    } else if (paper) {
      key = `paper:${paper}`;
    } else {
      key = `text:${norm(text)}`;
    }
    if (paper && !paperTitles.has(paper)) paperTitles.set(paper, key);
    if (!byFact.has(key)) byFact.set(key, {type: record.type, text, sources: []});
    const item = byFact.get(key);
    if (record.publication_id && !item.publication_id) item.publication_id = record.publication_id;
    for (const source of Array.isArray(record.sources) ? record.sources : []) {
      if (!source?.url) continue;
      if (!item.sources.some(existing => pageKey(existing.url) === pageKey(source.url))) item.sources.push(source);
    }
  }
  return [...byFact.values()];
}

export function newsFacts($, name, units, anchors) {
  let content = $('.v_news_content,.wp_articlecontent').first();
  if (!content.length) content = $('article,main').first();
  if (!content.length) content = $('body');
  const paragraphs = content.find('p').toArray().map(p => tidy($(p).text())).filter(Boolean);
  if (!paragraphs.length) {
    const raw = tidy(content.text());
    if (raw) paragraphs.push(...raw.split(/\n+/).map(tidy).filter(Boolean));
  }
  const result = [];
  const seen = new Set();
  for (const paragraph of paragraphs) {
    for (const raw of paragraph.split(/(?<=[。！？!?])/)) {
      const sentence = tidy(raw);
      if (!sentence || isNoise(sentence)) continue;
      if (!hasName(sentence, name) || !attributed(sentence, name, units, anchors)) continue;
      if (seen.has(sentence)) continue;
      seen.add(sentence);
      result.push(sentence);
    }
  }
  return result;
}

function anchorMatches(anchor, url) {
  const raw = String(anchor ?? '').trim();
  if (!raw || /^[a-z0-9]+:\d+$/i.test(raw)) return false;
  let clean = raw.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();
  if (!clean) return false;
  try {
    const parsed = new URL(url);
    const target = `${parsed.hostname.replace(/^www\./i, '').toLowerCase()}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}`;
    return target === clean || target.startsWith(`${clean}/`) || clean.startsWith(`${target}/`);
  } catch {
    return false;
  }
}

function childPathAllowed(base, target) {
  const basePath = base.pathname || '/';
  const targetPath = target.pathname || '/';
  const dir = basePath.endsWith('/') ? basePath : basePath.slice(0, basePath.lastIndexOf('/') + 1);
  if (dir === '/') return base.hostname.endsWith('.github.io');
  return targetPath.startsWith(dir);
}

function nextPageUrl($, currentUrl, startUrl) {
  const current = new URL(currentUrl);
  const currentNum = Number(current.searchParams.get('currentnum') ?? current.searchParams.get('page') ?? 1);
  const links = $('a[href]').toArray().map(anchor => ({href: $(anchor).attr('href'), text: tidy($(anchor).text()), className: $(anchor).attr('class') ?? ''}));
  const next = links.find(({href, text, className}) => href && !/上一页|尾页|末页|首页|prev/i.test(`${text} ${className}`) && (/(?:下一页|下页|next\b|›|»|^>+$|^>>$)/i.test(text) || /next/i.test(className)));
  if (next) {
    const href = absolute(next.href, currentUrl);
    if (href && new URL(href).origin === current.origin) {
      const target = new URL(href);
      const rawTargetNum = target.searchParams.get('currentnum') ?? target.searchParams.get('page');
      const targetNum = rawTargetNum === null ? NaN : Number(rawTargetNum);
      if (Number.isNaN(targetNum) || targetNum > currentNum) return href;
    }
  }
  const numbered = [];
  for (const {href} of links) {
    const abs = absolute(href, currentUrl);
    if (!abs) continue;
    const u = new URL(abs);
    if (u.origin !== current.origin) continue;
    const rawNum = u.searchParams.get('currentnum') ?? u.searchParams.get('page');
    const n = rawNum === null ? NaN : Number(rawNum);
    if (Number.isFinite(n) && n > currentNum) numbered.push({n, url: u.href});
  }
  if (numbered.length) {
    numbered.sort((a, b) => a.n - b.n);
    return numbered[0].url;
  }
  const body = tidy($('body').text());
  const total = Number(body.match(/共有\s*(\d+)\s*页/)?.[1] ?? 0);
  const shown = Number(body.match(/当前第\s*(\d+)\s*页/)?.[1] ?? currentNum);
  if (total && shown < total && /ssjg\.jsp/i.test(current.pathname)) {
    const searchKey = new URL(startUrl).searchParams.get('lucenenewssearchkey') ?? new URL(startUrl).searchParams.get('newskeycode2') ?? '';
    const built = new URL(startUrl);
    built.searchParams.set('currentnum', String(shown + 1));
    built.searchParams.delete('lucenenewssearchkey');
    if (!built.searchParams.get('newskeycode2') && searchKey) built.searchParams.set('newskeycode2', searchKey);
    return built.href;
  }
  return '';
}

export async function collectEvidence(t, {load = page, report = console.warn, verifiedLinks = []} = {}) {
  const name = t?.name ?? '';
  const verified = new Set();
  const failed = new Set();
  const excluded = new Set();
  const removed = new Set();
  const facts = [];
  const seen = new Set();
  const active = (t?.sources ?? []).filter(source => !['missing', 'error'].includes(source.status) && !source.review && !source.reviews);
  const units = new Set([...active.flatMap(source => source.facts?.units ?? []), ...(t?.facts?.units ?? [])].filter(unit => typeof unit === 'string' && unit.length >= 3 && !GENERIC_UNITS.has(unit)));
  const emails = new Set([...active.flatMap(source => source.facts?.emails ?? []), ...(t?.facts?.emails ?? [])].map(email => String(email).toLowerCase().trim()).filter(Boolean));
  const sourceAnchors = new Set(active.flatMap(source => source.anchors ?? []).filter(Boolean));
  const projectAnchors = new Set();
  const previousEvidence = Array.isArray(t?.evidence) ? t.evidence : [];
  const priorSourceKeys = new Set();
  for (const entry of previousEvidence) {
    for (const source of Array.isArray(entry?.sources) ? entry.sources : []) {
      try { priorSourceKeys.add(pageKey(source.url)); } catch {}
    }
  }
  const safeKey = url => { try { return pageKey(url); } catch { return ''; } };
  const removeUrl = raw => {
    const url = typeof raw === 'string' ? raw : raw?.url;
    if (typeof url !== 'string' || !url.trim()) return;
    const key = safeKey(url);
    if (!key) return;
    excluded.add(key);
    removed.add(key);
  };
  for (const field of ['withdrawnReviews', 'withdrawn', 'withdrawnSources', 'withdrawnPublications']) {
    for (const item of Array.isArray(t?.[field]) ? t[field] : []) removeUrl(item);
  }
  for (const source of t?.sources ?? []) {
    if (source.review || source.reviews || source.status === 'withdrawn' || source.withdrawn) removeUrl(source.url);
  }

  async function fetchPage(url) {
    try {
      return await load(url);
    } catch (error) {
      const key = safeKey(url);
      if (key) failed.add(key);
      report(`${t?.id ?? ''} ${url} ${error?.message ?? error}`.trim());
      return null;
    }
  }
  function append(url, title, lines) {
    const key = safeKey(url);
    const source = {url, title: title || `${name} · 个人主页`, fetched_at: new Date().toISOString()};
    if (key) verified.add(key);
    for (const text of lines) {
      if (!text) continue;
      facts.push({type: classify(text), text, sources: [source]});
    }
  }

  const queue = new Map();
  function enqueue(url, meta) {
    const href = absolute(url);
    if (!href) return;
    const key = safeKey(href);
    if (!key || seen.has(key) || queue.has(key)) return;
    queue.set(key, {url: href, ...meta});
  }
  const hasVerified = Array.isArray(verifiedLinks) && verifiedLinks.length > 0;
  for (const link of Array.isArray(verifiedLinks) ? verifiedLinks : []) {
    if (!link || typeof link !== 'object') continue;
    const href = absolute(link.url);
    if (!href || !hostAllowed(href)) continue;
    const kind = String(link.kind ?? 'faculty');
    enqueue(href, {title: tidy(link.title ?? ''), kind, personal: kind === 'personal', verified: true, child: false});
  }
  for (const source of active) {
    for (const link of [source, ...(source.links ?? [])]) {
      if (!['college', 'faculty', 'personal'].includes(link.kind)) continue;
      const href = absolute(link.url);
      if (!href || !hostAllowed(href)) continue;
      const u = new URL(href);
      if (!profilePath.test(u.pathname) && !(link.kind === 'personal' && u.hostname.endsWith('.github.io'))) continue;
      enqueue(href, {title: tidy(link.title ?? ''), kind: link.kind, personal: link.kind === 'personal', verified: false, child: false});
    }
  }

  for (const [key, info] of queue) {
    if (seen.has(key)) continue;
    if (removed.has(key)) {
      excluded.add(key);
      continue;
    }
    seen.add(key);
    const url = info.url;
    const $ = await fetchPage(url);
    if (!$) continue;
    const rawTitle = tidy($('title').text());
    const title = rawTitle || info.title || `${name} · 个人主页`;
    const core = $('.wp_articlecontent,.v_news_content,main,.teacher_info').first();
    const root = core.length ? core : $('body');
    const body = tidy(root.text());
    if (!body || /安全验证|验证码|Access denied|Just a moment|页面不存在|页面未找到|找不到页面|内容不存在|已删除|Not Found|Forbidden|\b404\b/i.test(title)) continue;
    if (/页面不存在|该页面不存在|此页面已被删除|内容已被删除|内容已删除|已被删除|您访问的页面不存在|页面未找到|找不到页面|404 Not Found|Page Not Found|File Not Found/i.test(body.slice(0, 300))) continue;
    const pageEmails = [...new Set(($.html()?.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []).map(email => email.toLowerCase()))];
    const addresses = pageEmails.filter(email => !/^(?:news|admin|webmaster|postmaster|support|service|office|hr|zsb|yjs|job|master|system|noreply|no-reply|copyright)@/i.test(email));
    const sameMail = addresses.some(email => emails.has(email));
    if (!info.child && emails.size && addresses.length && !sameMail) {
      excluded.add(key);
      continue;
    }
    const anchorMatch = [...sourceAnchors].some(anchor => anchorMatches(anchor, url));
    let owned = false;
    if (info.verified || info.child || sameMail || anchorMatch) owned = true;
    else if (!info.personal && member(title, name)) {
      const compactBody = body.replace(/\s/g, '');
      for (const unit of units) {
        if (title.replace(/\s/g, '').includes(unit) || compactBody.includes(unit.replace(/\s/g, ''))) {
          owned = true;
          break;
        }
      }
    }
    if (!owned) continue;

    const pageHost = new URL(url).hostname;
    if (pageHost === 'staff.ustc.edu.cn') {
      if (!sameMail || !member(title, name)) continue;
      for (const anchor of root.find('a[href]').toArray()) {
        const unit = tidy($(anchor).text());
        if (/^[\u4e00-\u9fff]{2,12}(中心|学院|研究所)$/.test(unit) && title.includes(unit)) units.add(unit);
      }
    }
    if (!hasVerified && !info.child && !info.personal && sameMail) {
      for (const mail of emails) {
        if (!/^[a-z0-9_-]+@ustc\.edu\.cn$/.test(mail)) continue;
        const staff = `http://staff.ustc.edu.cn/~${mail.split('@')[0]}/`;
        const staffKey = safeKey(staff);
        if (staffKey && !seen.has(staffKey) && !queue.has(staffKey)) {
          queue.set(staffKey, {url: staff, title: '', kind: 'personal', personal: true, verified: false, child: false});
        }
      }
    }
    if (!info.child) {
      const base = new URL(url);
      for (const anchor of $('a[href]').toArray()) {
        const $anchor = $(anchor);
        if ($anchor.closest('nav,header,footer,aside,.nav,.menu,.sidebar,.friend,.links').length) continue;
        const linkText = tidy($anchor.text());
        if (!topic.test(linkText)) continue;
        const href = absolute($anchor.attr('href'), url);
        if (!href) continue;
        let u;
        try { u = new URL(href); } catch { continue; }
        u.hash = '';
        if (u.origin !== base.origin || u.search) continue;
        if (/\.(?:pdf|docx?|xlsx?|pptx?|zip|rar|jpe?g|png|gif|mp4|mp3)$/i.test(u.pathname)) continue;
        if (/\/(?:list\d*\.htm|search|ssjg\.jsp|login|admin|system\/)/i.test(u.pathname)) continue;
        if (safeKey(u.href) === key || !childPathAllowed(base, u)) continue;
        enqueue(u.href, {title: linkText, kind: info.kind, personal: info.personal, verified: info.verified, child: true});
      }
    }
    const lines = profileFacts($, root).filter(text=>norm(text)!==norm(name));
    if (!info.personal && !info.child) {
      for (const text of lines) for (const match of text.matchAll(/“([^”]{2,14})”号/g)) projectAnchors.add(match[1]);
    }
    if (sameMail && member(title, name) && pageHost === 'staff.ustc.edu.cn') lines.unshift(title);
    const rank = body.match(/职称[:：]\s*([\u4e00-\u9fff]{2,10}?)(?=\s|学院|$)/)?.[1];
    if (rank && !info.child && !lines.some(line => line.includes(rank) && /职称/.test(line))) lines.unshift(`职称：${rank}`);
    append(url, title, lines);
  }

  const candidates = new Map();
  async function listing(startUrl, selector) {
    let pageUrl = startUrl;
    const visitedPages = new Set();
    while (pageUrl) {
      const key = safeKey(pageUrl);
      if (!key || visitedPages.has(key) || visitedPages.size >= 64) break;
      visitedPages.add(key);
      const $ = await fetchPage(pageUrl);
      if (!$) break;
      let fresh = 0;
      let known = 0;
      const origin = new URL(startUrl).origin;
      for (const anchor of $(selector).toArray()) {
        if ($(anchor).closest('.hot,.hot-list,.recommend,.sidebar,nav,footer,header,aside').length) continue;
        const articleTitle = tidy($(anchor).text());
        const href = absolute($(anchor).attr('href'), pageUrl);
        if (!href) continue;
        let u;
        try { u = new URL(href); } catch { continue; }
        if (u.origin !== origin || !newsTopic.test(articleTitle)) continue;
        const articleKey = safeKey(u.href);
        if (!articleKey) continue;
        if (removed.has(articleKey)) continue;
        if (priorSourceKeys.has(articleKey)) {
          known++;
          continue;
        }
        if (!candidates.has(articleKey)) {
          candidates.set(articleKey, {url: u.href, title: articleTitle});
          fresh++;
        }
      }
      if (known > 0 && fresh === 0) break;
      const next = nextPageUrl($, pageUrl, startUrl);
      if (!next || visitedPages.has(safeKey(next))) break;
      pageUrl = next;
    }
  }
  if (/^[\u4e00-\u9fff]{2,5}$/.test(name)) {
    const query = new URL('https://news.ustc.edu.cn/ssjg.jsp?wbtreeid=1001&_lucenesearchtype=1&searchScope=1');
    query.searchParams.set('lucenenewssearchkey', Buffer.from(name).toString('base64'));
    await listing(query.href, 'a.col-sm-10[href], a[href^="info/"], a[href*="/info/"]');
  }
  if (units.has('网络信息中心')) {
    for (let i = 1; i <= 5; i++) await listing(`https://ustcnet.ustc.edu.cn/33415/list${i === 1 ? '' : i}.htm`, '.news_title a[href]');
  }
  for (const [key, {url, title}] of candidates) {
    if (priorSourceKeys.has(key) || removed.has(key)) continue;
    const $ = await fetchPage(url);
    if (!$) continue;
    const pageTitle = tidy($('title').text());
    const finalTitle = title || pageTitle || `${name} · 报道`;
    const bodyText = tidy($('body').text());
    const date = bodyText.match(/20\d\d年\d{1,2}月\d{1,2}日|20\d\d-\d\d-\d\d/)?.[0] ?? '';
    const lines = newsFacts($, name, [...units], [...projectAnchors]);
    append(url, finalTitle, lines.map(sentence => `${date ? date + ' 报道 · ' : ''}${finalTitle}：${sentence}`));
  }

  const qualifiedCourses=new Set();
  for(const fact of facts){
    const course=fact.text.match(/^.{1,50}\((?:主讲教师|助教)\):(.+)$/)?.[1];
    if(course)qualifiedCourses.add(`${safeKey(fact.sources[0].url)}:${norm(course)}`);
  }
  const retained = previousEvidence
    .map(entry => {
      if (!entry || typeof entry !== 'object') return null;
      if (entry.withdrawn || entry.retracted || entry.status === 'withdrawn') return null;
      if (/已撤回|撤稿|撤回声明/i.test(entry.text ?? '')) return null;
      const sources = (Array.isArray(entry.sources) ? entry.sources : []).filter(source => {
        const key = safeKey(source?.url);
        return key && !excluded.has(key) && !qualifiedCourses.has(`${key}:${norm(entry.text)}`);
      });
      if (!sources.length) return null;
      return {...entry, sources};
    })
    .filter(Boolean);
  return {evidence: mergeEvidence([...facts, ...retained]), checked: verified.size, errors: failed.size, excluded};
}
