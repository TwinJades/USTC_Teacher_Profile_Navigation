import { absolute, makeSource, page as defaultPage } from '../lib/web.mjs';

// 中科大各院系官网教师名录采集器。
// 优先使用显式名录页，其余学院按学校“院系介绍”页自动发现师资页面。
// 不抓取 faculty.ustc.edu.cn 的教师详情，仅保留院系页面中已有的教师专属链接作为 anchors/links。

const SCHOOL_LIST_URL = 'https://www.ustc.edu.cn/yxjs.htm';

export const EXPLICIT_SITES = [
  {
    unit: '数学科学学院',
    home: 'https://math.ustc.edu.cn/',
    pages: ['https://math.ustc.edu.cn/azcp/list.htm'],
  },
  {
    unit: '物理学院',
    home: 'https://physics.ustc.edu.cn/',
    pages: ['https://physics.ustc.edu.cn/2026/0414/c12975a726612/page.htm'],
  },
  {
    unit: '物理学院',
    dept: '物理系',
    home: 'https://phys.ustc.edu.cn/',
    pages: [
      'https://phys.ustc.edu.cn/17657/list.htm',
      'https://phys.ustc.edu.cn/17658/list.htm',
      'https://phys.ustc.edu.cn/17659/list.htm',
    ],
  },
  {
    unit: '物理学院',
    dept: '近代物理系',
    home: 'https://mphy.ustc.edu.cn/',
    pages: [
      'https://mphy.ustc.edu.cn/2851/list.htm',
      'https://mphy.ustc.edu.cn/2844/list.htm',
      'https://mphy.ustc.edu.cn/wlxdzx/list.htm',
      'https://mphy.ustc.edu.cn/lzxxwlx_17993/list.htm',
    ],
  },
  {
    unit: '物理学院',
    dept: '天文学系',
    home: 'https://astro.ustc.edu.cn/',
    pages: ['https://astro.ustc.edu.cn/11388/list.htm'],
  },
  {
    unit: '物理学院',
    dept: '工程与应用物理系',
    home: 'https://eap.ustc.edu.cn/',
    pages: ['https://eap.ustc.edu.cn/15069/list.htm'],
  },
  {
    unit: '化学与材料科学学院',
    dept: '化学系',
    home: 'https://chem.ustc.edu.cn/',
    pages: ['https://chem.ustc.edu.cn/2476/list.htm'],
  },
  {
    unit: '化学与材料科学学院',
    dept: '化学物理系',
    home: 'https://dcp.ustc.edu.cn/',
    pages: ['https://dcp.ustc.edu.cn/4437/list.htm'],
  },
  {
    unit: '化学与材料科学学院',
    dept: '应用化学系',
    home: 'https://applchem.ustc.edu.cn/',
    pages: ['https://applchem.ustc.edu.cn/15350/list.htm'],
  },
  {
    unit: '化学与材料科学学院',
    dept: '材料科学与工程系',
    home: 'https://mse.ustc.edu.cn/',
    pages: [
      'https://mse.ustc.edu.cn/3333/list.htm',
      'https://mse.ustc.edu.cn/3331/list.htm',
    ],
  },
  {
    unit: '化学与材料科学学院',
    home: 'https://scms.ustc.edu.cn/',
    pages: ['https://scms.ustc.edu.cn/41111/list.htm'],
  },
  {
    unit: '工程科学学院',
    dept: '近代力学系',
    home: 'https://mech.ustc.edu.cn/',
    pages: [
      'https://mech.ustc.edu.cn/4591/list.htm',
      'https://mech.ustc.edu.cn/4590/list.htm',
      'https://mech.ustc.edu.cn/4589/list.htm',
      'https://mech.ustc.edu.cn/4588/list.htm',
    ],
  },
  {
    unit: '工程科学学院',
    dept: '精密机械与精密仪器系',
    home: 'https://pmpi.ustc.edu.cn/',
    pages: [
      'https://pmpi.ustc.edu.cn/js_19780/list.htm',
      'https://pmpi.ustc.edu.cn/fjs_19781/list.htm',
      'https://pmpi.ustc.edu.cn/trfyjy/list.htm',
    ],
  },
  {
    unit: '工程科学学院',
    dept: '热科学和能源工程系',
    home: 'https://tsee.ustc.edu.cn/',
    pages: [
      'https://tsee.ustc.edu.cn/3267/list.htm',
      'https://tsee.ustc.edu.cn/3266/list.htm',
    ],
  },
  {
    unit: '工程科学学院',
    dept: '安全科学与工程系',
    home: 'https://safetyse.ustc.edu.cn/',
    pages: [
      'https://safetyse.ustc.edu.cn/21567/list.htm',
      'https://safetyse.ustc.edu.cn/21568/list.htm',
    ],
  },
  {
    unit: '信息科学技术学院',
    dept: '电子工程与信息科学系',
    home: 'https://eeis.ustc.edu.cn/',
    pages: [
      'https://eeis.ustc.edu.cn/2648/list.htm',
      'https://eeis.ustc.edu.cn/2615/list.htm',
      'https://eeis.ustc.edu.cn/2585/list.htm',
      'https://eeis.ustc.edu.cn/2593/list.htm',
    ],
  },
  {
    unit: '信息科学技术学院',
    dept: '自动化系',
    home: 'https://auto.ustc.edu.cn/',
    pages: ['https://auto.ustc.edu.cn/25970/list.htm'],
  },
  {
    unit: '计算机科学与技术学院',
    also: ['信息与智能学部'],
    home: 'https://cs.ustc.edu.cn/',
    pages: [
      'https://cs.ustc.edu.cn/ys_23622/list.htm',
      'https://cs.ustc.edu.cn/js_23235/list.htm',
      'https://cs.ustc.edu.cn/trjs/list.htm',
      'https://cs.ustc.edu.cn/tryjy_23237/list.htm',
      'https://cs.ustc.edu.cn/fjs_23239/list.htm',
      'https://cs.ustc.edu.cn/trfyjy/list.htm',
      'https://cs.ustc.edu.cn/js_23242/list.htm',
      'https://cs.ustc.edu.cn/kzjs/list.htm',
    ],
  },
  {
    unit: '人工智能与数据科学学院',
    also: ['信息与智能学部'],
    home: 'https://saids.ustc.edu.cn/',
    pages: [
      'https://saids.ustc.edu.cn/zjs/list.htm',
      'https://saids.ustc.edu.cn/fjs/list.htm',
      'https://saids.ustc.edu.cn/jzbd/list.htm',
    ],
  },
  {
    unit: '网络空间安全学院',
    also: ['信息与智能学部'],
    home: 'https://cybersec.ustc.edu.cn/',
    pages: [
      'https://cybersec.ustc.edu.cn/ysjs/list.htm',
      'https://cybersec.ustc.edu.cn/zg/list.htm',
      'https://cybersec.ustc.edu.cn/fg_25039/list.htm',
      'https://cybersec.ustc.edu.cn/wpbd/list.htm',
      'https://cybersec.ustc.edu.cn/qt_26776/list.htm',
    ],
  },
  {
    unit: '集成电路学院、国家示范性微电子学院',
    also: ['信息与智能学部'],
    home: 'https://sme.ustc.edu.cn/',
    pages: [
      'https://sme.ustc.edu.cn/ys/list.htm',
      'https://sme.ustc.edu.cn/zdjswxnw_30996/list.htm',
      'https://sme.ustc.edu.cn/zdjswxnw_31000/list.htm',
      'https://sme.ustc.edu.cn/js/list.htm',
      'https://sme.ustc.edu.cn/trfyjy/list.htm',
    ],
  },
  {
    unit: '软件学院',
    also: ['信息与智能学部'],
    home: 'https://sse.ustc.edu.cn/',
    pages: ['https://sse.ustc.edu.cn/ynjs/list.htm'],
  },
  {
    unit: '地球和空间科学学院',
    home: 'https://ess.ustc.edu.cn/',
    pages: ['https://ess.ustc.edu.cn/ys_40122/list.htm'],
  },
  {
    unit: '生命科学与医学部',
    home: 'https://biomed.ustc.edu.cn/',
    pages: [
      'https://biomed.ustc.edu.cn/js/list.htm',
      'https://biomed.ustc.edu.cn/yjy/list.htm',
      'https://biomed.ustc.edu.cn/fjs/list.htm',
    ],
  },
  {
    unit: '生命科学学院',
    also: ['生命科学与医学部'],
    home: 'https://biox.ustc.edu.cn/',
    pages: [
      'https://biox.ustc.edu.cn/js/list.htm',
      'https://biox.ustc.edu.cn/fjs/list.htm',
    ],
  },
  {
    unit: '基础医学院',
    also: ['生命科学与医学部'],
    home: 'https://jcyx.ustc.edu.cn/',
    pages: [
      'https://jcyx.ustc.edu.cn/js/list.htm',
      'https://jcyx.ustc.edu.cn/fjs/list.htm',
      'https://jcyx.ustc.edu.cn/fyjy/list.htm',
      'https://jcyx.ustc.edu.cn/trfyjy/list.htm',
    ],
  },
  {
    unit: '临床医学院',
    also: ['生命科学与医学部'],
    home: 'https://lcyx.ustc.edu.cn/',
    pages: ['https://lcyx.ustc.edu.cn/ysfc/list.htm'],
  },
  {
    unit: '生物医学工程学院',
    also: ['生命科学与医学部'],
    home: 'https://bme.ustc.edu.cn/',
    pages: ['https://bme.ustc.edu.cn/js/list.htm'],
  },
  {
    unit: '科技商学院、管理学院',
    home: 'https://bs.ustc.edu.cn/',
    pages: ['https://bs.ustc.edu.cn/chinese/teachers.php?type=cl'],
  },
  {
    unit: '公共管理学院',
    home: 'https://sppm.ustc.edu.cn/',
    pages: ['https://sppm.ustc.edu.cn/szdw_35641/list.htm'],
  },
  {
    unit: '人文与社会科学学院',
    dept: '科技史与科技考古系',
    home: 'https://hsta.ustc.edu.cn/',
    pages: ['https://hsta.ustc.edu.cn/2770/list.htm'],
  },
  {
    unit: '人文与社会科学学院',
    dept: '科技传播系',
    home: 'https://stc.ustc.edu.cn/',
    pages: ['https://stc.ustc.edu.cn/4503/list.htm'],
  },
  {
    unit: '人文与社会科学学院',
    dept: '科技哲学系',
    home: 'https://sts.ustc.edu.cn/',
    pages: [
      'https://sts.ustc.edu.cn/js/list.htm',
      'https://sts.ustc.edu.cn/fjs/list.htm',
      'https://sts.ustc.edu.cn/szdw/list.htm',
    ],
  },
  {
    unit: '人文与社会科学学院',
    dept: '心理学系（筹）',
    home: 'https://psy.ustc.edu.cn/',
    pages: ['https://psy.ustc.edu.cn/zzjs/list.htm'],
  },
  {
    unit: '马克思主义学院',
    home: 'https://marx.ustc.edu.cn/',
    pages: [
      'https://marx.ustc.edu.cn/szgl/list.htm',
      'https://marx.ustc.edu.cn/spjs/list.htm',
    ],
  },
  {
    unit: '环境学院',
    home: 'https://soe.ustc.edu.cn/',
    pages: [
      'https://soe.ustc.edu.cn/ys_31333/list.htm',
      'https://soe.ustc.edu.cn/ys/list.htm',
      'https://soe.ustc.edu.cn/fjs/list.htm',
      'https://soe.ustc.edu.cn/43325/list.htm',
      'https://soe.ustc.edu.cn/jzjswbd/list.htm',
    ],
  },
  {
    unit: '核科学技术学院',
    home: 'https://www.snst.ustc.edu.cn/',
    pages: [
      'https://www.snst.ustc.edu.cn/41928/list.htm',
      'https://www.snst.ustc.edu.cn/41929/list.htm',
      'https://www.snst.ustc.edu.cn/41930/list.htm',
    ],
  },
  {
    unit: '未来技术学院',
    home: 'https://set.ustc.edu.cn/',
    pages: ['https://set.ustc.edu.cn/szdw/list.htm'],
  },
  {
    unit: '外语教学中心',
    home: 'https://le.ustc.edu.cn/',
    pages: ['https://le.ustc.edu.cn/qzjs/list.htm'],
  },
  {
    unit: '体育教学中心',
    home: 'https://www.tj.ustc.edu.cn/',
    pages: ['https://www.tj.ustc.edu.cn/1451/list.htm'],
  },
  {
    unit: '艺术教学中心',
    home: 'https://arts.ustc.edu.cn/',
    pages: ['https://arts.ustc.edu.cn/qzjs/list.htm'],
  },
  {
    unit: '环境科学与光电技术学院（科教融合学院）',
    home: 'https://env.ustc.edu.cn/',
    pages: ['https://env.ustc.edu.cn/9575/list.htm'],
  },
];

// ---------------------------------------------------------------------------
// 文本与姓名规范化
// ---------------------------------------------------------------------------

export function textOf(value) {
  return String(value ?? '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}

function joinCjk(value) {
  const raw = textOf(value);
  if (/^[\u3400-\u9fff·\s]+$/.test(raw)) {
    const compact = raw.replace(/\s+/g, '');
    return compact.length <= 4 ? compact : raw;
  }
  return raw.replace(/(?<=[\u3400-\u9fff·])\s+(?=[\u3400-\u9fff·])/g, '');
}

function unique(values) {
  const out = [];
  const seen = new Set();
  for (const value of values || []) {
    const text = textOf(value);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}

function compactObject(object) {
  for (const key of Object.keys(object)) {
    const value = object[key];
    if (Array.isArray(value) ? value.length === 0 : value === undefined || value === null || value === '') delete object[key];
  }
  return object;
}

function canonicalUrl(href, base) {
  const resolved = absolute(href, base);
  if (!resolved) return '';
  try {
    const url = new URL(resolved);
    url.hash = '';
    return url.href;
  } catch {
    return '';
  }
}

function stripHash(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function normalizeBlockText(value) {
  return String(value ?? '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/\r/g, '')
    .split('\n')
    .map(line => line.replace(/[\t ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

const BLOCK_TAGS = new Set([
  'P', 'DIV', 'LI', 'UL', 'OL', 'TR', 'TD', 'TH', 'DT', 'DD',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'SECTION', 'ARTICLE', 'ASIDE',
  'TABLE', 'DL', 'PRE', 'BLOCKQUOTE', 'MAIN', 'HEADER', 'FOOTER',
]);

export function blockText($, element) {
  const root = element?.length ? element[0] : element;
  const parts = [];
  const walk = node => {
    if (!node) return;
    if (node.type === 'text') {
      parts.push(node.data || '');
      return;
    }
    if (node.type !== 'tag') return;
    const tag = (node.tagName || '').toUpperCase();
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'IMG', 'IFRAME'].includes(tag)) return;
    if (tag === 'BR') {
      parts.push('\n');
      return;
    }
    const block = BLOCK_TAGS.has(tag);
    if (block) parts.push('\n');
    for (const child of node.children || []) walk(child);
    if (block) parts.push('\n');
  };
  walk(root);
  return normalizeBlockText(parts.join(''));
}

const TITLE_WORDS = [
  '高级工程师',
  '助理工程师',
  '实验师',
  '工程师',
  '特任副研究员',
  '特任研究员',
  '特任教授',
  '副研究员',
  '助理教授',
  '助理研究员',
  '博士生导师',
  '硕士生导师',
  '副教授',
  '研究员',
  '博士后',
  '教授',
  '讲师',
  '院士',
  '助教',
];
const TITLE_SUFFIX = '高级工程师|助理工程师|特任副研究员|特任研究员|特任教授|副研究员|助理教授|助理研究员|博士生导师|硕士生导师|副教授|研究员|博士后|实验师|工程师|教授|讲师|院士|助教|博导|硕导';
const TITLE_RE = new RegExp(TITLE_WORDS.join('|'), 'g');
const ROLE_RE = /(?:副院长|院长|党委副书记|党委书记|副书记|书记|副系主任|系主任|执行主任|副主任|主任|副所长|所长|副部长|部长|理事长|秘书长)/g;
const CATEGORY_RE = /^(正高级|副高级|正高|副高|中级及以下|中级|其他|全职|兼职|外聘|客座|双聘|退休|荣休|离休)$/;

const STOP_WORDS = [
  '姓名',
  '名字',
  '职称',
  '学位',
  '学历',
  '学士',
  '理学',
  '工学',
  '文学',
  '序号',
  '性别',
  '出生',
  '电子信箱',
  '备注',
  'Name',
  'Title',
  'Degree',
  'Phone',
  '登录',
  '注册',
  '中文版',
  '繁体',
  '工程师',
  '实验师',
  '教授',
  '副教授',
  '讲师',
  '研究员',
  '院士',
  '导师',
  '博士',
  '硕士',
  '名单',
  '名录',
  '队伍',
  '师资',
  '教师',
  '老师',
  '学院',
  '大学',
  '中学',
  '小学',
  '中心',
  '实验室',
  '研究院',
  '研究所',
  '方向',
  '邮箱',
  '邮件',
  '电话',
  '传真',
  '办公',
  '主页',
  '简介',
  '详情',
  '更多',
  '查看',
  '了解',
  '首页',
  '招生',
  '联系',
  '更新',
  '时间',
  '日期',
  '新闻',
  '通知',
  '公告',
  '学术',
  '报告',
  '活动',
  '人才',
  '引进',
  '团队',
  '课题',
  '成员',
  '管理',
  '党委',
  '书记',
  '院长',
  '校长',
  '委员',
  '学生',
  '教学',
  '教务',
  '科研',
  '实验',
  '平台',
  '资源',
  '下载',
  '服务',
  '校友',
  '捐赠',
  '招聘',
  '就业',
  '研究生',
  '本科',
  '继续',
  '教育',
  '行政',
  '辅导员',
  '班主任',
  '学科',
  '专业',
  '课程',
  '荣誉',
  '奖励',
  '退休',
  '荣休',
  '离休',
  '兼职',
  '客座',
  '双聘',
  '外聘',
  '全职',
  '正高',
  '副高',
  '中级',
  '其他',
  '讲席',
  '特任',
  '准聘',
  '长聘',
  '岗位',
  '负责',
  '主要',
  '个人',
  '信息',
  '情况',
  '地址',
  '邮编',
  '上一页',
  '下一页',
  '第一页',
  '尾页',
  '页码',
  '每页',
  '记录',
  '总共',
  '跳转',
  '研究',
  '概况',
  '机构',
  '设置',
  '领导',
  '合作',
  '交流',
  '党建',
  '思政',
  '政策',
  '文件',
  '公开',
  '工作',
  '组织',
  '制度',
  '规章',
  '人事',
  '财务',
  '资产',
  '后勤',
  '工会',
  '团委',
  '保卫',
  '国际',
  '基金',
  '档案',
  '图书',
  '规划',
  '审计',
  '宣传',
  '统战',
  '巡察',
  '综合',
  '党政',
  '总支',
  '支部',
  '党员',
  '教职工',
  '留学生',
  '评估',
  '督导',
  '质量',
  '创新',
  '创业',
  '竞赛',
  '实践',
  '基地',
  '项目',
  '成果',
  '专利',
  '论文',
  '著作',
  '会议',
  '讲座',
  '论坛',
  '沙龙',
  '专题',
  '专栏',
  '图片',
  '视频',
  '链接',
  '友情',
  '指南',
  '地图',
  '版权',
  '备案',
  '许可',
  '隐私',
  '条款',
  '帮助',
  '反馈',
  '关于',
  '我们',
  '返回',
  '顶部',
  '艺术家',
  '驻校',
  '统计与',
  '金融系',
  '有机化学系',
  '埃尔朗根',
  '晋升',
  '提前',
  '独立',
  '年至',
  'English',
  'Fellow',
  'IEEE',
  'Office',
  'Hour',
  'Email',
  'Homepage',
  'Professor',
  'Dean',
  'Director',
  'University',
  'Department',
  'School',
  'College',
  'Center',
  'Institute',
  'Academy',
  'Research',
  'Science',
  'Engineering',
  'Technology',
  'Chinese',
  'China',
];

function canonicalTitle(word) {
  if (word === '博导') return '博士生导师';
  if (word === '硕导') return '硕士生导师';
  return word;
}

function extractTitles(text) {
  const value = String(text ?? '');
  const found = [];
  for (const match of value.matchAll(TITLE_RE)) found.push(match[0]);
  for (const match of value.matchAll(/博导|硕导/g)) {
    if (match[0] === '博导') found.push('博士生导师');
    else found.push('硕士生导师');
  }
  return unique(found.map(canonicalTitle));
}

function extractRoles(text) {
  const value = String(text ?? '');
  return unique([...value.matchAll(ROLE_RE)].map(match => match[0]));
}

export function isPersonName(value) {
  const name = textOf(value);
  if (!name || name.length < 2 || name.length > 40) return false;
  if (/[\d@/\\|<>{}[\]"=+*#%^&!?]/.test(name)) return false;
  if (/[系部处室组科所馆站办]$/.test(name) && name.length >= 3) return false;
  if (name.length >= 5 && /[与及]/.test(name)) return false;
  if (/^(?:年|月|日|第|共|为|是|有|在|及|和|与|等)/.test(name)) return false;
  if (/[\u3400-\u9fff]/.test(name)) {
    const cjk = /^[\u3400-\u9fff·]{2,6}$/;
    const mixed = /^[\u3400-\u9fff·]{2,6}\s+[A-Za-z][A-Za-z'’.-]*(?:\s+[A-Za-z][A-Za-z'’.-]*)*$/;
    if (!cjk.test(name) && !mixed.test(name)) return false;
  } else {
    if (!/^[A-Z][A-Za-z'’.-]*(?:\s+[A-Za-z][A-Za-z'’.-]*)+$/.test(name)) return false;
    const tokens = name.split(/\s+/);
    if (tokens.some(token => token.replace(/[^A-Za-z]/g, '').length < 2)) return false;
  }
  const lower = name.toLowerCase();
  for (const word of STOP_WORDS) {
    if (name.includes(word)) return false;
    if (/^[A-Za-z]+$/.test(word) && lower.includes(word.toLowerCase())) return false;
  }
  return true;
}

function roleNoteInfo(note) {
  const value = textOf(note);
  if (!value) return null;
  if (/^(双聘|兼职|客座|外聘|全职)$/.test(value)) return { roles: [value], titles: [] };
  const titles = extractTitles(value);
  if (titles.length && value.replace(new RegExp(TITLE_SUFFIX, 'g'), '').replace(/[^\u3400-\u9fffA-Za-z]/g, '') === '') {
    return { roles: [], titles };
  }
  return null;
}

// 解析单个姓名（可带职称后缀、括号标注、首尾序号/日期）
export function parseNameToken(raw) {
  let value = textOf(raw);
  if (!value) return null;
  const annotations = [];
  value = value.replace(/^(?:姓名|Name)\s*[：:]\s*/i, '');
  value = value.replace(/^[：:\d\s.、)）·•\-_*>]+/, '').trim();
  if (!value) return null;
  let unknownAnnotation = false;
  value = value.replace(/[（(]\s*([^）)]{1,20})\s*[）)]\s*$/g, (_, note) => {
    const info = roleNoteInfo(note);
    if (info) annotations.push(...info.roles.map(item => ({ type: 'role', value: item })), ...info.titles.map(item => ({ type: 'title', value: item })));
    else unknownAnnotation = true;
    return '';
  }).trim();
  if (unknownAnnotation) return null;
  value = value.replace(/\d{4}[-/.年]\d{1,2}(?:[-/.月]\d{1,2}日?)?.*$/, '').trim();
  value = value.replace(/[\s*＊※†‡]+$/, '').trim();
  if (!value) return null;

  let titles = [];
  const roleMatch = value.match(new RegExp(`^(.{2,40}?)\\s*(${TITLE_SUFFIX})$`));
  if (roleMatch) {
    const base = joinCjk(roleMatch[1]);
    if (isPersonName(base)) {
      value = base;
      titles = extractTitles(roleMatch[2]);
    }
  }
  if (!titles.length) value = joinCjk(value);
  value = value.replace(/\s+/g, ' ').trim();
  if (!isPersonName(value)) return null;

  const roles = [];
  for (const annotation of annotations) {
    if (annotation.type === 'role') roles.push(annotation.value);
    else titles.push(annotation.value);
  }
  return { name: value, titles: unique(titles), roles: unique(roles) };
}

export function splitList(value) {
  const text = normalizeBlockText(String(value ?? '').replace(/&nbsp;/gi, ' '));
  const pieces = [];
  for (const line of text.split('\n')) {
    const cleaned = line.replace(/^(?:主要)?(?:研究方向|研究领域|研究兴趣|方向|专业方向|学科方向)\s*[：:]\s*/, '').replace(/^[\d]+[.、)）]\s*/, '').trim();
    if (!cleaned) continue;
    const numbered = /^\d+[.、)）]\s*/.test(cleaned) || /\s+\d+[.、)）]/.test(cleaned);
    const parts = numbered ? cleaned.split(/\s*(?=\d+[.、)）]\s*)/) : cleaned.split(/[；;、|]/);
    for (const part of parts) {
      const item = part.replace(/^[\d]+[.、)）]\s*/, '').replace(/^[，,；;]+|[，,；;。]+$/g, '').trim();
      if (item && item.length <= 200 && !/^(?:查看更多|了解详情|查看详情|更多)$/.test(item)) pieces.push(item);
    }
  }
  return unique(pieces);
}

function cleanLabel(value) {
  return textOf(value).replace(/[：:]\s*$/, '').trim();
}

export function roleLabelInfo(label) {
  const raw = cleanLabel(label);
  if (!raw || raw.length > 40) return null;
  const flat = raw.replace(/\s+/g, '');
  if (!flat) return null;

  if (/^正高级/.test(flat) || flat === '正高') return { titles: [], roles: ['正高级'], category: true };
  if (/^副高级/.test(flat) || flat === '副高') return { titles: [], roles: ['副高级'], category: true };
  if (/^中级/.test(flat)) return { titles: [], roles: ['中级及以下'], category: true };
  if (CATEGORY_RE.test(flat)) return { titles: [], roles: [flat], category: true };

  let body = flat;
  const extraRoles = [];
  for (;;) {
    const qualifier = body.match(/^(兼职|外聘|客座|双聘|全职|专职|荣誉|讲席|特聘)(.+)$/);
    if (!qualifier) break;
    extraRoles.push(qualifier[1]);
    body = qualifier[2];
  }
  const titles = extractTitles(body.replace(/博导/g, '博士生导师').replace(/硕导/g, '硕士生导师'));
  if (!titles.length) return null;
  const stripped = body.replace(new RegExp(TITLE_SUFFIX, 'g'), '').replace(/博导|硕导/g, '').replace(/[^\u3400-\u9fffA-Za-z]/g, '');
  if (stripped && !/^(?:及以上|及以下|等|等系列|系列|老师|教师|人员)$/.test(stripped)) return null;
  const joined = [...extraRoles, ...titles];
  if (titles.length === 1) return { titles, roles: extraRoles, category: false };
  if (titles.includes('教授') && titles.includes('博士生导师') && titles.length === 2) {
    return { titles, roles: extraRoles, category: false };
  }
  if (titles.includes('副教授') && titles.includes('硕士生导师') && titles.length === 2) {
    return { titles, roles: extraRoles, category: false };
  }
  // 多职称并列的分类页（如“教授/研究员/特任研究员”）：保留原文分类，避免给每人同时安上所有职称
  return { titles: [], roles: [raw.replace(/\s+/g, '')], category: true };
}

export function pageTitleRoles(title) {
  const raw = textOf(title);
  if (!raw) return { titles: [], roles: [] };
  const exact = raw.split(/\s*[-|_—]\s*/)[0];
  const info = roleLabelInfo(exact);
  if (info) return { titles: info.titles || [], roles: info.roles || [] };
  if (/(?:正高级|正高)职称?/.test(exact)) return { titles: [], roles: ['正高级'] };
  if (/(?:副高级|副高)职称?/.test(exact)) return { titles: [], roles: ['副高级'] };
  if (/中级(?:及以下)?职称/.test(exact)) return { titles: [], roles: ['中级及以下'] };
  if (/博导/.test(exact) && /(?:招生|名单|信息|名录|导师|教师|师资)/.test(exact)) {
    return { titles: ['博士生导师'], roles: [] };
  }
  if (/院士/.test(exact) && /(?:风采|名单|介绍|队伍)/.test(exact)) return { titles: ['院士'], roles: [] };
  return { titles: [], roles: [] };
}

// ---------------------------------------------------------------------------
// 标签字段解析
// ---------------------------------------------------------------------------

const LABEL_WORDS = [
  '主要专业方向',
  '主要研究方向',
  '研究方向',
  '研究领域',
  '研究兴趣',
  '学科方向',
  '专业方向',
  '招生方向',
  '招生情况',
  '招生信息',
  '联系邮箱',
  '电子邮箱',
  '电子邮件',
  '电子信箱',
  '邮箱',
  'E-mail',
  'Email',
  '联系电话',
  '办公电话',
  '电话',
  '手机',
  '办公地点',
  '办公地址',
  '办公室',
  '个人主页',
  '主页',
  '职称',
  '职务',
  '导师类型',
  '所属单位',
  '单位',
  '荣誉',
  '获奖',
  '备注',
].join('|');
const LABEL_LINE_RE = new RegExp(`^(主要专业方向|主要研究方向|研究方向|研究领域|研究兴趣|学科方向|专业方向|招生方向|招生情况|招生信息|联系邮箱|电子邮箱|电子邮件|电子信箱|邮箱|E-?mail|联系电话|办公电话|电话|手机|办公地点|办公地址|办公室|个人主页|主页|职称|职务|导师类型|所属单位|单位|荣誉|获奖|备注|(?:20\\d{2}年)?(?:研究生)?招生(?:情况|信息|方向)?)[：:]\\s*(.*)$`, 'i');
const LABEL_ANY_RE = new RegExp(`(?:${LABEL_WORDS}|(?:20\\d{2}年)?(?:研究生)?招生(?:情况|信息|方向)?)[：:]`, 'i');
const NOISE_LINE_RE = /^(?:查看更多|了解详情|查看详情|更多|更多详情|返回|返回顶部|首页|上一页|下一页|第一页|尾页|>>|>)$/;

function splitInlineLabels(text) {
  const labelPattern = new RegExp(`(?:${LABEL_WORDS}|(?:20\\d{2}年)?(?:研究生)?招生(?:情况|信息|方向)?)[：:]`, 'g');
  const out = [];
  for (const line of String(text ?? '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const starts = [...trimmed.matchAll(labelPattern)].map(match => match.index);
    if (!starts.length) {
      out.push(trimmed);
      continue;
    }
    let previous = 0;
    for (const start of starts) {
      if (start > previous) {
        const piece = trimmed.slice(previous, start).trim();
        if (piece) out.push(piece);
      }
      previous = start;
    }
    const tail = trimmed.slice(previous).trim();
    if (tail) out.push(tail);
  }
  return out;
}
function normalizeLabelWord(label) {
  const flat = cleanLabel(label).replace(/\s+/g, '');
  if (/^E-?mail$/i.test(flat)) return '邮箱';
  if (/^Email$/i.test(flat)) return '邮箱';
  if (/主页/.test(flat)) return '个人主页';
  if (/^招生/.test(flat) || /招生(?:情况|信息|方向)$/.test(flat) || /^\d{4}年.*招生/.test(flat)) return '招生';
  if (/职称/.test(flat)) return '职称';
  if (/职务/.test(flat)) return '职务';
  if (/导师类型/.test(flat)) return '导师类型';
  if (/单位/.test(flat)) return '单位';
  if (/研究方向|研究领域|研究兴趣|专业方向|学科方向/.test(flat)) return '方向';
  if (/邮箱|电子邮件|电子信箱/.test(flat)) return '邮箱';
  if (/电话|手机/.test(flat)) return '电话';
  if (/办公地点|办公地址|办公室/.test(flat)) return '办公地点';
  if (/荣誉|获奖/.test(flat)) return '荣誉';
  return flat;
}

function extractLabeledFields(rawText) {
  const result = {
    directions: [],
    emails: [],
    phones: [],
    offices: [],
    titles: [],
    roles: [],
    disciplines: [],
    units: [],
    recruitment: [],
    honors: [],
    homepage: [],
  };
  const lines = splitInlineLabels(normalizeBlockText(rawText));
  const consumed = new Set();
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(LABEL_LINE_RE);
    if (!match) continue;
    const labelRaw = match[1];
    const label = normalizeLabelWord(labelRaw);
    let value = textOf(match[2]);
    if (!value) {
      const parts = [];
      for (let next = index + 1; next < lines.length && parts.length < 5; next++) {
        const line = lines[next];
        if (LABEL_LINE_RE.test(line) || LABEL_ANY_RE.test(line) || NOISE_LINE_RE.test(line)) break;
        if (/^(?:信息)?更新时间|发布时间|更新日期|招生季|截至/.test(line)) break;
        if (line.length > 120) break;
        parts.push(line);
        consumed.add(next);
      }
      value = parts.join('\n').trim();
    }
    if (!value) continue;
    if (label === '方向') result.directions.push(...splitList(value));
    else if (label === '邮箱') {
      for (const email of value.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) result.emails.push(email[0].toLowerCase());
    } else if (label === '电话') {
      for (const phone of value.matchAll(/(?:\+?86[-\s]?)?(?:0\d{2,3}[-\s]?)?\d{7,8}|1[3-9]\d{9}/g)) {
        const cleaned = textOf(phone[0]);
        if (cleaned.replace(/\D/g, '').length >= 7) result.phones.push(cleaned);
      }
    } else if (label === '办公地点') result.offices.push(textOf(value));
    else if (label === '职称') result.titles.push(...extractTitles(value.replace(/\s+/g, '')));
    else if (label === '职务' || label === '导师类型') {
      result.titles.push(...extractTitles(value.replace(/\s+/g, '')));
      result.roles.push(...value.split(/[、，,/]/).map(textOf).filter(item => item && !extractTitles(item).length));
    } else if (label === '单位') {
      for (const unit of value.split(/[；;、/\n]/).map(textOf)) if (unit.length >= 2 && unit.length <= 40) result.units.push(unit);
    } else if (label === '招生') {
      const line = `${labelRaw.replace(/[：:]\s*$/, '')}：${textOf(value)}`;
      result.recruitment.push(line);
    } else if (label === '荣誉') result.honors.push(...splitList(value));
    else if (label === '专业') result.disciplines.push(...splitList(value));
    else if (label === '个人主页') {
      const url = canonicalUrl(textOf(value));
      if (url) result.homepage.push(url);
    }
  }
  // “专业/学科”标签未在 LABEL_WORDS 中时也按列处理；这里保留对原始文本中 Email 的兜底
  return result;
}

function extractEmails(text) {
  const found = [];
  for (const match of String(text ?? '').matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
    found.push(match[0].toLowerCase());
  }
  return unique(found);
}

// ---------------------------------------------------------------------------
// 链接识别
// ---------------------------------------------------------------------------

const PERSONAL_HOST_RE = /(?:^|\.)(?:github\.io|gitlab\.io|sites\.google\.com|google\.com|wixsite\.com|wordpress\.com|weebly\.com|notion\.site|researchgate\.net|orcid\.org)$/i;

function isUstcHost(host) {
  return /(?:^|\.)ustc\.edu\.cn$/i.test(host);
}

function isArticleDetailUrl(url) {
  const path = url.pathname;
  return (
    /\/(?:19|20)\d{2}\/\d{4}\/c\d+a\d+\/page\.htm$/i.test(path) ||
    /\/info\/\d+\/\d+\.htm$/i.test(path) ||
    /\/profile-\d+\.html$/i.test(path)
  );
}

function isFacultyProfileUrl(url) {
  if (url.hostname.toLowerCase() !== 'faculty.ustc.edu.cn') return false;
  if (/\.jsp$/i.test(url.pathname) || /\/system\//i.test(url.pathname)) return false;
  const parts = url.pathname.split('/').filter(Boolean);
  return parts.length >= 1 && /^[a-z0-9_]+$/i.test(parts[0]);
}

function classifyLink($, anchor, url, baseHost, name) {
  const host = url.hostname.toLowerCase();
  if (isFacultyProfileUrl(url)) return 'faculty';
  if (isArticleDetailUrl(url)) return 'college';
  const context = textOf(`${$(anchor).attr('title') || ''} ${$(anchor).text()} ${$(anchor).closest('.info-item,.cle,.info,.text').text()}`);
  const personalLabel = /个人主页|主页|Homepage|Personal/i.test(context);
  if (personalLabel && !/faculty\.ustc\.edu\.cn$/i.test(host)) return 'personal';
  if (PERSONAL_HOST_RE.test(host)) return 'personal';
  if (host === baseHost && isAcademicProfilePath(url)) return 'college';
  return '';
}

function isAcademicProfilePath(url) {
  const path = url.pathname;
  if (/\/(?:list|list\d+)\.(?:htm|psp)$/i.test(path)) return false;
  if (/\/(?:index|main)\.(?:htm|psp|html)$/i.test(path)) return false;
  if (/\/szdw|\/js_|\/fjs|\/zg\/|\/fg_/i.test(path)) return false;
  return /\/teacher|\/faculty|\/people|\/person|\/profile|\/detail|\/content\/\d+/i.test(path);
}

function collectTeacherLinks($, container, baseUrl, name) {
  const baseHost = (() => {
    try {
      return new URL(baseUrl).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();
  const links = [];
  const seen = new Set();
  $(container)
    .find('a[href]')
    .addBack('a[href]')
    .each((_, anchor) => {
      const href = $(anchor).attr('href');
      if (!href || /^(?:#|javascript:|mailto:|tel:)/i.test(href.trim())) return;
      const url = canonicalUrl(href, baseUrl);
      if (!url) return;
      let parsed;
      try {
        parsed = new URL(url);
      } catch {
        return;
      }
      const kind = classifyLink($, anchor, parsed, baseHost, name);
      if (!kind) return;
      if (seen.has(url)) return;
      seen.add(url);
      const title = kind === 'faculty' ? `${name} 教师主页` : kind === 'personal' ? `${name} 个人主页` : `${name} 个人页面`;
      links.push({ kind, title, url });
    });
  return links;
}

function articleIdentity(url) {
  try {
    const { pathname } = new URL(url);
    const wisedu = pathname.match(/\/(?:19|20)\d{2}\/\d{4}\/c\d+a(\d+)\/page\.htm$/i);
    if (wisedu) return `a${wisedu[1]}`;
    const info = pathname.match(/\/info\/\d+\/(\d+)\.htm$/i);
    if (info) return `i${info[1]}`;
  } catch {}
  return '';
}

function sameTeacherUrl(left, right) {
  if (!left || !right) return true;
  if (left === right) return true;
  const a = articleIdentity(left);
  const b = articleIdentity(right);
  return Boolean(a && b && a === b);
}

function linkListFromUrls(urls, name) {
  return urls.map(url => {
    try {
      const parsed = new URL(url);
      if (isFacultyProfileUrl(parsed)) return { kind: 'faculty', title: `${name} 教师主页`, url };
      if (isArticleDetailUrl(parsed)) return { kind: 'college', title: `${name} 个人页面`, url };
    } catch {}
    return { kind: 'personal', title: `${name} 个人主页`, url };
  });
}

// ---------------------------------------------------------------------------
// 页面内容定位与角色标题
// ---------------------------------------------------------------------------

const NOISE_SELECTOR =
  'nav,footer,noscript,.sub-nav,.sub-menu,.menu-item,.sub-item,.menu-link,.sub-link,.nav-item,.top-nav,.main-nav,.footer-nav,.header-nav,.side-nav,.site-nav,.nav-menu,.nav_list,.nav-list,.menu-list,.menu_list,.menu-box,.col-menu,.col_menu,.wp_listcolumn,.wp_paging,.pagination,.page_nav,.pager,.pages,.breadcrumb,.position,.searchbox,.login,.share,.toolbar,.friend,.friend-link,.links,.copyright,.site-lang,.bottom,.site-footer,.site-header,.topbar,.top-bar';

const ROOT_SELECTORS = [
  '.wp_articlecontent',
  '.wp_article_list_table',
  '.wp_article_list',
  '.cas_content',
  '.col_news_con',
  '.col-news-con',
  '.col-news-list',
  '.col_news_list',
  '.col-news',
  '.news_list',
  '.paging_content',
  '.TeacherList',
  '.TeacherList_01',
  '.TeamList',
  '.teachers',
  '.Teather',
  '.TeatherBox',
  '.singer-content-box',
  '.right-new-content-box',
  '.group-content-box',
  '.Teache_item',
  '.TeacherNew',
  '.szdwCon',
  '.MainRight',
  '.Content',
  '.teacher',
  '.view_bg',
  '.szlistbox',
  '.faculty-directory',
  '.article-content',
  '#vsb_content',
  '#wp_content_w6_0',
  '#wp_news_w6',
  'main',
  'article',
];

function isExcluded($, element) {
  const hit = $(element).closest(NOISE_SELECTOR);
  return Boolean(hit.length);
}

function isNavigationUrl(url, baseUrl) {
  try {
    const target = new URL(url);
    const base = new URL(baseUrl);
    if (target.hostname !== base.hostname) return false;
    const path = target.pathname;
    if (path === '/' || /\/$/.test(path)) return true;
    if (/\/(?:list|index|main|default)\.(?:htm|html|psp|aspx|jsp)$/i.test(path)) return true;
    if (/\/(?:search|login|download|tag|tags|category)\b/i.test(path)) return true;
    return false;
  } catch {
    return false;
  }
}

function insideHandled($, element, handledBlocks, handledTables) {
  let node = element;
  while (node && node.type === 'tag') {
    if (handledBlocks?.has(node) || handledTables?.has(node)) return true;
    node = node.parent;
  }
  return false;
}

function scoreRoot($, element) {
  const $root = $(element);
  let score = 0;
  $root.find('table').each((_, table) => {
    const head = textOf($(table).find('tr').slice(0, 4).text()).replace(/\s+/g, '');
    if (/姓名|Name/.test(head)) score += 40;
  });
  score += $root.find('[class*="faculty-directory-name"],.card-title,.news_title,.news_tt,.Article_Title,.tit,.ti,.cnname,.szbt,.teaName,.name,p.name').length * 3;
  $root.find('a[href]').each((_, anchor) => {
    if (parseNameToken($(anchor).attr('title') || $(anchor).text())) score += 1;
  });
  score += Math.min(10, Math.floor(textOf($root.text()).length / 200));
  return score;
}

export function findContentRoot($) {
  const preferred = $('.wp_articlecontent').toArray().filter(element => !isExcluded($, element) && textOf($(element).text()).length >= 4);
  if (preferred.length) {
    preferred.sort((a, b) => textOf($(b).text()).length - textOf($(a).text()).length);
    return $(preferred[0]);
  }
  let best = null;
  let bestScore = -1;
  for (const selector of ROOT_SELECTORS) {
    $(selector).each((_, element) => {
      if (isExcluded($, element)) return;
      const score = scoreRoot($, element);
      if (score > bestScore) {
        best = element;
        bestScore = score;
      }
    });
  }
  if (best) return $(best);
  return $('body');
}

function findRoleLabelIn($, element) {
  const candidates = [element];
  $(element)
    .find('h1,h2,h3,h4,h5,h6,strong,b,dt,.title,.dbt,.Column_Name,.column-name,.column-title,.tt,.section-title,span[style*="bold"],span[style*="font-weight"]')
    .each((_, node) => candidates.push(node));
  for (const node of candidates) {
    const raw = textOf($(node).text());
    if (!raw || raw.length > 40) continue;
    if (parseNameToken(raw)) continue;
    const info = roleLabelInfo(raw);
    if (info && (info.titles.length || info.roles.length)) return raw;
  }
  return '';
}

function nearestRoleLabel($, element, stopElement) {
  let node = element;
  const boundary = stopElement || $('body')[0];
  let guard = 0;
  while (node && node !== boundary && guard++ < 40) {
    let sibling = $(node).prev();
    let siblingGuard = 0;
    while (sibling.length && siblingGuard++ < 12) {
      const label = findRoleLabelIn($, sibling[0]);
      if (label) return label;
      sibling = sibling.prev();
    }
    node = $(node).parent()[0];
  }
  return '';
}

// ---------------------------------------------------------------------------
// 表格解析
// ---------------------------------------------------------------------------

const HEADER_MATCHERS = {
  name: /^(?:博导姓名|导师姓名|教师姓名|姓名|名字|name)$/i,
  title: /^(?:职称|专业职称|职务|岗位|导师类型|类别)$/,
  directions: /^(?:研究方向|研究领域|主要研究方向|研究兴趣|方向)$/,
  emails: /^(?:电子邮件|电子邮箱|电子信箱|邮箱|e-?mail)$/i,
  phones: /^(?:联系电话|办公电话|电话|手机)$/,
  offices: /^(?:办公地点|办公室|办公地址)$/,
  disciplines: /^(?:专业|学科|学科方向|所在专业|专业方向)$/,
  recruitment: /^(?:招生|招生情况|招生信息)$/,
};

function headerKey(text) {
  return textOf(text).replace(/\s+/g, '').toLowerCase();
}

function parseHeaderRow($, row) {
  const cells = $(row).children('td,th').toArray();
  const columns = {};
  let nameCount = 0;
  cells.forEach((cell, index) => {
    const key = headerKey($(cell).text());
    for (const [field, regex] of Object.entries(HEADER_MATCHERS)) {
      if (!columns[field] && regex.test(key)) {
        columns[field] = index;
        if (field === 'name') nameCount++;
      }
    }
  });
  return nameCount ? columns : null;
}

function cellTexts($, row) {
  return $(row)
    .children('td,th')
    .toArray()
    .map(cell => ({ element: cell, text: textOf($(cell).text()), block: blockText($, cell), colspan: Math.max(1, Number($(cell).attr('colspan')) || 1) }));
}

function titlesFromCell(value) {
  const cleaned = textOf(value).replace(/\s+/g, '');
  if (!cleaned) return [];
  const titles = [];
  for (const part of cleaned.split(/[、，,/；;]/)) {
    titles.push(...extractTitles(part));
    if (/^(?:正高|副高|中级及以下|其他|全职|兼职|客座|外聘|双聘)$/.test(part)) titles.push(part);
  }
  return unique(titles);
}

function parseStandardTables($, root, ctx, addEntry, handledTables) {
  root.find('table').each((_, table) => {
    if (isExcluded($, table)) return;
    const rows = $(table).find('tr').toArray();
    if (rows.length < 2) return;
    let headerIndex = -1;
    let columns = null;
    for (let index = 0; index < Math.min(rows.length, 5); index++) {
      const header = parseHeaderRow($, rows[index]);
      if (header) {
        headerIndex = index;
        columns = header;
        break;
      }
    }
    if (!columns || headerIndex < 0) return;
    handledTables?.add(table);
    let sectionLabel = '';
    for (let index = 0; index < headerIndex; index++) {
      const cells = cellTexts($, rows[index]);
      if (cells.length === 1) {
        const label = textOf(cells[0].text);
        if (label && roleLabelInfo(label)) sectionLabel = label;
      }
    }
    for (let index = headerIndex + 1; index < rows.length; index++) {
      const row = rows[index];
      const cells = cellTexts($, row);
      if (!cells.length) continue;
      if (parseHeaderRow($, row)) continue;
      const totalSpan = cells.reduce((sum, cell) => sum + cell.colspan, 0);
      if (cells.length === 1 || (cells.length <= 2 && cells[0].colspan >= Math.max(2, totalSpan - 1))) {
        const label = textOf(cells.map(cell => cell.text).join(' '));
        if (label && roleLabelInfo(label)) sectionLabel = label;
        continue;
      }
      const nameCell = cells[columns.name];
      if (!nameCell) continue;
      const nameInfo = parseNameToken(nameCell.text);
      if (!nameInfo) continue;
      const name = nameInfo.name;
      const rowText = normalizeBlockText(cells.map(cell => cell.block).filter(Boolean).join('\n'));
      if (!rowText) continue;
      const links = collectTeacherLinks($, row, ctx.url, name);
      const urls = unique(links.map(link => link.url));
      const titles = [...nameInfo.titles];
      const roles = [...nameInfo.roles];
      if (columns.title !== undefined) titles.push(...titlesFromCell(cells[columns.title]?.text || ''));
      const explicit = {
        titles,
        roles,
        directions: columns.directions !== undefined ? splitList(cells[columns.directions]?.text || '') : [],
        emails: columns.emails !== undefined ? extractEmails(cells[columns.emails]?.text || '') : [],
        phones: columns.phones !== undefined ? unique((cells[columns.phones]?.text || '').match(/(?:\+?86[-\s]?)?(?:0\d{2,3}[-\s]?)?\d{7,8}|1[3-9]\d{9}/g) || []) : [],
        offices: columns.offices !== undefined ? unique([cells[columns.offices]?.text || '']) : [],
        disciplines: columns.disciplines !== undefined ? splitList(cells[columns.disciplines]?.text || '') : [],
        recruitment: columns.recruitment !== undefined && cells[columns.recruitment]?.text ? [`${textOf($(rows[headerIndex]).children('td,th').eq(columns.recruitment).text())}：${cells[columns.recruitment].text}`] : [],
      };
      addEntry({ nameInfo, rawText: rowText, links, urls, explicit, sectionLabel });
    }
  });
}

function parseTextTables($, root, ctx, addEntry, handledTables) {
  root.find('table').each((_, table) => {
    if (isExcluded($, table)) return;
    if (handledTables?.has(table)) return;
    const rows = $(table).find('tr').toArray();
    if (rows.length < 2 || rows.length > 80) return;
    for (let index = 0; index < Math.min(rows.length, 5); index++) {
      if (parseHeaderRow($, rows[index])) return;
    }
    const collected = [];
    for (const row of rows) {
      const cells = $(row).children('td,th').toArray();
      if (cells.length < 1 || cells.length > 6) continue;
      for (const cell of cells) {
        const cellText = textOf($(cell).text());
        if (!cellText || cellText.length > 160) continue;
        const match = cellText.match(/^((?:[\u3400-\u9fff·]\s*){2,6}|[A-Z][A-Za-z’\x27.-]*(?:\s+[A-Z][A-Za-z’\x27.-]*)+)\s+(?=[^\s])(.+)$/);
        if (!match) continue;
        const nameInfo = parseNameToken(match[1]);
        if (!nameInfo) continue;
        const remainder = match[2].trim();
        if (!remainder || (cells.length === 1 && /^[\u3400-\u9fff·，,；;。\s]+$/.test(remainder) && remainder.length < 4)) continue;
        if (!/(?:教授|导师|博导|硕导|研究员|院士|讲师|博士后|工程师|实验师|博士|硕士|主任|院长|书记)/.test(remainder)) continue;
        const rest = cells.filter(other => other !== cell).map(other => textOf($(other).text())).filter(Boolean);
        collected.push({ row, cell, nameInfo, remainder, rest });
        break;
      }
    }
    const uniqueNames = new Set(collected.map(item => item.nameInfo.name));
    if (uniqueNames.size < 2) return;
    handledTables?.add(table);
    for (const item of collected) {
      const titles = unique([...(item.nameInfo.titles || []), ...extractTitles(item.remainder)]);
      const roles = unique([
        ...(item.nameInfo.roles || []),
        ...(/兼职/.test(item.remainder) ? ['兼职'] : []),
        ...(/客座/.test(item.remainder) ? ['客座'] : []),
        ...(/外聘/.test(item.remainder) ? ['外聘'] : []),
        ...(/双聘/.test(item.remainder) ? ['双聘'] : []),
      ]);
      const directions = unique(item.rest.flatMap(text => splitList(text)));
      const links = collectTeacherLinks($, item.row, ctx.url, item.nameInfo.name);
      addEntry({
        nameInfo: { ...item.nameInfo, titles, roles },
        rawText: blockText($, item.row) || textOf($(item.row).text()),
        links,
        urls: unique(links.map(link => link.url)),
        explicit: { directions },
        sectionLabel: '',
      });
    }
  });
}

function parseGridTables($, root, ctx, addEntry, handledTables) {
  root.find('table').each((_, table) => {
    if (isExcluded($, table)) return;
    const rows = $(table).find('tr').toArray();
    if (rows.length < 2) return;
    // 有标准姓名表头的交给标准解析器
    for (let index = 0; index < Math.min(rows.length, 5); index++) {
      if (parseHeaderRow($, rows[index])) return;
    }
    let sectionLabel = '';
    const collected = [];
    for (const row of rows) {
      const cells = cellTexts($, row);
      if (!cells.length) continue;
      const totalSpan = cells.reduce((sum, cell) => sum + cell.colspan, 0);
      if (cells.length === 1 && cells[0].colspan >= 2) {
        const label = cells[0].text;
        if (label && roleLabelInfo(label)) {
          sectionLabel = label;
          continue;
        }
      }
      if (cells.length === 1) {
        const label = cells[0].text;
        if (label && roleLabelInfo(label)) sectionLabel = label;
        continue;
      }
      if (!sectionLabel) continue;
      for (const cell of cells) {
        if (!cell.text) continue;
        const nameInfo = parseNameToken(cell.text);
        if (!nameInfo) continue;
        collected.push({ cell, nameInfo, row, sectionLabel });
      }
    }
    if (collected.length < 2) return;
    handledTables?.add(table);
    for (const item of collected) {
      const links = collectTeacherLinks($, item.cell.element, ctx.url, item.nameInfo.name);
      addEntry({
        nameInfo: item.nameInfo,
        rawText: item.cell.block || item.cell.text,
        links,
        urls: unique(links.map(link => link.url)),
        explicit: {},
        sectionLabel: item.sectionLabel,
      });
    }
  });
}

// ---------------------------------------------------------------------------
// 块状卡片 / 列表项解析
// ---------------------------------------------------------------------------

const BLOCK_SELECTOR = [
  'li',
  'dl > dd',
  '.item',
  '.itemhover',
  '.card',
  'article',
  '.faculty-directory-card',
  'p.name',
  '.crads > li',
].join(',');

const NAME_NODE_SELECTORS = [
  '.faculty-directory-name',
  '.card-title',
  '.news_title',
  '.news_tt',
  '.Article_Title',
  '.tit',
  '.ti',
  '.cnname',
  '.name b',
  '.name .cnname',
  '.name',
  'p.name',
  '.teaName',
  '.szbt',
  '.head span',
  'h1',
  'h3',
  'h5',
];

function nameFromNode($, element) {
  for (const selector of NAME_NODE_SELECTORS) {
    const nodes = $(element).is(selector) ? $(element) : $(element).find(selector);
    let found = null;
    nodes.each((_, node) => {
      if (found) return;
      const clone = $(node).clone();
      clone.find('.double-employ-tag,.faculty-directory-post,.subject-tag,.news_yx,.head span[class]').remove();
      const ownText = textOf(clone.text());
      if (!ownText || ownText.length > 60) return;
      const parsed = parseNameToken($(node).attr('title') || ownText);
      if (parsed) found = { nameInfo: parsed, node };
    });
    if (found) return found;
  }
  return null;
}

function nameFromFirstLines($, element) {
  const lines = blockText($, element).split('\n').slice(0, 6);
  for (const line of lines) {
    if (!line || line.length > 60) continue;
    const parsed = parseNameToken(line);
    if (parsed) return { nameInfo: parsed, node: element, line };
  }
  return null;
}

function countLikelyPersonAnchors($, element) {
  let count = 0;
  $(element)
    .find('a[href]')
    .each((_, anchor) => {
      if (count > 4) return;
      const text = textOf($(anchor).attr('title') || $(anchor).text());
      if (text.length <= 24 && parseNameToken(text)) count++;
    });
  return count;
}

function parseBlocks($, root, ctx, addEntry, handledBlocks) {
  const blocks = root.find(BLOCK_SELECTOR).toArray();
  if (root[0] && $(root[0]).is(BLOCK_SELECTOR)) blocks.unshift(root[0]);
  for (const element of blocks) {
    if (isExcluded($, element)) continue;
    if ($(element).closest('table').length) continue;
    if ($(element).find(BLOCK_SELECTOR).length > 12) continue;
    if (countLikelyPersonAnchors($, element) > 3) continue;
    const text = blockText($, element);
    if (!text || text.length > 2500) continue;
    const named = nameFromNode($, element) || nameFromFirstLines($, element);
    if (!named) continue;
    const name = named.nameInfo.name;
    const links = collectTeacherLinks($, element, ctx.url, name);
    const urls = unique(links.map(link => link.url));
    if (!links.length) {
      let navigation = false;
      $(element)
        .find('a[href]')
        .each((_, anchor) => {
          if (navigation) return;
          const href = $(anchor).attr('href') || '';
          if (/^(?:#|javascript:|mailto:|tel:)/i.test(href.trim())) return;
          const url = canonicalUrl(href, ctx.url);
          if (url && isNavigationUrl(url, ctx.url)) navigation = true;
        });
      if (navigation) {
        handledBlocks?.add(element);
        continue;
      }
    }
    handledBlocks?.add(element);
    const extraDirections = [];
    $(element)
      .find('.card-text,.news_email,.dec,.ly,.faculty-directory-summary')
      .each((_, node) => {
        const value = textOf($(node).text());
        if (!value || value.length > 300 || value.includes('@')) return;
        extraDirections.push(...splitList(value));
      });
    const explicit = { directions: extraDirections };
    const subject = textOf($(element).attr('data-subject') || $(element).find('.subject-tag').first().text());
    if (subject && subject.length <= 80) explicit.disciplines = subject.split('/').map(textOf).filter(Boolean);
    if ($(element).attr('data-double') === '是') explicit.roles = ['双聘导师'];
    addEntry({ nameInfo: named.nameInfo, rawText: text, links, urls, explicit, sectionLabel: nearestRoleLabel($, element, root[0]) });
  }
}

// ---------------------------------------------------------------------------
// 姓名链接解析（含无个人页教师的文字列表）
// ---------------------------------------------------------------------------

function anchorName($, anchor) {
  for (const selector of ['.cnname', '.tit', '.ti', '.name', '.szbt', '.news_title', '.news_tt', '.Article_Title', '.teaName', '.card-title', '.faculty-directory-name']) {
    const node = $(anchor).find(selector).first();
    if (!node.length) continue;
    const parsed = parseNameToken(node.attr('title') || node.text());
    if (parsed) return parsed;
  }
  const title = parseNameToken($(anchor).attr('title') || '');
  if (title) return title;
  return parseNameToken($(anchor).text());
}

function parseNameAnchors($, root, ctx, addEntry, handledTables) {
  const candidates = [];
  root.find('a[href]').each((_, anchor) => {
    if (isExcluded($, anchor)) return;
    const table = $(anchor).closest('table')[0];
    if (table && handledTables?.has(table)) return;
    const parsed = anchorName($, anchor);
    if (!parsed) return;
    const href = $(anchor).attr('href') || '';
    if (/^(?:#|javascript:|mailto:|tel:)/i.test(href.trim())) return;
    const url = canonicalUrl(href, ctx.url);
    if (!url) return;
    if (isNavigationUrl(url, ctx.url)) return;
    candidates.push({ anchor, nameInfo: parsed, url });
  });
  const containerCounts = new Map();
  for (const item of candidates) {
    const container = $(item.anchor).closest('li,dd,td,tr,p,article,.item,.itemhover,.card').first();
    if (!container.length) continue;
    const key = container[0];
    if (!containerCounts.has(key)) {
      let count = 0;
      const seenNames = new Set();
      container.find('a[href]').each((_, anchor) => {
        const parsed = anchorName($, anchor);
        if (parsed) seenNames.add(parsed.name);
      });
      count = seenNames.size;
      containerCounts.set(key, count);
    }
  }
  for (const item of candidates) {
    const { anchor, nameInfo, url } = item;
    const container = $(anchor).closest('li,dd,td,tr,p,article,.item,.itemhover,.card').first();
    const singleInContainer = container.length && (containerCounts.get(container[0]) || 0) <= 1 && blockText($, container).length <= 500;
    const rawText = singleInContainer ? blockText($, container) : textOf($(anchor).text()) || nameInfo.name;
    const baseLinks = collectTeacherLinks($, singleInContainer ? container : anchor, ctx.url, nameInfo.name);
    const role = nearestRoleLabel($, anchor, root[0]);
    addEntry({
      nameInfo: { ...nameInfo, roles: nameInfo.roles || [] },
      rawText: rawText.includes(nameInfo.name) ? rawText : `${nameInfo.name}\n${rawText}`,
      links: baseLinks,
      urls: unique(baseLinks.map(link => link.url)),
      explicit: {},
      sectionLabel: role,
    });
  }
}

// 纯文字 / span 姓名列表（如物理系、未来技术学院）
function parsedHasTitle(info) {
  return Boolean(info?.titles?.length || info?.roles?.length);
}

function tokenizeNames(line) {
  const value = line.replace(/[\u00a0]/g, ' ');
  if (!value.trim()) return [];
  const direct = parseNameToken(value);
  if (direct) return [direct];
  const tokens = value.split(/\s+/).map(token => token.trim()).filter(Boolean);
  if (tokens.length < 2) return [];
  const found = [];
  let pending = '';
  const flush = (annotations = []) => {
    if (!pending) return;
    const parsed = parseNameToken(pending);
    if (parsed) {
      found.push({
        ...parsed,
        titles: unique([...(parsed.titles || []), ...annotations.flatMap(note => roleNoteInfo(note)?.titles || [])]),
        roles: unique([...(parsed.roles || []), ...annotations.flatMap(note => roleNoteInfo(note)?.roles || [])]),
      });
    }
    pending = '';
  };
  for (const rawToken of tokens) {
    let token = rawToken;
    const annotationMatch = token.match(/[（(]([^）)]{1,16})[）)]$/);
    let annotations = [];
    if (annotationMatch) {
      annotations = [annotationMatch[1]];
      token = token.slice(0, -annotationMatch[0].length);
    }
    token = token.replace(/^[、，,;；|]+|[、，,;；|]+$/g, '');
    if (!token) continue;
    const cjk = token.match(/^[\u3400-\u9fff·]+$/);
    if (cjk && token.length === 1) {
      if (pending && /^[\u3400-\u9fff·]+$/.test(pending) && joinCjk(pending).length === 1) {
        pending += token;
        if (annotations.length) {
          flush(annotations);
        }
      } else {
        flush();
        pending = token;
        if (annotations.length) flush(annotations);
      }
      continue;
    }
    flush();
    const parsed = parseNameToken(token);
    if (parsed) {
      const info = annotations.flatMap(note => roleNoteInfo(note) || []);
      found.push({
        ...parsed,
        titles: unique([...(parsed.titles || []), ...info.flatMap(entry => entry.titles || [])]),
        roles: unique([...(parsed.roles || []), ...info.flatMap(entry => entry.roles || [])]),
      });
    } else {
      // 一个 token 内用顿号/逗号分隔多个姓名
      for (const part of token.split(/[、，,;；|]/)) {
        const partParsed = parseNameToken(part);
        if (partParsed) found.push(partParsed);
      }
    }
  }
  if (pending) {
    const parsed = parseNameToken(pending);
    if (parsed) found.push(parsed);
  }
  return found;
}

function parseInlineLists($, root, ctx, addEntry, knownNames, allowLines = true, handledBlocks, handledTables) {
  // 1) 逐叶 span 姓名（未来技术学院等）
  const spanCandidates = [];
  root.find('span,strong,b').each((_, element) => {
    if (isExcluded($, element)) return;
    if (insideHandled($, element, handledBlocks, handledTables)) return;
    if ($(element).find('span,strong,b,p,div,li,table').length) return;
    const text = textOf($(element).text());
    if (!text || text.length > 32) return;
    const parsed = parseNameToken(text);
    if (!parsed) return;
    const parent = $(element).parent();
    if (!parent.length || parent.is('a')) return;
    const href = $(element).find('a[href]').first().attr('href') || $(element).closest('a[href]').attr('href') || '';
    const url = href ? canonicalUrl(href, ctx.url) : '';
    spanCandidates.push({ element, parsed, url });
  });
  if (spanCandidates.length >= 3) {
    for (const item of spanCandidates) {
      if (knownNames.has(item.parsed.name)) continue;
      const links = item.url ? linkListFromUrls([item.url], item.parsed.name).filter(link => link.kind !== 'personal' || /主页|homepage/i.test(item.url)) : [];
      const explicit = {};
      addEntry({
        nameInfo: item.parsed,
        rawText: `${item.parsed.name}${item.url ? `\n${item.url}` : ''}`,
        links,
        urls: unique(links.map(link => link.url)),
        explicit,
        sectionLabel: nearestRoleLabel($, item.element, root[0]),
      });
    }
  }

  // 2) 段落 / 行内姓名列表：只读取不属于结构化卡片/表格的叶级文本块
  const leaves = [];
  const walk = node => {
    if (!node || node.type !== 'tag') return;
    if (isExcluded($, node)) return;
    if (handledBlocks?.has(node) || handledTables?.has(node)) return;
    const tag = node.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'svg', 'img', 'iframe', 'a'].includes(tag)) return;
    if (['p', 'li', 'dd', 'td', 'div', 'section', 'article'].includes(tag)) {
      const hasBlockChild = (node.children || []).some(child => child.type === 'tag' && BLOCK_TAGS.has((child.tagName || '').toUpperCase()));
      if (!hasBlockChild) {
        leaves.push(node);
        return;
      }
    }
    for (const child of node.children || []) walk(child);
  };
  for (const child of root[0]?.children || []) walk(child);
  const lines = [];
  for (const leaf of leaves) lines.push(...blockText($, leaf).split('\n'));
  let currentLabel = '';
  let roleIndex = 0;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    let label = roleLabelInfo(line);
    if (label && line.length <= 40 && !/[，,。；;]/.test(line)) {
      currentLabel = line;
      roleIndex++;
      continue;
    }
    // 行首职称前缀：“教授/博导：张三 李四”
    let content = line;
    let inlineLabel = '';
    const prefixMatch = line.match(/^([^：:]{2,24})[：:]\s*(.*)$/);
    if (prefixMatch) {
      const info = roleLabelInfo(prefixMatch[1]);
      if (info && (info.titles.length || info.roles.length)) {
        inlineLabel = prefixMatch[1];
        content = prefixMatch[2].trim();
        if (!content) {
          currentLabel = inlineLabel;
          roleIndex++;
          continue;
        }
      }
    }
    if (!content || content.length > 160) continue;
    if (NOISE_LINE_RE.test(content)) continue;
    if (LABEL_ANY_RE.test(content)) continue;
    if (/^(?:姓名|职称|学位|学历|所属单位|研究方向|邮箱|电话|办公|个人简介)\b/.test(content)) continue;
    if (/\b(?:姓名|职称|学位)\b/.test(content) && /(?:职称|学位|所属单位)/.test(content)) continue;
    if (/^(?:首页|当前位置|友情链接|地址|邮编|电话|Email|Copyright)/i.test(content)) continue;
    if (/[。！？]/.test(content)) continue;
    if (/\d{4}[-/.年]\d{1,2}/.test(content)) continue;
    const names = tokenizeNames(content);
    if (!names.length) continue;
    if (names.length === 1 && content.length > 24) continue;
    if (names.length === 1 && !allowLines && !inlineLabel && !currentLabel && !parsedHasTitle(names[0])) continue;
    for (const parsed of names) {
      if (knownNames.has(parsed.name)) continue;
      if (!isPersonName(parsed.name)) continue;
      const labelText = inlineLabel || currentLabel;
      addEntry({
        nameInfo: parsed,
        rawText: names.length === 1 ? line : `${parsed.name}${labelText ? ` ${labelText}` : ''}`,
        links: [],
        urls: [],
        explicit: {},
        sectionLabel: labelText,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 条目构建与页面解析
// ---------------------------------------------------------------------------

const LIST_FIELDS = [
  'names',
  'disciplines',
  'directions',
  'titles',
  'roles',
  'emails',
  'phones',
  'offices',
  'education',
  'experience',
  'honors',
  'recruitment',
  'groups',
  'ids',
  'entryUnits',
];

function mergeEntry(target, source) {
  if (!target) return source;
  target.names = unique([...(target.names || [target.name]), ...(source.names || [source.name])]);
  for (const field of LIST_FIELDS) {
    if (field === 'names') continue;
    if (source[field]?.length) target[field] = unique([...(target[field] || []), ...source[field]]);
  }
  if (!target.urls?.length && source.urls?.length) target.urls = source.urls;
  else if (source.urls?.length) target.urls = unique([...(target.urls || []), ...source.urls]);
  const byUrl = new Map();
  for (const link of [...(target.links || []), ...(source.links || [])]) byUrl.set(link.url, link);
  target.links = [...byUrl.values()];
  if ((source.rawText || '').length > (target.rawText || '').length) target.rawText = source.rawText;
  if (!target.nameInfo) target.nameInfo = source.nameInfo;
  return target;
}

function buildEntry({ nameInfo, rawText, links, urls, explicit, sectionLabel, ctx, pageRoles }) {
  const raw = normalizeBlockText(rawText);
  const fields = extractLabeledFields(raw);
  const sectionInfo = roleLabelInfo(sectionLabel);

  const nameTitles = nameInfo.titles || [];
  const nameRoles = nameInfo.roles || [];
  const explicitTitles = explicit.titles || [];
  const explicitRoles = explicit.roles || [];
  const entryTitles = [];
  for (const line of raw.split('\n')) {
    if (!line || line.length > 32) continue;
    if (/[，,。！？；;：:]/.test(line)) continue;
    if (/\d|研究|毕业|工作|从事|项目|基金|论文|入选|期间|年|兼任|担任|导师信息/.test(line)) continue;
    entryTitles.push(...extractTitles(line));
  }
  const titles = unique([
    ...explicitTitles,
    ...nameTitles,
    ...fields.titles,
    ...entryTitles,
    ...(sectionInfo?.titles || []),
  ]);
  const pageTitles = titles.length ? [] : (pageRoles.titles || []);
  const allTitles = unique([...titles, ...pageTitles]);
  const roles = unique([
    ...explicitRoles,
    ...nameRoles,
    ...fields.roles,
    ...extractRoles(raw),
    ...(sectionInfo?.roles || []),
  ]);
  if (!roles.length && pageRoles.roles?.length) roles.push(...pageRoles.roles);
  const emails = unique([...(explicit.emails || []), ...fields.emails, ...extractEmails(raw)]);
  const directions = unique([...(explicit.directions || []), ...fields.directions]);
  const phones = unique([...(explicit.phones || []), ...fields.phones]);
  const offices = unique([...(explicit.offices || []), ...fields.offices]);
  const disciplines = unique([...(explicit.disciplines || []), ...fields.disciplines]);
  const recruitment = unique([...(explicit.recruitment || []), ...fields.recruitment]);
  const honors = unique([...(explicit.honors || []), ...fields.honors]);
  const entryUnits = unique([...(explicit.units || []), ...fields.units]);
  const homepageUrls = fields.homepage || [];
  const mergedLinks = [...links];
  for (const url of homepageUrls) {
    if (mergedLinks.some(link => link.url === url)) continue;
    const personal = linkListFromUrls([url], nameInfo.name)[0];
    if (personal) mergedLinks.push(personal);
  }
  const mergedUrls = unique([...urls, ...homepageUrls]);
  return {
    name: nameInfo.name,
    names: unique([nameInfo.name, ...(nameInfo.names || [])]),
    rawText: raw || nameInfo.name,
    links: mergedLinks,
    urls: mergedUrls,
    disciplines,
    directions,
    titles: allTitles,
    roles,
    emails,
    phones,
    offices,
    honors,
    recruitment,
    entryUnits,
  };
}

export function parseRosterPage($, options = {}) {
  const url = stripHash(String(options.url || ''));
  if (!url) throw new Error('缺少页面 URL');
  const unit = textOf(options.unit) || '';
  const ctx = {
    url,
    unit,
    dept: textOf(options.dept) || '',
    also: (options.also || []).map(textOf).filter(Boolean),
    title: '',
  };
  ctx.title = textOf(options.title || $('title').first().text() || $('h1').first().text());
  let pageRoles = pageTitleRoles(ctx.title);
  if (!pageRoles.titles.length && !pageRoles.roles.length) {
    for (const selector of ['.col_title h2', '.column-name.selected', '.wp_column.selected .column-name', '.Column_Name', '.current .column-name', 'h1', 'h2']) {
      const heading = textOf($(selector).first().text());
      if (!heading || heading.length > 40) continue;
      const info = roleLabelInfo(heading) || pageTitleRoles(heading);
      if (info && (info.titles?.length || info.roles?.length)) {
        pageRoles = { titles: info.titles || [], roles: info.roles || [] };
        break;
      }
    }
  }
  if (!pageRoles.titles.length && !pageRoles.roles.length) {
    const activeSelectors = ['.selected', '.active', '.current', '.cur', '.on'];
    for (const selector of activeSelectors) {
      $(selector).each((_, element) => {
        if (pageRoles.titles.length || pageRoles.roles.length) return;
        if (isExcluded($, element)) return;
        const heading = textOf($(element).text());
        if (!heading || heading.length > 30) return;
        const info = roleLabelInfo(heading);
        if (info && (info.titles?.length || info.roles?.length)) {
          pageRoles = { titles: info.titles || [], roles: info.roles || [] };
        }
      });
      if (pageRoles.titles.length || pageRoles.roles.length) break;
    }
  }
  const root = findContentRoot($);
  const entries = new Map();
  const knownNames = new Set();

  const addEntry = payload => {
    const entry = buildEntry({ ...payload, ctx, pageRoles });
    if (!entry.name) return;
    const primary = entry.urls?.[0] || '';
    // 同名且不指向不同个人页时合并（兼容外层卡片与内层姓名节点重复解析）
    let existing = null;
    for (const current of entries.values()) {
      if (current.name !== entry.name) continue;
      const other = current.urls?.[0] || '';
      if (primary && other && !sameTeacherUrl(primary, other)) continue;
      existing = current;
      break;
    }
    if (existing) {
      mergeEntry(existing, entry);
    } else {
      const key = primary || `${entry.name}${entry.emails?.[0] ? `:${entry.emails[0]}` : ''}`;
      entries.set(key, entry);
    }
    knownNames.add(entry.name);
  };

  const tableStart = entries.size;
  const handledTables = new Set();
  parseStandardTables($, root, ctx, addEntry, handledTables);
  parseGridTables($, root, ctx, addEntry, handledTables);
  parseTextTables($, root, ctx, addEntry, handledTables);
  const tableEntries = entries.size - tableStart;
  const handledBlocks = new Set();
  parseBlocks($, root, ctx, addEntry, handledBlocks);
  parseNameAnchors($, root, ctx, addEntry, handledTables);
  const allowInlineLines = entries.size === 0;
  if (tableEntries === 0) parseInlineLists($, root, ctx, addEntry, knownNames, allowInlineLines, handledBlocks, handledTables);

  const units = unique([unit, ctx.dept, ...ctx.also].filter(Boolean));
  const rows = [];
  for (const entry of entries.values()) {
    const facts = compactObject({
      names: unique(entry.names),
      units: unique([...units, ...(entry.entryUnits || [])]),
      disciplines: entry.disciplines,
      directions: entry.directions,
      titles: entry.titles,
      roles: entry.roles,
      emails: entry.emails,
      phones: entry.phones,
      offices: entry.offices,
      honors: entry.honors,
      recruitment: entry.recruitment,
    });
    const anchors = entry.urls.length ? unique(entry.urls) : [`college:${unit || new URL(url).hostname}:${entry.name}${entry.emails[0] ? `:${entry.emails[0]}` : ''}`];
    const rawText = entry.rawText || entry.name;
    const primaryKey = entry.urls[0] || `${entry.name}${entry.emails[0] ? `:${entry.emails[0]}` : ''}`;
    const sourceTitle = [unit, ctx.title].filter(Boolean).join(' · ').slice(0, 120) || '院系师资名录';
    const source = makeSource(
      {
        url,
        kind: 'college',
        title: sourceTitle,
        status: 'ok',
        facts,
        ...(entry.links.length ? { links: entry.links } : {}),
      },
      rawText,
      `${url}#${primaryKey}`,
    );
    rows.push({ name: entry.name, source, anchors });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// 分页、自动发现与失败隔离
// ---------------------------------------------------------------------------

export function nextPageUrl($, currentUrl) {
  const current = new URL(currentUrl);
  const candidates = [];
  $('link[rel="next"][href]').each((_, anchor) => {
    const href = $(anchor).attr('href');
    if (href && !/^javascript:/i.test(href)) candidates.push(href);
  });
  $('a[href]').each((_, anchor) => {
    const cls = String($(anchor).attr('class') || '').trim().split(/\s+/);
    if (!cls.some(token => /^(?:next|next-page|page-next)$/i.test(token))) return;
    const href = $(anchor).attr('href');
    if (href && !/^javascript:/i.test(href)) candidates.push(href);
  });
  $('a[href]').each((_, anchor) => {
    const text = textOf($(anchor).text());
    if (/^(?:下一页|下页|next\b)/i.test(text)) {
      const href = $(anchor).attr('href');
      if (href && !/^(?:javascript:|#)/i.test(href)) candidates.push(href);
    }
  });
  for (const href of candidates) {
    const url = canonicalUrl(href, currentUrl);
    if (!url) continue;
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== current.hostname) continue;
      if (parsed.href === current.href) continue;
      return parsed.href;
    } catch {}
  }
  return '';
}

function isRosterUrl(url) {
  return /list\d*\.(?:htm|psp)|szdw|szdw_|teacher|faculty|staff|szll|list\.htm/i.test(url);
}

const FACULTY_LINK_RE = /师资|教师|导师|教授|队伍|名录|名单|人物|研究员|教师总表|教师名录|学术队伍|在职教师|专任教师|教师介绍|师资力量|师资概况/;
const BAD_LINK_RE = /招聘|引进|新闻|通知|公告|动态|招生|培养|管理团队|行政团队|班主任|辅导员|校友|退休|荣休|离休|离退休|悼念|团队|学术报告|活动|党建|学工|文档|下载|资料|首页|本科|研究生|就业|人才招聘|博士后|信息公开/;

export function discoverFacultyLinks($, homeUrl) {
  const base = new URL(homeUrl);
  const found = [];
  const seen = new Set();
  $('a[href]').each((_, anchor) => {
    const text = textOf(`${$(anchor).text()} ${$(anchor).attr('title') || ''}`);
    if (!text || text.length > 60) return;
    if (!FACULTY_LINK_RE.test(text) || BAD_LINK_RE.test(text)) return;
    if (/^(?:#|javascript:|mailto:|tel:)/i.test(($(anchor).attr('href') || '').trim())) return;
    const url = canonicalUrl($(anchor).attr('href'), homeUrl);
    if (!url) return;
    try {
      const parsed = new URL(url);
      if (parsed.hostname !== base.hostname && parsed.hostname !== `www.${base.hostname}` && `www.${parsed.hostname}` !== base.hostname) return;
      if (!isRosterUrl(parsed.href)) return;
      if (seen.has(url)) return;
      seen.add(url);
      found.push({ text, url });
    } catch {}
  });
  found.sort((a, b) => {
    const score = item => (/师资队伍|教师队伍|师资力量|师资概况|教师总表|学术队伍/.test(item.text) ? 0 : /师资|教师|队伍/.test(item.text) ? 1 : /教授|导师/.test(item.text) ? 2 : 3);
    return score(a) - score(b);
  });
  return found.slice(0, 10).map(item => item.url);
}

async function loadPaginated(loadPage, startUrl, onError, maxPages = 30) {
  const pages = [];
  const visited = new Set();
  let url = stripHash(startUrl);
  while (url && !visited.has(url) && pages.length < maxPages) {
    visited.add(url);
    let $;
    try {
      $ = await loadPage(url);
    } catch (error) {
      onError?.(url, error);
      break;
    }
    pages.push({ url, $ });
    let next = '';
    try {
      next = nextPageUrl($, url);
    } catch {
      next = '';
    }
    url = next;
  }
  return pages;
}

function unitsForSite(site) {
  return unique([site.unit, site.dept, ...(site.also || [])].filter(Boolean));
}

async function collectSite(site, { loadPage, report, seenRows, rows }) {
  const pages = [...(site.pages || [])];
  const siteRows = [];
  let success = 0;
  const processUrl = async startUrl => {
    const loaded = await loadPaginated(loadPage, startUrl, (url, error) => report(`${site.unit}:${url}`, error));
    for (const { url, $ } of loaded) {
      try {
        const title = textOf($('title').first().text() || $('h1').first().text());
        const parsed = parseRosterPage($, {
          url,
          title,
          unit: site.unit,
          dept: site.dept,
          also: site.also,
        });
        if (parsed.length) success++;
        for (const row of parsed) {
          const key = `${row.source.url}|${row.name}|${row.anchors.join(',')}`;
          if (seenRows.has(key)) continue;
          seenRows.add(key);
          siteRows.push(row);
        }
      } catch (error) {
        report(`${site.unit}:${url}:parse`, error);
      }
    }
  };

  for (const startUrl of pages) {
    try {
      await processUrl(startUrl);
    } catch (error) {
      report(`${site.unit}:${startUrl}`, error);
    }
  }

  // 显式页失败或为空时，从学院首页自动发现师资页面；或用户显式要求发现
  if ((!success || site.discover) && site.home) {
    try {
      const homeUrl = stripHash(site.home);
      const $home = await loadPage(homeUrl);
      const discovered = discoverFacultyLinks($home, homeUrl).filter(url => !pages.some(pageUrl => stripHash(pageUrl) === url));
      // 若显式页面已经是首页发现页的子页，则跳过重复发现；最多补 6 个
      for (const url of discovered.slice(0, 6)) {
        if (new Set(pages.map(stripHash)).has(url)) continue;
        try {
          await processUrl(url);
        } catch (error) {
          report(`${site.unit}:${url}`, error);
        }
      }
    } catch (error) {
      report(`${site.unit}:${site.home}`, error);
    }
  }

  for (const row of siteRows) {
    rows.push(row);
  }
  return siteRows;
}

async function discoverUnitsFromSchoolPage(loadPage, report) {
  const units = [];
  try {
    const $ = await loadPage(SCHOOL_LIST_URL);
    const seen = new Set();
    $('a[href]').each((_, anchor) => {
      const href = $(anchor).attr('href') || '';
      if (!/^https?:\/\//i.test(href)) return;
      const title = textOf($(anchor).attr('title') || $(anchor).text());
      if (!title || title.length > 60) return;
      if (!/(?:学院|学部|教学部|教学中心|教育中心|系)$/.test(title)) return;
      if (/实验室|研究院|研究所|研究站|工程研究中心|工程实验室/.test(title)) return;
      const home = canonicalUrl(href, SCHOOL_LIST_URL);
      if (!home) return;
      if (seen.has(title)) return;
      seen.add(title);
      units.push({ unit: title, home });
    });
  } catch (error) {
    report('学校院系清单', error);
  }
  return units;
}

async function mapLimit(items, limit, fn) {
  const output = [];
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length || 0) }, async () => {
    while (next < items.length) {
      const index = next++;
      output[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return output;
}

export async function collect(options = {}) {
  const loadPage = options.page || defaultPage;
  const errors = [];
  const report = (scope, error) => {
    const message = error?.message || String(error);
    errors.push({ scope, message });
    if (typeof options.onError === 'function') options.onError(scope, error);
  };
  const rows = [];
  const seenRows = new Set();
  const directory = options.directory || EXPLICIT_SITES;

  // 1) 显式目录
  await mapLimit(directory, 4, async site => {
    try {
      await collectSite(site, { loadPage, report, seenRows, rows });
    } catch (error) {
      report(`${site.unit}`, error);
    }
  });

  // 2) 学校正式院系清单自动发现（未显式覆盖的教学单位）
  if (options.discover !== false) {
    const schoolUnits = options.units || (await discoverUnitsFromSchoolPage(loadPage, report));
    const coveredUnits = new Set();
    const coveredHosts = new Set();
    for (const site of directory) {
      for (const unit of unitsForSite(site)) coveredUnits.add(unit);
      for (const pageUrl of site.pages || []) {
        try {
          coveredHosts.add(new URL(pageUrl).hostname.replace(/^www\./, ''));
        } catch {}
      }
      try {
        if (site.home) coveredHosts.add(new URL(site.home).hostname.replace(/^www\./, ''));
      } catch {}
    }
    const pending = schoolUnits.filter(item => {
      if (coveredUnits.has(item.unit)) return false;
      try {
        const host = new URL(item.home).hostname.replace(/^www\./, '');
        // 仅自动发现中科大本站单位；校外科教融合单位与研究院所不抓取
        if (!/ustc\.edu\.cn$/i.test(host)) return false;
        if (coveredHosts.has(host)) return false;
      } catch {
        return false;
      }
      return true;
    });
    await mapLimit(pending, 4, async item => {
      try {
        await collectSite(
          { unit: item.unit, home: item.home, pages: [], discover: true },
          { loadPage, report, seenRows, rows },
        );
      } catch (error) {
        report(item.unit, error);
      }
    });
  }

  if (typeof options.onError === 'function') {
    // errors already delivered
  }
  collect.lastErrors = errors;
  return rows;
}
