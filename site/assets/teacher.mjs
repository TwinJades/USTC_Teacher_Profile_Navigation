/**
 * 教师详情页：从路径 /teacher/<id>/ 解析编号，读取 data/teachers/<id>.json。
 * 所有动态内容均以 DOM API + textContent 渲染，不拼接 HTML 字符串。
 */
import {
  h,
  initChrome,
  safeHttpUrl,
  hostOf,
  externalLink,
  timeNode,
  copyText,
  stringList,
  kindLabel,
  statusLabel,
  repoUrl,
  hashHref,
} from './common.mjs';
import { mountShare } from '../share.mjs';

const root = document.getElementById('teacher-root');
const TEACHER_PATH_RE = /\/teacher\/(t[0-9a-f]{16})(?:\/(?:index\.html)?)?$/;

const isObj = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function teacherIdFromPath() {
  const match = location.pathname.match(TEACHER_PATH_RE);
  return match ? match[1] : '';
}

function anchorId(prefix, value) {
  return `${prefix}-${String(value ?? '').replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function badge(text, cls = 'badge-soft', title = '') {
  return h('span', { class: `badge ${cls}`, title: title || undefined }, text);
}

function sectionCard(id, title, opts = {}, ...children) {
  const { badges = [], className = '' } = opts;
  if (['sources','courses','external','academic'].includes(id)) {
    return h('section',{class:'card',id},h('details',{class:'fold'},
      h('summary',{class:'fold-summary'},h('h2',{class:'section-title'},title),badges,h('span',{class:'fold-chevron','aria-hidden':'true'},'▾')),
      h('div',{class:'fold-body'},...children.flat())));
  }
  const head = h(
    'div',
    { class: 'section-head' },
    h('h2', { class: 'section-title', id: `${id}-heading` }, title),
    badges.length ? badges : null,
  );
  return h(
    'section',
    { class: `card${className ? ` ${className}` : ''}`, id, 'aria-labelledby': `${id}-heading` },
    head,
    ...children.flat(),
  );
}

function normalizeLinks(links) {
  const out = [];
  if (!Array.isArray(links)) return out;
  for (const link of links) {
    if (!isObj(link)) continue;
    const url = safeHttpUrl(link.url);
    if (!url) continue;
    out.push({
      kind: typeof link.kind === 'string' ? link.kind.trim() : '',
      title: typeof link.title === 'string' ? link.title.trim() : '',
      url,
    });
  }
  return out;
}

function normalizeTeacher(raw, fallbackId) {
  const id = typeof raw.id === 'string' && /^t[0-9a-f]{16}$/.test(raw.id) ? raw.id : fallbackId;
  return {
    ...raw,
    id,
    name: typeof raw.name === 'string' ? raw.name.trim() : '',
    links: normalizeLinks(raw.links),
    sources: Array.isArray(raw.sources) ? raw.sources.filter(isObj) : [],
    courses: Array.isArray(raw.courses) ? raw.courses.filter(isObj) : [],
    external_summaries: Array.isArray(raw.external_summaries) ? raw.external_summaries.filter(isObj) : [],
  };
}

/* ------------------------------- 头部 ------------------------------- */

function renderHead(teacher) {
  const altNames = [...new Set(stringList(teacher.names).filter((name) => name !== teacher.name))];
  const units = stringList(teacher.units);
  const titles = stringList(teacher.titles);
  const roles = stringList(teacher.roles);
  const directions = stringList(teacher.directions);
  const ageGroup = typeof teacher.age_group === 'string' ? teacher.age_group.trim() : '';
  const birthYear = Number.isInteger(teacher.birth_year) ? teacher.birth_year : null;

  const badges = [];
  for (const unit of units) badges.push(badge(unit, 'badge-unit'));
  for (const title of titles) badges.push(badge(title, 'badge-title'));
  for (const role of roles) badges.push(badge(role, 'badge-role'));
  if (ageGroup) badges.push(badge(`年龄段 ${ageGroup}`, 'badge-soft'));
  if (birthYear !== null) badges.push(badge(`出生年 ${birthYear}`, 'badge-soft'));

  return h(
    'header',
    { class: 'card profile-head' },
    h('p', { class: 'eyebrow' }, '教师档案'),
    h(
      'div',
      { class: 'profile-title' },
      h('h1', { class: 'profile-name' }, teacher.name),
      altNames.length ? h('p', { class: 'profile-alt' }, altNames.join(' / ')) : null,
    ),
    badges.length ? h('div', { class: 'profile-badges' }, badges) : null,
    directions.length
      ? h(
          'div',
          { class: 'profile-directions' },
          h('h2', { class: 'directions-label' }, '研究方向'),
          h('ul', { class: 'chip-list' }, directions.filter(dir=>dir.length<=42).map((dir) => h('li', null, dir))),
          directions.some(dir=>dir.length>42) ? h('details',{class:'fold'},h('summary',{},'展开研究方向说明'),directions.filter(dir=>dir.length>42).map(dir=>h('p',{class:'rich-text'},dir))) : null,
        )
      : null,
  );
}

/* ------------------------------ 联系方式 ------------------------------ */

function telHref(phone) {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned.replace(/\D/g, '').length >= 5 ? `tel:${cleaned}` : '';
}

function makeCopyButton(value, label, announce) {
  return h(
    'button',
    {
      type: 'button',
      class: 'copy-btn',
      'aria-label': `复制${label}：${value}`,
      on: {
        click: async (event) => {
          const btn = event.currentTarget;
          const ok = await copyText(value);
          const textNode = btn.querySelector('[data-copy-text]');
          if (ok) {
            announce(`已复制${label}：${value}`);
            btn.classList.add('copied');
            if (textNode) textNode.textContent = '已复制';
            window.setTimeout(() => {
              btn.classList.remove('copied');
              if (textNode) textNode.textContent = '复制';
            }, 1600);
          } else {
            announce(`复制失败，请手动选择${label}内容。`);
          }
        },
      },
    },
    h('span', { 'data-copy-text': true }, '复制'),
  );
}

function renderContact(teacher) {
  const emails = stringList(teacher.emails);
  const phones = stringList(teacher.phones);
  const offices = stringList(teacher.offices);
  if (!emails.length && !phones.length && !offices.length) return null;
  const status = h('p', { class: 'copy-status', role: 'status', 'aria-live': 'polite' });
  const announce = (message) => {
    status.textContent = message;
  };
  const rows = [];
  for (const email of emails) {
    const href = /^[^\s@<>]+@[^\s@<>]+$/.test(email) ? `mailto:${email}` : '';
    const valueNode = href
      ? h('a', { href, class: 'value-link mono' }, email)
      : h('span', { class: 'mono' }, email);
    rows.push(
      h(
        'div',
        { class: 'contact-row' },
        h('span', { class: 'contact-label' }, '邮箱'),
        h('span', { class: 'contact-value' }, valueNode),
        makeCopyButton(email, '邮箱', announce),
      ),
    );
  }
  for (const phone of phones) {
    const href = telHref(phone);
    const valueNode = href
      ? h('a', { href, class: 'value-link mono' }, phone)
      : h('span', { class: 'mono' }, phone);
    rows.push(
      h(
        'div',
        { class: 'contact-row' },
        h('span', { class: 'contact-label' }, '电话'),
        h('span', { class: 'contact-value' }, valueNode),
        makeCopyButton(phone, '电话', announce),
      ),
    );
  }
  for (const office of offices) {
    rows.push(
      h(
        'div',
        { class: 'contact-row' },
        h('span', { class: 'contact-label' }, '办公室'),
        h('span', { class: 'contact-value' }, office),
        makeCopyButton(office, '办公室', announce),
      ),
    );
  }
  return sectionCard('contact', '联系方式', {}, h('div', { class: 'contact-list' }, rows), status);
}

/* ------------------------------ 招生与进组 ------------------------------ */

function renderRecruitment(teacher) {
  const recruitment = stringList(teacher.recruitment);
  const groups = stringList(teacher.groups);
  const undergrad = typeof teacher.undergraduate === 'string' ? teacher.undergraduate.trim() : '';
  const children = [];
  if (undergrad) {
    children.push(
      h(
        'div',
        { class: 'callout callout-ok' },
        h('p', { class: 'callout-title' }, '欢迎本科生'),
        h('p', { class: 'callout-text' }, undergrad),
        ...teacher.sources.filter(s=>s.facts?.undergraduate===undergrad).map(s=>externalLink(s.url,'自动摘录 · 查看原文 ↗')),
      ),
    );
  }
  if (groups.length) {
    children.push(
      h(
        'div',
        { class: 'fact-block' },
        h('h3', { class: 'fact-label' }, '课题组 / 进组'),
        h('ul', { class: 'fact-list' }, groups.map((group) => h('li', null, group))),
      ),
    );
  }
  if (recruitment.length) {
    children.push(
      h(
        'div',
        { class: 'fact-block' },
        h('h3', { class: 'fact-label' }, '招生说明与年度目录'),
        h('ul', { class: 'fact-list' }, recruitment.map((item) => {
          const s=teacher.sources.find(x=>x.facts?.recruitment?.includes(item));
          return h('li', null, item, s ? externalLink(s.url,s.kind==='admissions'?' · 目录字段整理 ↗':' · 原文 ↗') : null);
        })),
      ),
    );
  }
  if (!children.length) return null;
  children.push(h('p', { class: 'field-note' }, '招生资格与名额请以院系和导师最新通知为准。'));
  return sectionCard('recruitment', '招生与进组', {}, children);
}

/* -------------------------------- 课程 -------------------------------- */

function renderCourses(teacher) {
  const courses = teacher.courses;
  const icourseLinks = teacher.links.filter((link) => link.kind.toLowerCase() === 'icourse');
  if(!courses.length&&!icourseLinks.length)return null;
  const groups=new Map();
  for(const c of courses){
    const key=c.code&&c.name?JSON.stringify([c.code,c.name]):c.url;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(c);
  }
  const items=[...groups.values()].map(group=>{
    const {name,code}=group[0];
    const head=h('span',{class:'course-head'},code?h('span',{class:'course-code'},code):null,name);
    const entries=group.map((c,i)=>externalLink(c.url,stringList(c.terms).join('、')||`原始入口 ${i+1}`,{className:'entry-link'}));
    const links=h('div',{class:'course-entries'},entries);
    return h('li',{class:'course-item'},group.length===1?[head,links]:h('details',{},h('summary',{},head,` ${group.length} 个入口`),links));
  });
  return sectionCard('courses','评课社区',{badges:[badge(`${courses.length} 条授课记录`,'badge-soft')]},icourseLinks.map(l=>externalLink(l.url,l.title)),h('ul',{class:'course-list'},items));
}

/* ------------------------------ AI 概览 ------------------------------ */

function parseCitations(text, sourceCount) {
  const frag = document.createDocumentFragment();
  const value = String(text ?? '');
  if (!sourceCount) {
    frag.appendChild(document.createTextNode(value));
    return frag;
  }
  const re = /\[(\d{1,3})\]/g;
  let last = 0;
  let match;
  while ((match = re.exec(value))) {
    if (match.index > last) frag.appendChild(document.createTextNode(value.slice(last, match.index)));
    const n = Number(match[1]);
    if (n >= 1 && n <= sourceCount) {
      frag.appendChild(
        h(
          'a',
          { class: 'cite', href: hashHref(`#sum-ref-${n}`), 'aria-label': `引用来源 [${n}]`, title: `引用来源 [${n}]` },
          `[${n}]`,
        ),
      );
    } else {
      frag.appendChild(document.createTextNode(match[0]));
    }
    last = re.lastIndex;
  }
  if (last < value.length) frag.appendChild(document.createTextNode(value.slice(last)));
  return frag;
}

function editionPanel(teacher, sources) {
  if (!teacher.summary || !teacher.editions?.length) return renderSummary(teacher, sources);
  const date = new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short'});
  const list = [{verified_at:teacher.summary.verified_at}, ...teacher.editions];
  const picker=h('select',{'aria-label':'选择介绍版本',style:'min-height:44px;max-width:100%;font:inherit;color:inherit;background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:0 10px'},
    list.map((v,i)=>h('option',{value:String(i)},`${i?'历史版':'当前版'} · ${date.format(new Date(v.verified_at))}`)));
  const status=h('span',{role:'status',class:'field-note'});
  const container=h('div',{},renderSummary(teacher,sources));
  let shown=0, pending;
  picker.addEventListener('change',async()=>{
    pending?.abort();
    const request=pending=new AbortController();
    const idx=picker.selectedIndex;
    status.textContent=idx?'正在读取历史版本…':'';
    try{
      let summary=teacher.summary;
      if(idx){
        const response=await fetch(new URL(list[idx].url,document.baseURI),{signal:request.signal});
        if(!response.ok)throw Error('读取失败');
        summary=await response.json();
      }
      if(request.signal.aborted)return;
      container.replaceChildren(renderSummary({...teacher,summary},sources));
      shown=idx;
      status.textContent=idx?'正在阅读历史版本，其他档案信息仍为当前资料。':'已返回当前版';
    }catch(error){
      if(request.signal.aborted)return;
      picker.selectedIndex=shown;
      status.textContent='未能读取所选版本，已保留原文。请重试。';
    }
  });
  return h('div',{class:'edition-reader'},h('div',{style:'display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px'},picker,status),container);
}

function renderSummary(teacher, sources) {
  const summary = teacher.summary;
  if (!isObj(summary)) return null;

  const summarySources = Array.isArray(summary.sources) ? summary.sources.filter(isObj) : [];
  const models = Array.isArray(summary.models) ? summary.models.filter(isObj) : [];
  const sections = Array.isArray(summary.sections) ? summary.sections.filter(isObj) : [];
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const stale = summary.stale === true;
  const hasVerified = typeof summary.verified_at === 'string' && summary.verified_at.trim();

  const risks = [];
  if (stale) risks.push({ text: '概览已标记为过期，内容可能未随最新来源更新。', cls: 'risk-item risk-warn' });
  let missingCount = 0;
  let changedCount = 0;
  for (const cited of summarySources) {
    const id = typeof cited.source_id === 'string' ? cited.source_id : '';
    if (!id) continue;
    const current = sourceById.get(id);
    if (!current) {
      if(cited.coverage!=='link')missingCount += 1;
      continue;
    }
    const citedHash = typeof cited.content_hash === 'string' ? cited.content_hash.trim().toLowerCase() : '';
    const currentHash =
      typeof current.content_hash === 'string' ? current.content_hash.trim().toLowerCase() : '';
    if (citedHash && currentHash && citedHash !== currentHash) changedCount += 1;
  }
  if (missingCount) {
    risks.push({
      text: `有 ${missingCount} 条引用来源在当前档案中缺失，概览可能未同步。`,
      cls: 'risk-item risk-bad',
    });
  }
  if (changedCount) {
    risks.push({
      text: `有 ${changedCount} 条引用来源的内容指纹已变化，概览可能落后于最新正文。`,
      cls: 'risk-item risk-warn',
    });
  }
  if (!models.length) {
    risks.push({ text: '未记录生成与核验模型信息。', cls: 'risk-item risk-warn' });
  } else if (models.length < (summary.mode==='update'?2:4)) {
    risks.push({
      text: `模型记录为 ${models.length} 个，少于四模型流程要求。`,
      cls: 'risk-item risk-warn',
    });
  }
  if (!hasVerified) risks.push({ text: '未记录核验时间。', cls: 'risk-item risk-warn' });

  const badges = [];
  if (stale) badges.push(badge('已过期', 'badge-warn'));
  if (hasVerified) badges.push(badge('已核验', 'badge-ok'));
  if (summary.mode==='update') badges.push(badge('一补一审', 'badge-soft'));
  else if (models.length >= 4) badges.push(badge('三写一审', 'badge-soft'));
  else badges.push(badge(models.length ? `${models.length} 个模型记录` : '模型未记录', 'badge-warn'));

  const riskNode = risks.length
    ? h(
        'ul',
        { class: 'risk-list' },
        risks.map((risk) =>
          h(
            'li',
            { class: risk.cls },
            h('span', { class: 'risk-dot', 'aria-hidden': 'true' }, '!'),
            h('span', null, risk.text),
          ),
        ),
      )
    : h('p', { class: 'risk-ok' }, '未发现过期、来源不一致或模型记录缺失。');

  const metaGrid = h(
    'dl',
    { class: 'meta-grid' },
    h('div', { class: 'meta-risk' }, h('dt', null, '风险状态'), h('dd', null, riskNode)),
    h(
      'div',
      null,
      h('dt', null, '生成时间'),
      h('dd', null, summary.generated_at ? timeNode(summary.generated_at) : h('span', { class: 'muted' }, '未记录')),
    ),
    h(
      'div',
      null,
      h('dt', null, '核验时间'),
      h('dd', null, hasVerified ? timeNode(summary.verified_at) : h('span', { class: 'muted' }, '未记录')),
    ),
  );

  const modelBlock = models.length
    ? h(
        'div',
        { class: 'model-block' },
        h('h3', { class: 'subhead' }, '模型与强度'),
        h(
          'table',
          { class: 'model-table' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { scope: 'col' }, '角色'),
              h('th', { scope: 'col' }, '模型'),
              h('th', { scope: 'col' }, '强度'),
            ),
          ),
          h(
            'tbody',
            null,
            models.map((model) =>
              h(
                'tr',
                null,
                h('td', null, typeof model.role === 'string' && model.role.trim() ? model.role.trim() : '未记录'),
                h('td', { class: 'mono' }, typeof model.model === 'string' && model.model.trim() ? model.model.trim() : '未记录'),
                h('td', null, typeof model.effort === 'string' && model.effort.trim() ? model.effort.trim() : '未记录'),
              ),
            ),
          ),
        ),
      )
    : null;

  const overviewText = typeof summary.overview === 'string' ? summary.overview.trim() : '';
  const sourceCount = summarySources.length;
  const overviewNode = h(
    'div',
    { class: 'summary-overview rich-text' },
    parseCitations(overviewText || '（概览正文为空）', sourceCount),
  );
  const sectionNodes = sections.map((section) =>
    h(
      'div',
      { class: 'summary-section' },
      section.title ? h('h3', { class: 'subhead' }, String(section.title)) : null,
      h(
        'p',
        { class: 'rich-text' },
        parseCitations(typeof section.text === 'string' ? section.text : '', sourceCount),
      ),
    ),
  );

  const needsExpand = sectionNodes.length > 0 || overviewText.length > 240;
  let expandBlock = null;
  if (needsExpand) {
    const sectionsWrap = h('div', { class: 'summary-sections', id: 'summary-sections', hidden: true }, sectionNodes);
    const expandLabel = sectionNodes.length ? `展开全文（${sectionNodes.length} 节）` : '展开全文';
    const toggleBtn = h(
      'button',
      {
        type: 'button',
        class: 'expand-btn',
        'aria-expanded': 'false',
        'aria-controls': 'summary-sections',
      },
      h('span', { 'data-expand-label': true }, expandLabel),
      h('span', { class: 'expand-chevron', 'aria-hidden': 'true' }, '▾'),
    );
    toggleBtn.addEventListener('click', () => {
      const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      const next = !expanded;
      toggleBtn.setAttribute('aria-expanded', String(next));
      sectionsWrap.hidden = !next;
      const labelNode = toggleBtn.querySelector('[data-expand-label]');
      if (labelNode) labelNode.textContent = next ? '收起' : expandLabel;
    });
    expandBlock = h('div', { class: 'summary-expand' }, sectionsWrap, toggleBtn);
  }

  let footnoteBlock = null;
  if (summarySources.length) {
    const ol = h('ol', { class: 'footnotes', start: '1', 'aria-label': 'AI 概览引用来源' });
    summarySources.forEach((cited, index) => {
      const n = index + 1;
      const url = safeHttpUrl(cited.url);
      const title =
        typeof cited.title === 'string' && cited.title.trim()
          ? cited.title.trim()
          : url
            ? hostOf(url)
            : `来源 ${n}`;
      const sid = typeof cited.source_id === 'string' ? cited.source_id : '';
      const hasSourceEntry = sid && sources.some((source) => source.id === sid);
      const metaParts = [];
      if (typeof cited.coverage === 'string' && cited.coverage.trim()) {
        const note={full:'原始页面',structured:'官方目录',link:'相关链接',partial:'补充来源',failed:'访问失败',excluded:'未纳入'}[cited.coverage];
        if(note)metaParts.push(h('span',null,note));
      }
      if (cited.fetched_at) metaParts.push(h('span', null, '抓取 ', timeNode(cited.fetched_at)));
      if (hasSourceEntry) {
        metaParts.push(
          h('a', { class: 'footnote-src', href: hashHref(`#${anchorId('source', sid)}`) }, '查看来源条目'),
        );
      }
      ol.appendChild(
        h(
          'li',
          { class: 'footnote', id: `sum-ref-${n}` },
          h('span', { class: 'footnote-num' }, `[${n}]`),
          h(
            'span',
            { class: 'footnote-body' },
            url
              ? externalLink(url, title, { className: 'footnote-title' })
              : h('span', { class: 'footnote-title' }, title),
            h('span', { class: 'footnote-meta' }, metaParts),
          ),
        ),
      );
    });
    footnoteBlock = h(
      'div',
      { class: 'footnote-wrap' },
      h('h3', { class: 'footnotes-title' }, '引用来源'),
      ol,
    );
  }

  return sectionCard(
    'summary',
    'AI 概览',
    { badges, className: stale ? 'summary-card is-stale' : 'summary-card' },
    overviewNode,
    expandBlock,
    h('p',{class:'field-note'},'AI 总结可能失真，请以原始资料为准。',stale?' 来源或工作流已更新，待重新核验。':''),
    h('p',{class:'field-note'},summary.author ? ['作者：',externalLink(`https://github.com/${encodeURIComponent(summary.author)}`,`@${summary.author}`),' · '] : null,timeNode(summary.generated_at)),
    h('p',{class:'field-note'},models.map(m=>`${m.role==='verifier'?'核验：':''}${m.model.split('/').at(-1)}`).join(' / '),' · 全部 high'),
    h('details',{class:'summary-facts'},h('summary',{},'生成与核验详情'),metaGrid,modelBlock),
    footnoteBlock,
  );
}

/* ---------------------------- 外部 AI 总结 ---------------------------- */

function renderExternal(teacher) {
  const list = teacher.external_summaries;
  if (!list.length) return null;
  const items = list.map((item) => {
    const url = safeHttpUrl(item.url);
    const title =
      typeof item.title === 'string' && item.title.trim() ? item.title.trim() : url ? hostOf(url) : '外部总结';
    const meta = [];
    if (item.generated_at) meta.push(h('span', null, '生成 ', timeNode(item.generated_at)));
    if (item.fetched_at) meta.push(h('span', null, '收录 ', timeNode(item.fetched_at)));
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    const excerpt = text
      ? h(
          'details',
          { class: 'fold fold-inline' },
          h('summary', null, '查看外部摘录'),
          h('p', { class: 'rich-text' }, text),
        )
      : null;
    return h(
      'div',
      { class: 'external-item' },
      url
        ? externalLink(url, title, { className: 'external-title' })
        : h('span', { class: 'external-title' }, title),
      meta.length ? h('div', { class: 'external-meta' }, meta) : null,
      excerpt,
    );
  });
  return sectionCard(
    'external',
    '外部 AI 总结',
    { badges: [badge('未经本站核验', 'badge-warn')] },
    h('p', { class: 'field-note' }, '以下内容由外部工具生成，未经本站核验，不参与检索、筛选与 AI 概览引用，仅供延伸阅读。'),
    h('div', { class: 'external-list' }, items),
  );
}

/* ------------------------------ 履历与荣誉 ------------------------------ */

function renderResume(teacher) {
  const groups = [
    { label: '教育背景', items: stringList(teacher.education) },
    { label: '工作经历', items: stringList(teacher.experience) },
    { label: '荣誉奖励', items: stringList(teacher.honors) },
  ].filter((group) => group.items.length);
  if (!groups.length) return null;
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return h(
    'section',
    { class: 'card', id: 'resume', 'aria-label': '履历与荣誉' },
    h(
      'details',
      { class: 'fold' },
      h(
        'summary',
        { class: 'fold-summary' },
        h('h2', { class: 'section-title' }, '履历与荣誉'),
        h('span', { class: 'fold-hint' }, `${groups.map((group) => group.label).join(' / ')} · 共 ${total} 条`),
        h('span', { class: 'fold-chevron', 'aria-hidden': 'true' }, '▾'),
      ),
      h(
        'div',
        { class: 'fold-body' },
        groups.map((group) =>
          h(
            'div',
            { class: 'fact-block' },
            h('h3', { class: 'fact-label' }, group.label),
            h('ul', { class: 'fact-list' }, group.items.map((item) => h('li', null, item))),
          ),
        ),
      ),
    ),
  );
}

/* ------------------------------ 直达入口 ------------------------------ */

function renderLinks(teacher, supplemental=false) {
  const seen = new Set();
  const links = teacher.links.filter((link) => {
    if(link.kind==='icourse'||['academic','teaching','other'].includes(link.kind)!==supplemental)return false;
    if (seen.has(link.url)) return false;
    seen.add(link.url);
    return true;
  });
  if (!links.length) return null;
  const order = ['faculty', 'personal', 'college', 'admissions', 'lab', 'icourse', 'academic', 'teaching', 'other'];
  const rank = (kind) => {
    const index = order.indexOf(String(kind).toLowerCase());
    return index === -1 ? order.length : index;
  };
  const sorted = [...links].sort((a, b) => rank(a.kind) - rank(b.kind));
  return sectionCard(
    supplemental?'academic':'links',
    supplemental?'学术与教学资源':'直达入口',
    { badges: [badge(`${sorted.length} 个`, 'badge-soft')] },
    h(
      'ul',
      { class: 'link-list' },
      sorted.map((link) => {
        const host = hostOf(link.url);
        const title = link.title || host || link.url;
        const sub = [kindLabel(link.kind), host].filter(Boolean).join(' · ');
        return h(
          'li',
          { class: 'link-item' },
          h(
            'a',
            { href: link.url, target: '_blank', rel: 'noopener noreferrer', title: link.url },
            h(
              'span',
              { class: 'link-title' },
              title,
              h('span', { class: 'link-arrow', 'aria-hidden': 'true' }, ' ↗'),
            ),
            h('span', { class: 'link-host' }, sub),
          ),
        );
      }),
    ),
  );
}

/* ------------------------------ 来源与核验 ------------------------------ */

function renderSources(teacher, sources, citedIds) {
  if (!sources.length) {
    return sectionCard('sources', '来源与核验', {}, h('p', { class: 'muted' }, '暂未收录来源记录。'));
  }
  const items = sources.map((source) => {
    const url = safeHttpUrl(source.url);
    const sid = typeof source.id === 'string' ? source.id : '';
    const title =
      typeof source.title === 'string' && source.title.trim()
        ? source.title.trim()
        : url
          ? hostOf(url)
          : '来源';
    const statusRaw = typeof source.status === 'string' ? source.status.trim().toLowerCase() : '';
    const statusText = statusLabel(statusRaw);
    const meta = [h('span', { class: 'source-kind' }, kindLabel(source.kind))];
    if (statusRaw) {
      const statusCls =
        statusRaw === 'ok'
          ? 'status-ok'
          : statusRaw === 'missing'
            ? 'status-missing'
            : statusRaw === 'error'
              ? 'status-error'
              : 'status-unknown';
      const statusTitle =
        statusRaw === 'error'
          ? '上次抓取异常，信息可能未更新'
          : statusRaw === 'missing'
            ? '来源内容缺失'
            : undefined;
      meta.push(
        h(
          'span',
          { class: `status-pill ${statusCls}`, title: statusTitle },
          statusText || statusRaw,
        ),
      );
    }
    if (source.fetched_at) meta.push(h('span', null, '自动采集 ', timeNode(source.fetched_at)));
    if (source.checked_at) meta.push(h('span', null, '查链 ', timeNode(source.checked_at)));
    if (source.source_updated_at) meta.push(h('span', null, '来源更新 ', timeNode(source.source_updated_at)));
    if (source.published_at) meta.push(h('span', null, '发布 ', timeNode(source.published_at)));
    const cited = sid && citedIds.has(sid);
    return h(
      'li',
      { class: 'source-item', id: sid ? anchorId('source', sid) : undefined },
      h(
        'div',
        { class: 'source-head' },
        url ? externalLink(url, title, { className: 'source-title' }) : h('span', { class: 'source-title' }, title),
        cited ? badge('AI 引用', 'badge-ai') : null,
      ),
      h('div', { class: 'source-meta' }, meta),
    );
  });
  return sectionCard(
    'sources',
    '来源与核验',
    { badges: [badge(`${sources.length} 条`, 'badge-soft')] },
    h('ul', { class: 'source-list' }, items),
  );
}

/* ------------------------------ 纠错反馈 ------------------------------ */

function renderCorrection(teacher) {
  const repo = repoUrl();
  if (!repo) return null;
  let href = '';
  try {
    const url = new URL(`${repo}/issues/new`);
    url.searchParams.set('title', `教师信息纠错：${teacher.name}（${teacher.id}）`);
    url.searchParams.set('template','correction.yml');
    url.searchParams.set('teacher',`${teacher.name} · ${location.href}`);
    href = url.href;
  } catch {
    return null;
  }
  return sectionCard(
    'correction',
    '纠错与反馈',
    {},
    h('p', { class: 'correction-text' }, '发现信息有误、链接失效或需要补充？欢迎提交纠错，并附上公开证据链接。'),
    h(
      'a',
      { class: 'btn secondary correction-link', href, target: '_blank', rel: 'noopener noreferrer' },
      '提交纠错 Issue ↗',
    ),
  );
}

/* ------------------------------ 页面装配 ------------------------------ */

function renderTeacher(teacher) {
  document.title = `${teacher.name} · 教师档案 · 中科大教师导航`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    const bits = [
      teacher.name,
      ...stringList(teacher.units).slice(0, 2),
      ...stringList(teacher.titles).slice(0, 1),
    ].filter(Boolean);
    metaDesc.setAttribute(
      'content',
      `${bits.join(' · ')}：联系方式、招生与进组、课程、AI 概览与可追溯来源。`,
    );
  }

  const sources = teacher.sources;
  const summary = isObj(teacher.summary) ? teacher.summary : null;
  const citedIds = new Set();
  if (summary && Array.isArray(summary.sources)) {
    for (const cited of summary.sources) {
      if (isObj(cited) && typeof cited.source_id === 'string' && cited.source_id) citedIds.add(cited.source_id);
    }
  }

  const shareHost = h('section', { class: 'card share-section', id: 'share' });
  const mainChildren = [
    renderContact(teacher),
    editionPanel(teacher, sources),
    renderRecruitment(teacher),
    renderResume(teacher),
    renderLinks(teacher,true),
    renderCourses(teacher),
    renderExternal(teacher),
  ].filter(Boolean);
  const sideChildren = [
    renderLinks(teacher),
    shareHost,
    renderSources(teacher, sources, citedIds),
    renderCorrection(teacher),
  ].filter(Boolean);

  const article = h(
    'article',
    { class: 'profile' },
    renderHead(teacher),
    h(
      'div',
      { class: 'detail-layout' },
      h('div', { class: 'detail-main' }, mainChildren),
      h('aside', { class: 'detail-side', 'aria-label': '快捷入口与来源核验' }, sideChildren),
    ),
  );

  root.setAttribute('aria-busy', 'false');
  root.replaceChildren(article);

  try {
    const maybe = mountShare(shareHost, teacher);
    if (maybe && typeof maybe.catch === 'function') {
      maybe.catch(() => {
        shareHost.hidden = true;
      });
    }
  } catch {
    shareHost.hidden = true;
  }
}

function renderLoading() {
  root.setAttribute('aria-busy', 'true');
  root.replaceChildren(h('div', { class: 'card state-card' }, h('p', null, '正在加载教师档案…')));
}

function renderError(title, message, { retry = false } = {}) {
  document.title = `${title} · 中科大教师导航`;
  root.setAttribute('aria-busy', 'false');
  const actions = h(
    'div',
    { class: 'state-actions' },
    h('a', { class: 'btn secondary', href: new URL('./', document.baseURI).href }, '返回教师目录'),
  );
  if (retry) {
    actions.appendChild(h('button', { type: 'button', class: 'btn primary', on: { click: load } }, '重试'));
  }
  root.replaceChildren(
    h(
      'div',
      { class: 'card state-card error-card' },
      h('h1', { class: 'error-title' }, title),
      h('p', { class: 'error-text' }, message),
      actions,
    ),
  );
}

async function load() {
  const id = teacherIdFromPath();
  if (!id) {
    renderError(
      '无法打开教师档案',
      '链接中缺少有效的教师编号。请从教师目录进入对应教师页面（路径形如 teacher/t 加 16 位十六进制 /）。',
    );
    return;
  }
  renderLoading();
  try {
    const res = await fetch(new URL(`data/teachers/${id}.json`, document.baseURI).href, { cache: 'no-cache' });
    if (res.status === 404) {
      renderError('未找到该教师档案', `教师编号 ${id} 暂无档案，可能尚未收录或链接有误。`);
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    if (!isObj(raw) || typeof raw.name !== 'string' || !raw.name.trim()) throw new Error('档案数据格式无效');
    renderTeacher(normalizeTeacher(raw, id));
  } catch (error) {
    console.error(error);
    renderError('加载教师档案失败', '请检查网络连接后重试；若持续失败，请返回目录选择其他教师。', { retry: true });
  }
}

initChrome();
load();
