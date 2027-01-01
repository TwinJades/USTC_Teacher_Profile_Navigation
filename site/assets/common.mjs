/**
 * 中科大教师导航 · 公共工具
 * - 主题切换（浅色 / 深色 / 跟随系统），中文标签
 * - 安全 DOM 构造（绝不拼接 HTML 字符串）
 * - URL、时间、复制等辅助
 */

export const THEME_KEY = 'ustc-teacher-nav.theme';
const THEMES = ['light', 'dark', 'system'];
const THEME_TEXT = { light: '浅色', dark: '深色', system: '跟随系统' };
const THEME_HINT = {
  light: '当前浅色主题，点击切换到深色',
  dark: '当前深色主题，点击切换到跟随系统',
  system: '当前跟随系统，点击切换到浅色',
};

export const KIND_LABELS = {
  faculty: '教师主页',
  college: '院系页面',
  admissions: '招生信息',
  personal: '个人主页',
  lab: '实验室',
  icourse: '课程平台',
  mentor: '导师评价',
  academic: '学术页面',
  teaching: '教学页面',
  other: '其他',
};

export const STATUS_LABELS = {
  ok: '正常',
  error: '抓取异常',
  missing: '内容缺失',
};

export function kindLabel(kind) {
  const key = typeof kind === 'string' ? kind.trim().toLowerCase() : '';
  return KIND_LABELS[key] || (typeof kind === 'string' && kind.trim() ? kind.trim() : '其他');
}

export function statusLabel(status) {
  const key = typeof status === 'string' ? status.trim().toLowerCase() : '';
  return STATUS_LABELS[key] || (key || '');
}

export function stringList(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) out.push(item.trim());
  }
  return out;
}

export function uniqueStrings(list) {
  return [...new Set(list)];
}

/** 创建元素。props: class, text, dataset, on:{event:fn}, 其余按属性设置。 */
export function h(tag, props, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key === 'on') {
        for (const [event, handler] of Object.entries(value)) {
          if (typeof handler === 'function') node.addEventListener(event, handler);
        }
      } else if (value === true) {
        node.setAttribute(key, '');
      } else {
        node.setAttribute(key, String(value));
      }
    }
  }
  appendChildren(node, children);
  return node;
}

export function appendChildren(node, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false || child === '') continue;
    if (Array.isArray(child)) appendChildren(node, child);
    else if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }
  return node;
}

/** 页内锚点：使用当前文档 URL 解析，避免 <base href> 把 #hash 指向站点根。 */
export function hashHref(fragment) {
  const raw = String(fragment ?? '').trim();
  if (!raw) return '';
  return new URL(raw.startsWith('#') ? raw : `#${raw}`, location.href).href;
}

/** 仅允许绝对/相对 HTTP(S) 链接，拒绝 javascript: 等危险协议。 */
export function safeHttpUrl(value) {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw) return '';
  try {
    const url = new URL(raw, document.baseURI);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.href;
  } catch {
    return '';
  }
}

export function hostOf(url) {
  try {
    return new URL(url).host.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function externalLink(url, text, { className = '', title = '', ariaLabel = '' } = {}) {
  return h(
    'a',
    {
      href: url,
      class: className || undefined,
      target: '_blank',
      rel: 'noopener noreferrer',
      title: title || undefined,
      'aria-label': ariaLabel || undefined,
    },
    text,
  );
}

export function fmtTime(value) {
  if (value === null || value === undefined || value === '') return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function timeNode(value, { dateOnly = false } = {}) {
  const text = fmtTime(value);
  if (!text) return null;
  return h('time', { datetime: String(value), title: String(value) }, dateOnly ? text.slice(0, 10) : text);
}

export async function copyText(text) {
  const value = String(text ?? '');
  if (!value) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // 继续尝试降级方案
  }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, value.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/** meta[name=repo] 中的完整仓库 URL；为空或非法时返回空串。 */
export function repoUrl() {
  const meta = document.querySelector('meta[name="repo"]');
  const content = meta && typeof meta.content === 'string' ? meta.content.trim() : '';
  if (!content) return '';
  return safeHttpUrl(content).replace(/\/+$/, '');
}

export function initRepoLinks() {
  const repo = repoUrl();
  for (const link of document.querySelectorAll('[data-repo-link]')) {
    if (!repo) {
      link.hidden = true;
      continue;
    }
    link.href = repo;
    link.hidden = false;
  }
}

export function readTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return THEMES.includes(stored) ? stored : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const value = THEMES.includes(theme) ? theme : 'light';
  document.documentElement.dataset.theme = value;
  for (const button of document.querySelectorAll('[data-theme-toggle]')) {
    button.dataset.themeState = value;
    button.setAttribute('aria-label', THEME_HINT[value]);
    button.title = THEME_HINT[value];
    const label = button.querySelector('[data-theme-label]');
    if (label) label.textContent = THEME_TEXT[value];
  }
  return value;
}

export function initTheme() {
  const initial = document.documentElement.dataset.theme;
  applyTheme(THEMES.includes(initial) ? initial : readTheme());
  for (const button of document.querySelectorAll('[data-theme-toggle]')) {
    button.addEventListener('click', () => {
      const current = document.documentElement.dataset.theme || 'light';
      const index = THEMES.indexOf(current);
      const next = THEMES[(index + 1) % THEMES.length];
      applyTheme(next);
      try {
        if (next === 'light') localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, next);
      } catch {
        // 存储不可用时仅当前页生效
      }
    });
  }
}

function showUsageNotice() {
  const key = 'ustc-teacher-nav.notice.v3';
  try { if (sessionStorage.getItem(key)) return; } catch { /* Storage is optional. */ }
  const notice = h('dialog', {
    class: 'usage-notice', 'aria-labelledby': 'notice-title', 'aria-describedby': 'notice-copy',
  },
    h('h1', {id:'notice-title', tabindex:'-1', autofocus:true}, '使用前请注意'),
    h('div', {id:'notice-copy'},
      h('p', null, '本站是非官方项目，不代表中国科学技术大学。'),
      h('p', null, h('strong', null, '公开资料不完整。'), '我们爬取的网站有限，可能漏读、误配同名信息，或引用过时的页面。部分教师的授课、育人等工作缺少公开记录。个别学生的体验也不能代表所有学生。'),
      h('p', null, h('strong', null, 'AI 工作流仍在试验中，不是标准化的教师评价流程。'), '选材、截取原文和提示词都会影响结果。AI 可能把团队成果归给个人，即使多次评分一致、通过 AI 审核，也可能出错。'),
      h('p', null, h('strong', null, '分数、雷达图和稀有度纯属娱乐，没有实际评价价值。'), '低分或缺项不代表能力不足。请勿据此排名、选课、择师或评聘。重要信息请核对原文。')),
    h('form', {method:'dialog'}, h('button', {type:'submit', value:'acknowledged'},
      '我已明确知晓本站爬取的网站不全、部分教师的资料和证据不足、AI 工作流不够规范且可能出错，不打算把本网站的任何内容当成严肃、客观评价教师的标准')),
  );
  notice.addEventListener('close', () => {
    if (notice.returnValue === 'acknowledged') {
      try { sessionStorage.setItem(key, '1'); } catch { /* Show again on the next page. */ }
    }
    notice.remove();
  }, {once:true});
  document.body.append(notice);
  notice.showModal();
}

export function initChrome() {
  initTheme();
  initRepoLinks();
  showUsageNotice();
  const back=document.querySelector('.back-link');
  if(back){
    try{
      const origin=new URL(document.baseURI);
      const saved=new URL(sessionStorage.getItem('teacher-list-url')||document.baseURI);
      if(saved.origin===origin.origin && saved.pathname===origin.pathname && document.referrer.startsWith(origin.href))back.href=saved.href;
    }catch{}
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    const raw = link.getAttribute('href');
    if (!raw || raw === '#') continue;
    link.setAttribute('href', hashHref(raw));
  }
}
