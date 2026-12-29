import { absolute, clean, makeSource, page } from '../lib/web.mjs';

const FACULTY_HOST = 'faculty.ustc.edu.cn';
const USTC_SUFFIX = '.ustc.edu.cn';

// ---------- small text utilities ----------

const textOf = value => String(value ?? '').replace(/[\u00a0\u3000]/g, ' ').trim();
const oneLine = value => textOf(value).replace(/\s+/g, ' ').trim();
const compactText = value =>
  textOf(value)
    .replace(/[\t \u3000]+/g, ' ')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
const norm = value => oneLine(value).replace(/\s+/g, '').toLowerCase();

function unique(values, limit = 80) {
  const out = [];
  const seen = new Set();
  for (const raw of values) {
    const value = oneLine(raw);
    if (!value) continue;
    const key = norm(value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length >= limit) break;
  }
  return out;
}

const MENTOR_ROLE_RE = /(?:博士生导师|硕士生导师|博士研究生导师|硕士研究生导师|研究生导师|招生导师|指导教师|博导|硕导|导师)/;
const UNIT_SUFFIX_RE = /(?:学院|学部|学系|系|研究院|研究所|研究中心|中心|重点实验室|实验室|大学|学校|医院|书院)$/;

function isUnitName(value) {
  const unit = oneLine(value).replace(/[。；;]+$/, '');
  if (unit.length < 2 || unit.length > 40) return false;
  if (/[A-Za-z]{3,}|\d{4,}/.test(unit)) return false;
  return UNIT_SUFFIX_RE.test(unit);
}

function normalizeUnitList(values) {
  return unique((Array.isArray(values) ? values : []).map(value => oneLine(value).replace(/[。；;]+$/, '')).filter(isUnitName), 12);
}

function compactFacts(facts) {
  const out = {};
  for (const [key, value] of Object.entries(facts)) {
    if (Array.isArray(value)) {
      const list = unique(value);
      if (list.length) out[key] = list;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = value;
    } else if (typeof value === 'string' && value.trim()) {
      out[key] = value.trim();
    }
  }
  return out;
}

function stripNumbering(value) {
  return oneLine(value)
    .replace(/^[\s[【(（]*\d+[\]】)）]?[.、]?\s*/, '')
    .replace(/^[\s]*[（(]\d+[）)]\s*/, '')
    .replace(/^[一二三四五六七八九十]+[、.]\s*/, '')
    .trim();
}

function splitList(value, separators = /[、，,；;]+/) {
  return unique(
    String(value ?? '')
      .split(separators)
      .map(stripNumbering)
      .filter(item => item.length >= 1 && item.length <= 80 && !/^(?:等|暂无内容|无)$/.test(item)),
    24,
  );
}

function splitDirectionValue(value) {
  const line = oneLine(value);
  if (!line) return [];
  const separators = /[；;]/.test(line) ? /[；;]+/ : /[，,]/.test(line) ? /[，,]+/ : /、+/;
  return unique(
    line
      .split(separators)
      .flatMap(part => part.split(/(?=\s*(?:[（(]\d+[）)]|\[\d+\]))/))
      .map(stripNumbering)
      .filter(item => item.length >= 1 && item.length <= 100 && !/^(?:等|暂无内容|无)$/.test(item)),
    24,
  );
}

function splitSentences(text) {
  const out = [];
  for (const line of compactText(text).split('\n')) {
    for (const part of line.split(/(?<=[。！？!?；;])/)) {
      const sentence = oneLine(part);
      if (sentence.length >= 2) out.push(sentence);
    }
  }
  return out;
}

// ---------- DOM text with block boundaries ----------

const BLOCK_TAGS = new Set([
  'P', 'DIV', 'LI', 'TR', 'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'SECTION', 'ARTICLE', 'UL', 'OL', 'TABLE', 'DL', 'DT', 'DD', 'BLOCKQUOTE', 'PRE', 'TBODY', 'THEAD', 'HR',
]);
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'TEMPLATE', 'IFRAME']);

function nodeText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.data || '';
  if (node.type !== 'tag') return (node.children || []).map(nodeText).join('');
  const tag = String(node.name || '').toUpperCase();
  if (SKIP_TAGS.has(tag)) return '';
  if (tag === 'BR') return '\n';
  const inner = (node.children || []).map(nodeText).join('');
  return BLOCK_TAGS.has(tag) ? `\n${inner}\n` : inner;
}

function contentLines($, root) {
  const nodes = root && root.length ? root.toArray() : $.root().toArray();
  const raw = nodes.map(nodeText).join('\n');
  return compactText(raw).split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function elementText($, el) {
  return oneLine(nodeText(el));
}

// ---------- page identity ----------

function extractPageName($) {
  const selectors = [
    '.teacher_info .name_span',
    '.name_span',
    '.teacher_info .name',
    'p.name',
    'div.name',
    'h1.name',
    '.arti_title',
    'h1',
  ];
  for (const selector of selectors) {
    const value = oneLine($(selector).first().text());
    if (value && value.length <= 20 && !/教师个人主页|个人主页|首页|登录/.test(value)) return value;
  }
  const title = oneLine($('title').text());
  const match = title.match(/(?:中国科学技术大学|USTC)?\s*([\u3400-\u9fff·]{2,10})\s*(?:--|—|\||的)/);
  return match ? match[1].trim() : '';
}

function nameMatches(pageName, pageTitle, rowName) {
  const target = norm(rowName);
  if (target.length < 2) return false;
  const names = [norm(pageName), norm(pageTitle)].filter(Boolean);
  return names.some(value => value === target || value.includes(target) || (value.length >= 2 && target.includes(value)));
}

function pageTitleOf($, fallback) {
  return oneLine($('title').text()) || oneLine(fallback) || '';
}

function pickRoot($, kind) {
  const selectors =
    kind === 'faculty'
      ? ['.right_column', '.main', '#main', 'main', 'article', 'body']
      : kind === 'college'
        ? ['.wp_articlecontent', '.v_news_content', '.article .read', '.article .entry', '.article', '.entry', '.read', 'main', 'article', 'body']
        : ['main', 'article', '.content', '#content', '.main', 'body'];
  for (const selector of selectors) {
    const node = $(selector).first();
    if (node.length) return node;
  }
  return $('body');
}

// ---------- labeled fields ----------

const FIELD_MAP = {
  '教师姓名': 'name',
  '姓名': 'name',
  '教师英文名称': 'name_en',
  '英文姓名': 'name_en',
  '英文名称': 'name_en',
  '电子邮箱': 'email',
  '邮箱': 'email',
  '电子邮件': 'email',
  'e-mail': 'email',
  'e- mail': 'email',
  'e mail': 'email',
  'email': 'email',
  'e-mail地址': 'email',
  '职称': 'title',
  '职务': 'role',
  '主要任职': 'role',
  '其他任职': 'role',
  '现任职务': 'role',
  '担任职务': 'role',
  '学历': 'degree',
  '学位': 'degree',
  '毕业院校': 'school',
  '毕业学校': 'school',
  '所属院系': 'unit',
  '所属单位': 'unit',
  '工作单位': 'unit',
  '院系': 'unit',
  '单位': 'unit',
  '所在单位': 'unit',
  '学科': 'discipline',
  '学科专业': 'discipline',
  '一级学科': 'discipline',
  '所属学科': 'discipline',
  '办公地点': 'office',
  '办公地址': 'office',
  '通讯/办公地址': 'office',
  '通讯地址': 'office',
  '联系地址': 'office',
  '联系地址/邮编': 'office',
  '联系电话': 'phone',
  '电话': 'phone',
  '办公电话': 'phone',
  '工作电话': 'phone',
  '研究方向': 'direction',
  '主要研究方向': 'direction',
  '研究领域': 'direction',
  '研究兴趣': 'direction',
  '个人主页': 'homepage',
  '个人网站': 'homepage',
  '主页': 'homepage',
  'homepage': 'homepage',
  '出生年份': 'birth',
  '出生年月': 'birth',
  '出生日期': 'birth',
};

const LABEL_PATTERN = new RegExp(
  `(${Object.keys(FIELD_MAP)
    .map(label => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})\\s*[：:]\\s*`,
  'gi',
);

function parseLabeledLines(lines) {
  const fields = new Map();
  for (const line of lines) {
    if (line.length > 1200) continue;
    const matches = [...line.matchAll(LABEL_PATTERN)];
    if (!matches.length) continue;
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      const label = norm(match[1]).replace(/\s+/g, '');
      const key = FIELD_MAP[label] || FIELD_MAP[match[1].trim()] || FIELD_MAP[match[1].trim().toLowerCase()];
      if (!key) continue;
      const start = match.index + match[0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : line.length;
      const value = line.slice(start, end).trim();
      if (!value || /^暂无内容$/.test(value)) continue;
      if (!fields.has(key)) fields.set(key, []);
      fields.get(key).push(value);
    }
  }
  return fields;
}

function looksEncrypted(value) {
  return /^[0-9a-f]{32,}$/i.test(oneLine(value));
}

// Only publicly visible page content may be used. Drop scripts and
// anti-spam hidden ciphertext fields before extraction and clean($).
function sanitizeVisible($) {
  $('script, style, noscript, template, span[_tsites_encrypt_field], [hidden]').remove();
  return $;
}

function addTitle(titles, raw) {
  const value = oneLine(raw).replace(/[。；;]+$/, '');
  if (!value || value.length > 30) return;
  if (/暂无内容|教师|主页/.test(value) && !/教授|研究员|讲师|工程师/.test(value)) return;
  titles.push(value);
  if (/(?:副教授|特任教授|讲席教授|特聘教授|客座教授|兼职教授|新创讲席教授|教授)$/.test(value) && !/副教授$/.test(value)) titles.push('教授');
  if (/副教授$/.test(value)) titles.push('副教授');
  if (/副研究员$/.test(value)) titles.push('副研究员');
  else if (/研究员$/.test(value)) titles.push('研究员');
  if (/讲师$/.test(value)) titles.push('讲师');
}

function addPhone(phones, raw) {
  const value = oneLine(raw).replace(/^[：:]\s*/, '');
  const matches = value.match(/(?<!\d)(?:\+?86[-\s]?)?(?:[（(]?0\d{2,3}[）)]?[-－—\s]?)?\d{7,8}(?!\d)/g) || [];
  for (const phone of matches) {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 12) continue;
    if (/^1[3-9]\d{9}$/.test(digits)) continue;
    phones.push(phone.trim());
  }
}

function addYearFromBirth(acc, value) {
  const match = oneLine(value).match(/(?:19|20)\d{2}/);
  if (match && !acc.birth_year) acc.birth_year = Number(match[0]);
}

function applyField(acc, key, raw) {
  const value = oneLine(raw);
  if (!value || value === '暂无内容' || looksEncrypted(value)) return;
  switch (key) {
    case 'name':
      if (value.length <= 30) acc.names.push(value);
      break;
    case 'name_en':
      if (/^[A-Za-z][A-Za-z .'\-]{1,50}$/.test(value)) acc.names.push(value);
      break;
    case 'email': {
      const mail = value.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
      if (mail) acc.emails.push(mail[0].toLowerCase());
      break;
    }
    case 'phone':
      addPhone(acc.phones, value);
      break;
    case 'office':
      if (value.length <= 120) acc.offices.push(value);
      break;
    case 'title':
      for (const item of (value.match(/[^、，,；;]+/g) || [value])) addTitle(acc.titles, item);
      break;
    case 'role':
      for (const item of value.match(/(?:博士生导师|硕士生导师|博士研究生导师|硕士研究生导师|研究生导师|招生导师|指导教师|博导|硕导)/g) || []) {
        acc.roles.push(item);
      }
      break;
    case 'unit':
      for (const item of splitList(value, /[、，,；;\/]+/)) {
        if (isUnitName(item)) acc.units.push(item);
      }
      break;
    case 'discipline':
      for (const item of splitList(value, /[\s、，,；;]+/)) {
        if (item.length >= 1 && item.length <= 60) acc.disciplines.push(item);
      }
      break;
    case 'direction':
      for (const item of splitDirectionValue(value)) acc.directions.push(item);
      break;
    case 'homepage': {
      const url = value.match(/https?:\/\/[^\s<>"'）)】]+/)?.[0];
      if (url) acc.plainUrls.push({ url: url.replace(/[.,;:!?，。；：！？]+$/, ''), label: '个人主页', force: 'personal' });
      break;
    }
    case 'birth':
      addYearFromBirth(acc, value);
      break;
    default:
      break;
  }
}

// ---------- sections ----------

const SECTION_RULES = [
  [/^(个人简介|个人介绍|教师简介|简介|个人简历|教师主页简介)$/, 'intro'],
  [/^(教育经历|学习经历|教育背景|学习简历|受教育经历)$/, 'education'],
  [/^(工作经历|工作简历|任职经历|职业经历|工作背景|工作履历)$/, 'experience'],
  [/^(社会兼职|学术兼职|主要兼职|社会职务|学术任职|兼职情况)$/, 'roles'],
  [/^(研究方向|研究领域|主要研究方向|研究兴趣|研究内容)$/, 'directions'],
  [/^(招生信息|招生简章|招生说明|研究生招生|招生情况|硕士招生|博士招生|招生要求|招生计划|招生政策)$/, 'recruitment'],
  [/^(获奖信息|获奖情况|荣誉奖励|奖励荣誉|荣誉与奖励|获奖与荣誉|荣誉|奖励|学术荣誉|奖励情况)$/, 'honors'],
  [/^(团队成员|团队介绍|研究团队|课题组|团队|课题组成员|研究团队成员)$/, 'groups'],
  [/^(基本信息|个人信息)$/, 'basic'],
  [/^(授课信息|教学信息|教学成果|教学研究)$/, 'teaching'],
  [/^(代表性论著|十篇代表性论著|代表性论文|发表论文|论文成果|论文|科研项目|科研项目及成果|专利|著作成果|学术服务|学生信息|我的相册|教师博客|其他联系方式|联系信息|联系方式)$/, 'stop'],
];

function sectionKey(title) {
  const raw = oneLine(title)
    .replace(/^[\[【(（]?\d+[\]】)）]?[.、]?\s*/, '')
    .replace(/^[#*\-•\s]+/, '')
    .replace(/[：:。.\s]+$/g, '')
    .replace(/\s+/g, '');
  if (!raw || raw.length > 20) return '';
  for (const [pattern, key] of SECTION_RULES) {
    if (pattern.test(raw)) return key;
  }
  return '';
}

function collectSections($, root) {
  const sections = [];
  const seenNodes = new Set();
  const add = (key, title, node) => {
    if (!key || key === 'stop' || !node || !node.length) return;
    const lines = contentLines($, node);
    if (!lines.length) return;
    sections.push({ key, title: oneLine(title), el: node, lines });
  };

  // Template A / common boxes: .index-title + sibling .text
  root.find('.index-title').each((_, el) => {
    const title = oneLine($(el).text());
    const key = sectionKey(title);
    if (!key || key === 'stop') return;
    let body = $(el).parent().find('.text').first();
    if (!body.length) body = $(el).next('.text').first();
    if (!body.length) body = $(el).parent().children().not('.index-title').first();
    if (body.length) {
      seenNodes.add(body.get(0));
      add(key, title, body);
    }
  });

  // Template B: 教育经历 / 工作经历 / 团队成员 with .jy_jingl + .jy_list
  root.find('.jy_jingl').each((_, el) => {
    const title = oneLine($(el).text()).replace(/【查看更多】/g, '').trim();
    const key = sectionKey(title);
    if (!key || key === 'stop') return;
    let body = $(el).closest('.exp_item').find('.jy_list').first();
    if (!body.length) body = $(el).next('.jy_list').first();
    if (!body.length) body = $(el).parent().find('.team_list, .jy_list').first();
    if (!body.length) body = $(el).parent().find('.team_list').first();
    if (!body.length) body = $(el).closest('.team_cy, .exp_item, .experience_one').find('.team_list, .jy_list').first();
    if (!body.length) return;
    seenNodes.add(body.get(0));
    add(key, title, body);
  });

  // Template B tabs: .exper_title paired with .tabs_cont_1
  const tabTitles = root.find('.exper_title').toArray();
  const tabBodies = root.find('.tabs_cont_1').toArray();
  if (tabTitles.length && tabTitles.length === tabBodies.length) {
    tabTitles.forEach((titleEl, index) => {
      const title = oneLine($(titleEl).text());
      const key = sectionKey(title);
      if (!key || key === 'stop') return;
      const body = $(tabBodies[index]);
      seenNodes.add(body.get(0));
      add(key, title, body);
    });
  }

  // Template B truncated intro
  const introEl = root.find('.te_one_f, .teacher_intro, .teacher_info_l .te_one_f').first();
  if (introEl.length && !sections.some(section => section.key === 'intro')) {
    add('intro', '个人简介', introEl);
  }

  // Generic heading elements followed by content
  root.find('h2, h3, h4, .section-title, .box-title, .title').each((_, el) => {
    const $el = $(el);
    if ($el.closest('.index-title, .exper_title, .jy_jingl').length) return;
    const title = oneLine($el.text());
    const key = sectionKey(title);
    if (!key || key === 'stop') return;
    if (sections.some(section => section.key === key)) return;
    let body = $el.nextUntil('h1,h2,h3,h4,.section-title,.box-title,.title');
    if (!body.length) body = $el.nextAll().not('h1,h2,h3,h4,.section-title,.box-title,.title').first();
    if (!body.length) body = $el.parent().children().not('h1,h2,h3,h4,.section-title,.box-title,.title').first();
    if (body.length) add(key, title, body);
  });

  return sections;
}

function parseTextSections(lines, existingKeys) {
  const found = new Map();
  let current = null;
  for (const line of lines) {
    const key = sectionKey(line);
    if (key) {
      if (key === 'stop' || existingKeys.has(key)) {
        current = null;
      } else {
        current = key;
        if (!found.has(current)) found.set(current, []);
      }
      continue;
    }
    if (current) found.get(current).push(line);
  }
  return found;
}

function numberedItems(lines) {
  const items = [];
  let current = '';
  const push = () => {
    const value = oneLine(current);
    if (value && !/^暂无内容$/.test(value) && !/^【查看更多】$/.test(value)) items.push(value);
    current = '';
  };
  for (const raw of lines) {
    const line = oneLine(raw);
    if (!line) continue;
    if (/^(?:暂无内容|【查看更多】)$/.test(line)) continue;
    const match = line.match(/^(\[\d+\][.、]?|(?:[1-9]\d?)[.、)](?!\d)|[（(]\d+[）)])\s*(.*)$/);
    if (match) {
      push();
      current = match[2] || '';
    } else if (!current && /^(?:19|20)\d{2}/.test(line)) {
      current = line;
    } else if (current) {
      current += ` ${line}`;
    } else {
      current = line;
    }
  }
  push();
  return unique(items);
}

function eduItems($, section) {
  if (!section) return [];
  if (section.el) {
    const jy = section.el.find('.jy_item');
    if (jy.length) {
      return unique(
        jy.toArray().map(el => {
          const $item = $(el);
          const y = contentLines($, $item.find('.y_limit').first()).join(' ');
          const j = contentLines($, $item.find('.j_limit').first()).join(' ');
          return oneLine([y, j].filter(Boolean).join(' '));
        }),
      );
    }
  }
  return numberedItems(section.lines);
}

function directionItems($, section) {
  if (!section) return [];
  if (section.el) {
    const candidates = [];
    section.el.find('a').each((_, a) => {
      const text = oneLine($(a).text());
      if (text && text.length <= 60 && !/查看更多|更多|首页|详情/.test(text)) candidates.push(text);
    });
    if (candidates.length) return unique(candidates.map(stripNumbering));
    const list = [];
    section.el.find('.model_list_two, li').each((_, el) => {
      const text = oneLine($(el).text());
      if (text && text.length <= 60 && !/查看更多|更多/.test(text)) list.push(text);
    });
    if (list.length) return unique(list.map(stripNumbering));
  }
  const lines = section.lines
    .filter(line => !/^暂无内容$/.test(line))
    .flatMap(line => line.split(/(?=\s*(?:\[\d+\][.、]?|[（(]\d+[）)]))/).map(part => part.trim()).filter(Boolean));
  const marked = lines.some(line => /^[（(]?\d+[)）.、]|^\[\d+\]/.test(line));
  if (marked) return unique(numberedItems(lines).flatMap(item => (item.length > 60 ? splitList(item) : [item])).map(stripNumbering));
  if (lines.length === 1) return splitDirectionValue(lines[0]);
  return unique(lines.flatMap(line => (line.length > 60 ? splitDirectionValue(line) : [stripNumbering(line)])));
}

function roleSectionItems(section) {
  if (!section) return [];
  const lines = section.lines.filter(line => !/^暂无内容$/.test(line));
  return numberedItems(lines);
}

// ---------- links ----------

const JUNK_HOSTS = new Set([
  'manage.faculty.ustc.edu.cn',
  'i.ustc.edu.cn',
  'institution.ustc.edu.cn',
  'hr.ustc.edu.cn',
  'www.ustc.edu.cn',
  'ustc.edu.cn',
  'english.ustc.edu.cn',
  'en.ustc.edu.cn',
]);

function isUstcHost(host) {
  return host === 'ustc.edu.cn' || host.endsWith(USTC_SUFFIX);
}

function teacherSlug(baseUrl) {
  try {
    const url = new URL(baseUrl);
    if (url.hostname.toLowerCase() !== FACULTY_HOST && !url.hostname.toLowerCase().endsWith(`.${FACULTY_HOST}`)) return '';
    const parts = url.pathname.split('/').filter(Boolean);
    return parts.length >= 2 && /^(?:zh_CN|en)$/.test(parts[1]) ? parts[0] : '';
  } catch {
    return '';
  }
}

function inferId(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return '';
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;
  if (host === 'orcid.org' || host.endsWith('.orcid.org')) {
    const match = path.match(/(\d{4}-\d{4}-\d{4}-\d{3}[\dX])/i);
    if (match) return `orcid:${match[1].toUpperCase()}`;
  }
  if (host === 'github.com') {
    const user = path.split('/').filter(Boolean)[0];
    if (user && !/^(?:topics|orgs|explore|search|login|join|about|features)$/i.test(user)) return `github:${user}`;
  }
  if (host.endsWith('.github.io')) {
    const user = host.slice(0, -'.github.io'.length).split('.').pop();
    if (user) return `github:${user}`;
  }
  if (host === 'scholar.google.com' || host.startsWith('scholar.google.')) {
    const user = parsed.searchParams.get('user');
    if (user) return `scholar:${user}`;
  }
  if (host === 'dblp.org' || host.endsWith('.dblp.org') || host === 'dblp.uni-trier.de' || host.endsWith('.informatik.uni-trier.de')) {
    const match = path.match(/\/(?:pid|pers)\/(.+?)(?:\.html?)?$/);
    if (match) return `dblp:${decodeURIComponent(match[1])}`;
  }
  if (host === 'dslx.ustc.edu.cn') {
    const expert = parsed.searchParams.get('expertid');
    if (expert) return `dslx:${expert}`;
  }
  if (host === 'semanticscholar.org' || host.endsWith('.semanticscholar.org')) {
    const match = path.match(/\/author\/(?:[^/]+\/)?(\d+)/);
    if (match) return `semanticscholar:${match[1]}`;
  }
  return '';
}

function classifyLink(url, label, opts = {}) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return null;
  const host = parsed.hostname.toLowerCase();
  if (JUNK_HOSTS.has(host) || host.startsWith('system.') || host.startsWith('_')) return null;
  if (/^\/(?:system|_ts|_resources|_sitegray)\//.test(parsed.pathname)) return null;
  if (/\.(?:css|js|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|zip|rar|7z|mp4|mp3|docx?|xlsx?|pptx?)$/i.test(parsed.pathname)) return null;
  if (/\.pdf$/i.test(parsed.pathname)) return null;
  if (/login|logout|caslogin|search/i.test(parsed.pathname) && host === FACULTY_HOST) return null;

  const title = oneLine(label);
  const shortTitle = title.length > 80 ? title.slice(0, 80) : title;
  const baseSlug = teacherSlug(opts.baseUrl);
  const hint = opts.hint || '';

  // Faculty homepage subpages (same teacher only)
  if (host === FACULTY_HOST) {
    if (parsed.pathname.startsWith('/system/') || /^\/(?:index\.jsp|search\.jsp|discipline|xjslb|xyjslb|pyjslb)/.test(parsed.pathname)) return null;
    const slug = teacherSlug(url);
    if (!slug || !baseSlug || slug !== baseSlug) return null;
    if (/\/en\//.test(parsed.pathname)) return null;
    if (/招生/.test(title) || /\/zsxx\//.test(parsed.pathname)) return { kind: 'admissions', title: shortTitle || '招生信息', url };
    if (/个人主页/.test(title)) return { kind: 'personal', title: shortTitle || '个人主页', url };
    if (/授课|教学/.test(title)) return { kind: 'teaching', title: shortTitle || '教学信息', url };
    if (/获奖/.test(title)) return { kind: 'other', title: shortTitle || '获奖信息', url };
    return null;
  }
  if (host.endsWith(`.${FACULTY_HOST}`)) return null;

  const isSameHost = (() => {
    try {
      return host === new URL(opts.baseUrl || '').hostname.toLowerCase();
    } catch {
      return false;
    }
  })();

  // Academic entries
  const academicHost =
    host === 'scholar.google.com' ||
    host.startsWith('scholar.google.') ||
    host === 'dblp.org' ||
    host.endsWith('.dblp.org') ||
    host === 'dblp.uni-trier.de' ||
    host.endsWith('.informatik.uni-trier.de') ||
    host === 'orcid.org' ||
    host.endsWith('.orcid.org') ||
    host === 'researchgate.net' ||
    host.endsWith('.researchgate.net') ||
    host === 'semanticscholar.org' ||
    host.endsWith('.semanticscholar.org') ||
    host === 'openreview.net' ||
    host === 'aminer.cn' ||
    host.endsWith('.aminer.cn') ||
    host === 'arxiv.org' ||
    host === 'pubmed.ncbi.nlm.nih.gov' ||
    host === 'dl.acm.org' ||
    host === 'ieeexplore.ieee.org';
  if (academicHost) {
    if (/\/author\/|\/profile\/|citations\?|pid\/|\/pers\/|openreview\.net\/profile|aminer\.cn\/profile|pubmed|\/a\//i.test(url) || host === 'orcid.org' || host.endsWith('.orcid.org')) {
      const defaultTitle =
        host.includes('scholar.google') ? '谷歌学术主页' :
        host.includes('dblp') ? 'DBLP' :
        host.includes('orcid') ? 'ORCID' :
        host.includes('researchgate') ? 'ResearchGate' :
        host.includes('semanticscholar') ? 'Semantic Scholar' :
        host.includes('openreview') ? 'OpenReview' :
        host.includes('aminer') ? 'AMiner' :
        host.includes('pubmed') ? 'PubMed' :
        host.includes('ieeexplore') ? 'IEEE Xplore' :
        host.includes('dl.acm.org') ? 'ACM Digital Library' : '学术主页';
      return { kind: 'academic', title: shortTitle || defaultTitle, url };
    }
  }
  if (/谷歌学术|Google\s*Scholar|学术主页|DBLP|ORCID|ResearchGate|Semantic\s*Scholar|OpenReview|AMiner/i.test(title)) {
    return { kind: 'academic', title: shortTitle || '学术主页', url };
  }

  // Lab / group sites
  const labLabel = /实验室|课题组|研究组|团队|课题组主页|Lab(?:oratory)?|Research\s*Group/i.test(title);
  const teamHost = host === 'team.ustc.edu.cn' && parsed.pathname.split('/').filter(Boolean).length >= 1;
  const labHost = /(^|\.)(?:lab|group|team)\./i.test(host) && isUstcHost(host);
  if (labLabel || teamHost || labHost) {
    return { kind: 'lab', title: shortTitle || '课题组主页', url };
  }
  if (hint === 'lab') return { kind: 'lab', title: shortTitle || '课题组主页', url };

  // Personal homepages
  const sameSitePersonal = isSameHost && opts.baseIsPersonal && parsed.pathname !== new URL(opts.baseUrl).pathname;
  if (sameSitePersonal) return null;
  const publicHomepageHost =
    host === 'staff.ustc.edu.cn' ||
    host === 'home.ustc.edu.cn' ||
    host.endsWith('.github.io') ||
    host === 'github.com' ||
    host === 'sites.google.com' ||
    host === 'sites.google.com.hk';
  if (publicHomepageHost) {
    if (host === 'github.com' && parsed.pathname.split('/').filter(Boolean).length > 1) {
      return { kind: 'other', title: shortTitle || 'GitHub 仓库', url };
    }
    if (host === 'staff.ustc.edu.cn' || host === 'home.ustc.edu.cn') {
      if (!parsed.pathname.includes('/~') && !/个人|主页|home/i.test(title)) return null;
      return { kind: 'personal', title: shortTitle && !/^https?:/i.test(shortTitle) ? shortTitle : '个人主页', url };
    }
    if (host === 'sites.google.com' || host === 'sites.google.com.hk') {
      if (parsed.pathname.split('/').filter(Boolean).length < 2) return null;
      return { kind: 'personal', title: shortTitle && !/^https?:/i.test(shortTitle) ? shortTitle : '个人主页', url };
    }
    return { kind: 'personal', title: shortTitle && !/^https?:/i.test(shortTitle) ? shortTitle : '个人主页', url };
  }
  const personalLabel = /个人主页|个人网站|个人主页链接|Homepage|Home\s*Page|个人简历|Curriculum\s*Vitae|^CV$/i.test(title);
  if ((personalLabel || hint === 'personal') && !/^https?:/i.test(title) && !/\.(?:pdf)$/i.test(parsed.pathname)) {
    if (/(?:zhihu|weibo|douban|bilibili|twitter|x\.com|facebook|linkedin|youtube|instagram|scholar\.google)/i.test(host)) return null;
    return { kind: 'personal', title: shortTitle || '个人主页', url };
  }

  // USTC admissions / teaching entries
  if (isUstcHost(host) && /招生|推免|夏令营|报考/.test(title)) {
    return { kind: 'admissions', title: shortTitle || '招生信息', url };
  }
  if (isUstcHost(host) && /教学|课程|授课/.test(title)) {
    return { kind: 'teaching', title: shortTitle || '教学信息', url };
  }
  return null;
}

function extractRawLinks($, root, lines, opts) {
  const found = [];
  const seen = new Set();
  const push = (href, label, hint) => {
    const url = opts.absolute(href, opts.url);
    if (!url || url === opts.url) return;
    if (/[?&](?:sessionid|token|ticket|password)=/i.test(url)) return;
    const classified = classifyLink(url, label, { baseUrl: opts.url, baseIsPersonal: opts.baseIsPersonal, hint });
    if (!classified) return;
    const key = classified.url.replace(/#.*$/, '');
    if (seen.has(key)) {
      const prior=found.find(item=>item.url.replace(/#.*$/, '')===key);
      if(prior?.kind==='personal' && classified.kind==='lab')Object.assign(prior,classified);
      return;
    }
    seen.add(key);
    found.push(classified);
  };

  root.find('a[href]').each((_, a) => {
    const $a = $(a);
    const href = $a.attr('href') || '';
    const label = oneLine($a.text()) || oneLine($a.attr('title') || '');
    if (/^(?:javascript:|mailto:|tel:|#)/i.test(href)) return;
    const context=oneLine($a.closest('p,li,td').text()).split(label)[0].trim();
    const lab=/(?:课题组|实验室|团队|研究组)(?:主页|网站|网页)?\s*[:：]?$/i.test(context);
    push(href, lab?'课题组主页':label,lab?'lab':undefined);
  });

  for (const entry of opts.plainUrls || []) push(entry.url, entry.label, entry.force);

  for (const line of lines) {
    if (line.length > 1500) continue;
    const matches = [...line.matchAll(/https?:\/\/[^\s<>"'）)】]+/g)];
    for (const match of matches) {
      const raw = match[0].replace(/[.,;:!?，。；：！？]+$/, '');
      const before = oneLine(line.slice(0, match.index)).replace(/[:：]$/,'').trim();
      const after = oneLine(line.slice(match.index + match[0].length));
      let hint = '';
      let label = '';
      if (/^(?:个人主页|个人网站|主页|Homepage|Home\s*Page)$/i.test(before)) {
        hint = 'personal';
        label = '个人主页';
      } else if (/^(?:课题组主页|实验室主页|课题组|实验室)$/i.test(before)) {
        hint = 'lab';
        label = '课题组主页';
      } else if (/^(?:谷歌学术|学术主页)$/i.test(before)) {
        hint = 'academic';
        label = '学术主页';
      } else if (!before && !after) {
        hint = 'personal';
      }
      push(raw, label, hint);
    }
  }
  return found.slice(0, 30);
}

// ---------- facts from sections / narrative ----------

function extractEducationFallback(narrative) {
  const out = [];
  for (const sentence of splitSentences(narrative)) {
    if (!/(?:19|20)\d{2}/.test(sentence)) continue;
    if (!/毕业|攻读|获得.{0,10}学位|学士|硕士|博士/.test(sentence)) continue;
    if (/招生|欢迎|报考/.test(sentence)) continue;
    for (const clause of sentence.split(/[，,；;]/)) {
      const value = oneLine(clause).replace(/[。]+$/, '');
      if (value.length >= 8 && value.length <= 160 && /毕业|攻读|获得|学位|学士|硕士|博士/.test(value)) out.push(value);
    }
  }
  return unique(out, 12);
}

function extractExperienceFallback(narrative) {
  const out = [];
  for (const sentence of splitSentences(narrative)) {
    const hasWork = /曾任|现任|任教|任职|加入|从事|工作|博士后|访问学者/.test(sentence);
    const hasTime = /(?:19|20)\d{2}|至今|现任|曾任/.test(sentence);
    if (!hasWork || !hasTime) continue;
    if (/招生|欢迎|报考|推免|指导博士|指导学生/.test(sentence)) continue;
    if (/本科|硕士|博士.*毕业|毕业于/.test(sentence) && !/曾任|现任|任教|任职|工作|加入/.test(sentence)) continue;
    const value = oneLine(sentence).replace(/^[。；;\s]+/, '');
    if (value.length >= 6 && value.length <= 300) out.push(value);
  }
  return unique(out, 12);
}

const HONOR_RE = /奖|荣誉|人才|会士|Fellow|杰出青年|优秀青年|青年学者|长江学者|国家特聘专家|优秀教师|获得者|入选|Award|Distinguished/i;

function honorClauses(text) {
  const out = [];
  for (const sentence of splitSentences(text)) {
    for (const clause of sentence.split(/[，,]/)) {
      let value = oneLine(clause).replace(/^[。；;\s]+/, '').replace(/[。；;]+$/, '').trim();
      if (value.length < 3 || value.length > 100) continue;
      if (!HONOR_RE.test(value)) continue;
      if (/主持|发表|论文|引用|项目资助|基金项目|国家重点研发计划|招生|欢迎/.test(value)) continue;
      out.push(value);
    }
  }
  return out;
}

function recruitmentSentences(narrative, localLines) {
  const out = [];
  const patterns =
    /招生|招收|招聘|诚聘|欢迎.{0,50}(?:报考|联系|加入|进组|读研|推免|夏令营|申请)|(?:报考|加入|进组|读研|推免|夏令营).{0,20}欢迎|研究生指标|博士生指标|硕士指标|博士指标|硕士生指标|保研|统考|夏令营|推免生|博士后.{0,12}(?:岗位|研究员|招聘)|提供.{0,30}(?:岗位|职位)|优秀本科生进组|进组读研|每年.{0,12}指标|名额/;
  for (const sentence of splitSentences([narrative, ...localLines].join('\n'))) {
    if (sentence.length < 8) continue;
    if (!patterns.test(sentence)) continue;
    out.push(sentence.length > 500 ? sentence.slice(0, 500) : sentence);
  }
  return unique(out, 14);
}

function periodSentences(text) {
  const out = [];
  for (const line of compactText(text).split('\n')) {
    for (const part of line.split(/(?<=[。！？!?])/)) {
      const sentence = oneLine(part);
      if (sentence.length >= 2) out.push(sentence);
    }
  }
  return out;
}

function undergraduateLine(candidates) {
  const pattern =
    /(?:欢迎|招收|接收|吸纳|鼓励)[^。！？!?]{0,90}本科生|本科生[^。！？!?]{0,60}(?:进组|读研|报考|加入|实习|夏令营|推免)|(?:优秀)?本科生[^。！？!?]{0,30}(?:欢迎|进组|读研|报考|加入)/;
  for (const sentence of candidates) {
    if (!/本科生/.test(sentence)) continue;
    if (/欢迎|进组|读研|报考|加入|招收|接收|夏令营/.test(sentence) && pattern.test(sentence)) return sentence;
  }
  return '';
}

function extractTitleFromSentence(sentence) {
  const out = [];
  const regex = /(?:新创讲席|讲席|特任|特聘|兼职|客座|助理)?(?:教授|副教授|研究员|副研究员|讲师)/g;
  for (const match of sentence.matchAll(regex)) {
    const value = match[0];
    if (value.length <= 12) addTitle(out, value);
  }
  return out;
}

function groupNames(text) {
  const out = [];
  for (const line of compactText(text).split('\n')) {
    const field = line.match(/^(?:团队名称|课题组名称|实验室名称|团队)\s*[：:]\s*(.+)$/);
    if (field) out.push(oneLine(field[1]));
  }
  const regex = /([\u4e00-\u9fa5A-Za-z0-9][\u4e00-\u9fa5A-Za-z0-9+_.\-]{1,22}?(?:实验室|课题组|研究组|团队))/g;
  for (const match of compactText(text).matchAll(regex)) {
    let name = match[1].trim();
    name = name.replace(/^.*(?:通过|加入|进入|入选|依托|来自|就读于|任职于|获批|批准|建设|成立|组建|曾任|现任|兼任|带领|领导|主持|担任)/, '');
    name = name.replace(/^(?:进入|加入|依托|现有|所在|成立|组建|带领|领导|主持|担任|欢迎|加入我们|我们的|本|该|其|和|与|及|在|于|是|为|了|的)+/, '');
    if (name.length < 3 || name.length > 28) continue;
    if (/^(?:课题组|研究组|团队|实验室|优秀团队)$/.test(name)) continue;
    if (/欢迎|招聘|招生|应聘|加入|录取|同学|第一批|首批|全国高校|式教师团队/.test(name)) continue;
    out.push(name);
  }
  return out;
}

async function extractFactsFromDom($, { url, kind, name, anchors = [], opts }) {
  sanitizeVisible($);
  const root = pickRoot($, kind);
  const lines = contentLines($, root);
  const fields = parseLabeledLines(lines);
  const acc = {
    names: [name],
    units: [],
    disciplines: [],
    directions: [],
    titles: [],
    roles: [],
    emails: [],
    phones: [],
    offices: [],
    education: [],
    experience: [],
    honors: [],
    recruitment: [],
    groups: [],
    ids: [],
    plainUrls: [],
  };

  for (const [key, values] of fields) for (const value of values) applyField(acc, key, value);

  // Plain emails / phones anywhere in content
  const allText = lines.join('\n');
  for (const mail of allText.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []) {
    if (!/\.(?:png|jpe?g|gif|webp)$/i.test(mail)) acc.emails.push(mail.toLowerCase());
  }
  for (const match of allText.matchAll(/(?:联系电话|办公电话|工作电话|电话|Tel|Phone)\s*[：:]\s*([+0-9０-９()（）\-－—\s]{7,24})/gi)) {
    addPhone(acc.phones, match[1]);
  }
  if (!acc.birth_year) addYearFromBirth(acc, allText.match(/出生(?:年份|年月|日期|于)?[：:\s]*((?:19|20)\d{2})/)?.[1] || '');
  if (!acc.birth_year) addYearFromBirth(acc, allText.match(/((?:19|20)\d{2})年(?:\d{1,2}月)?(?:出生|生)/)?.[1] || '');

  // College unit fallback from meta keywords
  if (!acc.units.length) {
    const keywords = oneLine($('meta[name="keywords"]').attr('content') || '');
    if (keywords && keywords.length <= 40 && /学院|学部|系|研究院|中心|实验室/.test(keywords)) {
      for (const item of splitList(keywords, /[、，,；;\/]+/)) {
        if (isUnitName(item)) acc.units.push(item);
      }
    }
  }

  // Sections
  const structured = collectSections($, root);
  const sectionMap = new Map();
  for (const section of structured) {
    if (!sectionMap.has(section.key)) sectionMap.set(section.key, { ...section, lines: [...section.lines] });
    else sectionMap.get(section.key).lines.push(...section.lines);
  }
  const existingKeys = new Set(sectionMap.keys());
  for (const [key, list] of parseTextSections(lines, existingKeys)) {
    sectionMap.set(key, { key, title: '', el: null, lines: list });
  }

  const introLines = sectionMap.get('intro')?.lines || [];
  let narrativeLines = introLines;
  if (!narrativeLines.length) {
    const firstHeading = lines.findIndex(line => sectionKey(line));
    narrativeLines = firstHeading >= 0 ? lines.slice(0, firstHeading) : lines;
  }
  const narrative = narrativeLines
    .filter(line => !/^(?:【查看更多】|暂无内容)$/.test(line))
    .join('\n');

  // Directions
  if (!acc.directions.length && sectionMap.has('directions')) {
    acc.directions.push(...directionItems($, sectionMap.get('directions')));
  }
  if (!acc.directions.length) {
    const match = narrative.match(/(?:主要)?研究(?:方向|领域|兴趣)(?:主要)?(?:包括|为|是|有)?[：:，,]?\s*([^。；;\n]+)/);
    if (match) acc.directions.push(...splitDirectionValue(match[1].replace(/(?:等方向|等领域|等)$/, '')));
  }

  // Education / experience
  if (sectionMap.has('education')) acc.education.push(...eduItems($, sectionMap.get('education')));
  if (sectionMap.has('experience')) acc.experience.push(...eduItems($, sectionMap.get('experience')));
  if (!acc.education.length) acc.education.push(...extractEducationFallback(narrative));
  if (!acc.experience.length) acc.experience.push(...extractExperienceFallback(narrative));

  // Roles: only tutor/mentor roles belong here; other appointments stay in experience/honors.
  if (sectionMap.has('roles')) acc.roles.push(...roleSectionItems(sectionMap.get('roles')));
  if (/博士生导师|博士研究生导师/.test(allText)) acc.roles.push('博士生导师');
  if (/硕士生导师|硕士研究生导师/.test(allText)) acc.roles.push('硕士生导师');
  for (const token of allText.match(/研究生导师|招生导师|指导教师/g) || []) acc.roles.push(token);

  // Titles fallback
  if (!acc.titles.length) {
    for (const sentence of splitSentences(narrative)) {
      if (/电话|邮箱|E-?\s?Mail|个人主页|办公地址|研究方向/i.test(sentence) && !/教授|研究员|讲师/.test(sentence)) continue;
      if (!/教授|研究员|讲师/.test(sentence)) continue;
      if (/曾任|曾于|毕业于|师从/.test(sentence) && !/现任|现为|特任|讲席|副教授/.test(sentence)) continue;
      const titles = extractTitleFromSentence(sentence);
      if (titles.length) {
        acc.titles.push(...titles);
        break;
      }
    }
  }
  if (!acc.titles.length) {
    const current = acc.experience.find(item => /至今|现在|present|now/i.test(item) && /教授|研究员|讲师/.test(item));
    if (current) acc.titles.push(...extractTitleFromSentence(current));
  }

  // Honors
  if (sectionMap.has('honors')) {
    for (const item of numberedItems(sectionMap.get('honors').lines)) {
      if (HONOR_RE.test(item) || item.length <= 60) acc.honors.push(item);
    }
  }
  for (const clause of honorClauses(narrative)) acc.honors.push(clause);

  // Recruitment and undergraduate
  if (sectionMap.has('recruitment')) {
    const local = sectionMap.get('recruitment').lines;
    for (const item of numberedItems(local)) acc.recruitment.push(item);
    for (const item of recruitmentSentences(narrative, [])) acc.recruitment.push(item);
    for (const sentence of splitSentences(local.join('\n'))) {
      if (sentence.length >= 6 && /招生|硕士|博士|欢迎|报考|名额|推免|夏令营|指标/.test(sentence)) acc.recruitment.push(sentence);
    }
  } else {
    for (const item of recruitmentSentences(narrative, [])) acc.recruitment.push(item);
  }
  const undergrad = undergraduateLine(periodSentences([narrative, ...(sectionMap.get('recruitment')?.lines || [])].join('\n')));
  if (undergrad) acc.undergraduate = undergrad;

  // Groups
  if (sectionMap.has('groups')) {
    acc.groups.push(...groupNames(sectionMap.get('groups').lines.join('\n')));
  }
  acc.groups.push(...groupNames(narrative));
  acc.groups.push(...groupNames(allText));

  // Names (English etc.)
  const enName = narrative.match(/[（(]\s*英文(?:用名|名|姓名)?[：:\s]*([A-Za-z][A-Za-z .'\-]{1,45}?)\s*[）)]/);
  if (enName) acc.names.push(oneLine(enName[1]));

  // Links and ids
  const links = extractRawLinks($, root, lines, {
    url,
    absolute: opts.absolute,
    plainUrls: acc.plainUrls,
    baseIsPersonal: kind === 'personal',
  });

  for (const link of links) {
    const id = inferId(link.url);
    if (id) acc.ids.push(id);
  }
  for (const anchor of anchors) {
    const value = String(anchor);
    if (!/^(?:https?:|\/)/i.test(value) && /^[a-z][a-z0-9_-]*:.+/.test(value)) acc.ids.push(value);
  }
  for (const mail of acc.emails) {
    if (/@(?:mail\.)?ustc\.edu\.cn$/i.test(mail)) acc.ids.push(`email:${mail.toLowerCase()}`);
  }

  const facts = compactFacts({
    names: acc.names,
    units: normalizeUnitList(acc.units),
    disciplines: acc.disciplines,
    directions: acc.directions,
    titles: acc.titles,
    roles: unique((acc.roles || []).map(oneLine).filter(item => item.length <= 20 && MENTOR_ROLE_RE.test(item)), 8),
    emails: acc.emails,
    phones: acc.phones,
    offices: acc.offices,
    education: acc.education,
    experience: acc.experience,
    honors: acc.honors,
    recruitment: acc.recruitment,
    groups: acc.groups,
    ids: acc.ids,
    birth_year: acc.birth_year,
    undergraduate: acc.undergraduate,
  });

  return { facts, links, pageTitle: pageTitleOf($, name) };
}

function mergeFacts(base, extra) {
  const out = { ...(base && typeof base === 'object' ? base : {}) };
  for (const [key, value] of Object.entries(extra || {})) {
    if (Array.isArray(value)) {
      const previous = Array.isArray(out[key]) ? out[key] : [];
      out[key] = key === 'units' ? normalizeUnitList([...previous, ...value]) : unique([...previous, ...value]);
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = value;
    } else if (typeof value === 'string' && value.trim()) {
      out[key] = value.trim();
    }
  }
  if (Array.isArray(out.units)) out.units = normalizeUnitList(out.units);
  if (Array.isArray(out.roles)) out.roles = unique(out.roles.map(oneLine).filter(item => item.length <= 20 && MENTOR_ROLE_RE.test(item)), 8);
  return compactFacts(out);
}

function mergeLinks(base, extra) {
  const out = [];
  const seen = new Set();
  for (const link of [...(Array.isArray(base) ? base : []), ...(Array.isArray(extra) ? extra : [])]) {
    if (!link || typeof link.url !== 'string' || !link.url || seen.has(link.url)) continue;
    seen.add(link.url);
    out.push(link);
  }
  return out.slice(0, 40);
}

function resolveOptions(options = {}) {
  return {
    page: options.page || page,
    makeSource: options.makeSource || makeSource,
    clean: options.clean || clean,
    absolute: options.absolute || absolute,
  };
}

function isIndependentSource(kind, url) {
  try {
    const parsed = new URL(url);
    if (kind === 'faculty') {
      if (parsed.hostname.toLowerCase() !== FACULTY_HOST) return false;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length < 2 || !/^(?:zh_CN|en)$/.test(parts[1])) return false;
      if (/^(?:system|_ts|_resources|index\.jsp|search\.jsp|discipline|xjslb|xyjslb|pyjslb)/.test(parts[0])) return false;
      return true;
    }
    if (kind === 'college') {
      return !/\/(?:list|search)(?:\.htm|\.psp|\.jsp)?$/i.test(parsed.pathname) && !/\/system\//.test(parsed.pathname);
    }
  } catch {
    return false;
  }
  return false;
}

// ---------- public API ----------

export async function enrich(row, options = {}) {
  const opts = resolveOptions(options);
  if (!row?.source?.url || !row.name) return row;
  const source = row.source;
  if (!['faculty', 'college'].includes(source.kind) || !isIndependentSource(source.kind, source.url)) return row;
  let $;
  try {
    $ = await opts.page(source.url);
  } catch {
    return { ...row, source: { ...source, status: 'error' } };
  }
  sanitizeVisible($);
  const pageName = extractPageName($);
  const pageTitle = pageTitleOf($, row.name);
  if (!nameMatches(pageName, pageTitle, row.name)) return { ...row };

  let extracted;
  try {
    extracted = await extractFactsFromDom($, {
      url: source.url,
      kind: source.kind,
      name: row.name,
      anchors: row.anchors || [],
      opts,
    });
  } catch {
    return { ...row, source: { ...source, status: 'error' } };
  }

  const text = opts.clean($);
  const title = source.title || extracted.pageTitle || row.name;
  const facts = mergeFacts(source.facts, extracted.facts);
  const links = mergeLinks(source.links, extracted.links);
  const made = opts.makeSource(
    {
      url: source.url,
      kind: source.kind,
      title,
      fulltext: true,
      ...(Object.keys(facts).length ? { facts } : {}),
      ...(links.length ? { links } : {}),
    },
    text,
    source.url,
  );
  const merged = {
    ...source,
    ...made,
    id: source.id ?? made.id,
    url: source.url,
    kind: source.kind,
    title,
    fulltext: true,
  };
  delete merged.status;
  if (!Object.keys(facts).length) delete merged.facts;
  if (!links.length) delete merged.links;

  return { ...row, source: merged };
}

function anchorFor(url) {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    parsed.hash = '';
    parsed.protocol = 'https:';
    const host = parsed.hostname.toLowerCase();
    if (host.startsWith('scholar.google.')) {
      for (const key of [...parsed.searchParams.keys()]) {
        if (key !== 'user') parsed.searchParams.delete(key);
      }
    } else if (host === 'github.com' || host.endsWith('.github.io') || host === 'orcid.org') {
      parsed.search = '';
    } else {
      for (const key of [...parsed.searchParams.keys()]) {
        if (/^(?:utm_|spm$|from$|share)/i.test(key)) parsed.searchParams.delete(key);
      }
    }
    let value = parsed.href;
    if (parsed.pathname === '/' && !parsed.search) value = value.replace(/\/$/, '');
    else if (value.endsWith('/')) value = value.slice(0, -1);
    return value;
  } catch {
    return '';
  }
}

export async function discover(row, options = {}) {
  const opts = resolveOptions(options);
  if (!row?.source?.url || !row.name) return [];
  const source = row.source;
  if (!['personal', 'faculty', 'college', 'lab', 'other'].includes(source.kind)) return [];
  let $;
  try {
    $ = await opts.page(source.url);
  } catch {
    return [];
  }
  sanitizeVisible($);

  const root = pickRoot($, source.kind === 'college' ? 'college' : source.kind === 'faculty' ? 'faculty' : 'other');
  const lines = contentLines($, root);
  const links = extractRawLinks($, root, lines, {
    url: source.url,
    absolute: opts.absolute,
    plainUrls: [],
    baseIsPersonal: source.kind === 'personal',
  });

  const kindOrder = { personal: 0, lab: 1, academic: 2, admissions: 3, teaching: 4 };
  const candidates = [];
  const seen = new Set();
  const selfAnchor = anchorFor(source.url);
  const ordered = links
    .filter(link => Object.hasOwn(kindOrder, link.kind))
    .sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind]);
  for (const link of ordered) {
    const anchor = anchorFor(link.url);
    if (!anchor || anchor === selfAnchor) continue;
    const key = anchor.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push(link);
    if (candidates.length >= 8) break;
  }

  const rows = [];
  for (const link of candidates) {
    let target;
    try {
      target = await opts.page(link.url);
    } catch {
      continue;
    }
    sanitizeVisible(target);
    const targetName = extractPageName(target);
    const targetTitle = pageTitleOf(target, link.title || row.name);
    const targetRoot = pickRoot(target, 'other');
    const targetLines = contentLines(target, targetRoot);
    if (targetLines.join(' ').length < 30) continue;
    const bodyText = targetLines.join('\n');
    if (/captcha|unusual traffic|not a robot|安全验证|验证码/i.test(bodyText) && bodyText.length < 1200) continue;

    let extracted;
    try {
      extracted = await extractFactsFromDom(target, {
        url: link.url,
        kind: link.kind,
        name: row.name,
        anchors: [anchorFor(link.url)],
        opts,
      });
    } catch {
      continue;
    }
    const text = opts.clean(target);
    if (text.length < 30) continue;
    const title = link.title || targetName || targetTitle || row.name;
    const made = opts.makeSource(
      {
        url: link.url,
        kind: link.kind,
        title,
        fulltext: true,
        ...(Object.keys(extracted.facts).length ? { facts: extracted.facts } : {}),
        ...(extracted.links.length ? { links: extracted.links } : {}),
      },
      text,
      link.url,
    );
    const rowsAnchor = anchorFor(link.url);
    rows.push({
      name: row.name,
      source: made,
      anchors: rowsAnchor ? [rowsAnchor] : [],
    });
  }
  return rows;
}

export const internals = {
  anchorFor,
  classifyLink,
  extractPageName,
  inferId,
  isIndependentSource,
  sectionKey,
};
