/**
 * 教师目录：仅按中英文姓名检索（不含拼音），
 * 高级筛选可折叠，同类“或”、跨类“且”，即时生效、可移除、可清空并同步 URL。
 */
import { h, stringList, initChrome, safeHttpUrl } from './common.mjs';

const FACET_DEFS = [
  { key: 'summary', label: '概览', values: (t) => t.has_summary ? ['有 AI 概览'] : [] },
  {
    key: 'age',
    label: '年龄',
    values: (t) => (typeof t.age_group === 'string' && t.age_group.trim() ? [t.age_group.trim()] : []),
  },
  { key: 'unit', label: '学院', values: (t) => stringList(t.units) },
  { key: 'title', label: '职称', values: (t) => stringList(t.titles) },
  { key: 'discipline', label: '学科', values: (t) => stringList(t.disciplines) },
  { key: 'role', label: '导师', values: (t) => stringList(t.roles) },
  {
    key: 'undergrad',
    label: '本科进组',
    values: (t) =>
      typeof t.undergraduate === 'string' && t.undergraduate.trim() ? ['欢迎本科生进组'] : [],
  },
  {
    key: 'recruit',
    label: '招生',
    values: (t) =>
      t.has_recruitment === true || stringList(t.recruitment).length ? ['有招生说明'] : [],
  },
];

const els = {
  form: document.getElementById('filters'),
  q: document.getElementById('q'),
  clearSearch: document.getElementById('clear-search'),
  filterToggle: document.getElementById('filter-toggle'),
  filterCount: document.getElementById('filter-count'),
  filterPanel: document.getElementById('filter-panel'),
  facetGroups: document.getElementById('facet-groups'),
  activeFilters: document.getElementById('active-filters'),
  clearFilters: document.getElementById('clear-filters'),
  panelDone: document.getElementById('panel-done'),
  resultStatus: document.getElementById('result-status'),
  loadError: document.getElementById('load-error'),
  loadErrorText: document.getElementById('load-error-text'),
  retryLoad: document.getElementById('retry-load'),
  list: document.getElementById('teacher-list'),
  emptyState: document.getElementById('empty-state'),
  emptyText: document.getElementById('empty-text'),
  emptyClear: document.getElementById('empty-clear'),
};

const selected = Object.fromEntries(FACET_DEFS.map((def) => [def.key, new Set()]));
let query = '';
let items = [];
let facetOptions = [];
let facetMap = {};
let cardCache = new Map();
let ready = false;

const compact = (value) => String(value ?? '').toLowerCase().replace(/\s+/gu, '');

function teacherHref(id) {
  return new URL(`teacher/${id}/`, document.baseURI).href;
}

function prepare(raw) {
  const out = [];
  const seen = new Set();
  for (const teacher of Array.isArray(raw) ? raw : []) {
    if (!teacher || typeof teacher !== 'object') continue;
    const id = typeof teacher.id === 'string' ? teacher.id : '';
    const name = typeof teacher.name === 'string' ? teacher.name.trim() : '';
    if (!/^t[0-9a-f]{16}$/.test(id) || !name || seen.has(id)) continue;
    seen.add(id);
    const names = [...new Set([name, ...stringList(teacher.names)].map(compact).filter(Boolean))];
    const facets = {};
    for (const def of FACET_DEFS) facets[def.key] = [...new Set(def.values(teacher))];
    out.push({ teacher: { ...teacher, id, name }, names, facets });
  }
  return out;
}

function buildFacets(list) {
  facetOptions = FACET_DEFS.map((def) => {
    const counts = new Map();
    for (const item of list) {
      for (const value of item.facets[def.key]) counts.set(value, (counts.get(value) || 0) + 1);
    }
    const options = [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'zh-CN'));
    return { ...def, options, optionValues: new Set(options.map((o) => o.value)) };
  });
  facetMap = Object.fromEntries(facetOptions.map((def) => [def.key, def]));
}

function parseUrlState() {
  const params = new URLSearchParams(location.search);
  query = (params.get('q') || '').trim();
  for (const def of FACET_DEFS) {
    const set = new Set();
    const valid = facetMap[def.key] ? facetMap[def.key].optionValues : new Set();
    for (const raw of params.getAll(def.key)) {
      const value = raw.trim();
      if (value && valid.has(value)) set.add(value);
    }
    selected[def.key] = set;
  }
}

function buildParams() {
  const params = new URLSearchParams();
  const trimmed = query.trim();
  if (trimmed) params.set('q', trimmed);
  for (const def of FACET_DEFS) {
    const set = selected[def.key];
    if (!set || !set.size || !facetMap[def.key]) continue;
    for (const { value } of facetMap[def.key].options) {
      if (set.has(value)) params.append(def.key, value);
    }
  }
  return params;
}

function syncUrl() {
  if (!ready) return;
  const qs = buildParams().toString();
  const next = `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`;
  const current = `${location.pathname}${location.search}${location.hash}`;
  if (next !== current) history.replaceState(history.state, '', next);
}

function renderFacetPanel() {
  const frag = document.createDocumentFragment();
  for (const def of facetOptions) {
    if (!def.options.length) continue;
    const labelId = `facet-label-${def.key}`;
    const chips = def.options.map(({ value, count }) =>
      h(
        'label',
        { class: 'facet-option' },
        h('input', {
          type: 'checkbox',
          dataset: { facet: def.key, value },
          on: {
            change: (event) => {
              const set = selected[def.key];
              if (event.target.checked) set.add(value);
              else set.delete(value);
              applyState();
            },
          },
        }),
        h('span', { class: 'facet-text' }, value),
        h('span', { class: 'facet-count' }, String(count)),
      ),
    );
    const options=h('div',{class:'facet-options'},chips);
    const group=h('div',{class:'facet-group',role:'group','aria-labelledby':labelId},h('span',{class:'facet-label',id:labelId},def.label));
    if(chips.length>12){
      const search=h('input',{type:'search',class:'facet-search',placeholder:`查找${def.label}`,'aria-label':`查找${def.label}选项`});
      const empty=h('span',{class:'field-note',role:'status'});
      search.addEventListener('input',()=>{
        let visible=0;
        chips.forEach((chip,i)=>{chip.hidden=!compact(def.options[i].value).includes(compact(search.value));if(!chip.hidden)visible++;});
        empty.textContent=visible?'':'没有匹配的选项';
      });
      group.append(h('div',{class:'facet-lookup'},search,empty,options));
    }else group.append(options);
    frag.append(group);
  }
  if (!frag.childNodes.length) {
    frag.appendChild(h('p', { class: 'muted' }, '暂无可筛选的字段。'));
  }
  els.facetGroups.replaceChildren(frag);
}

function syncControls() {
  if (els.q.value !== query) els.q.value = query;
  els.clearSearch.hidden = !query.trim();
  for (const input of els.facetGroups.querySelectorAll('input[data-facet]')) {
    const set = selected[input.dataset.facet];
    input.checked = !!(set && set.has(input.dataset.value));
  }
  const count = FACET_DEFS.reduce((sum, def) => sum + (selected[def.key]?.size || 0), 0);
  els.filterCount.hidden = count === 0;
  els.filterCount.textContent = String(count);
  els.clearFilters.hidden = count===0;
}

function makeChip(label, ariaLabel, onClick) {
  return h(
    'button',
    { type: 'button', class: 'active-chip', 'aria-label': ariaLabel, title: ariaLabel, on: { click: onClick } },
    h('span', { class: 'chip-text' }, label),
    h('span', { class: 'chip-x', 'aria-hidden': 'true' }, '×'),
  );
}

function renderActive() {
  const chips = [];
  for (const def of FACET_DEFS) {
    const set = selected[def.key];
    if (!set || !set.size || !facetMap[def.key]) continue;
    for (const { value } of facetMap[def.key].options) {
      if (!set.has(value)) continue;
      chips.push(
        makeChip(`${def.label}：${value}`, `移除筛选 ${def.label} ${value}`, () => {
          set.delete(value);
          applyState();
          (els.activeFilters.querySelector('button')??els.filterToggle).focus();
        }),
      );
    }
  }
  els.activeFilters.replaceChildren(...chips);
  els.activeFilters.hidden = chips.length === 0;
}

function buildCard(teacher) {
  const name = teacher.name;
  const altNames = [...new Set(stringList(teacher.names).filter((n) => n !== name))];
  const units = stringList(teacher.units);
  const titles = stringList(teacher.titles);
  const roles = stringList(teacher.roles);
  const disciplines = stringList(teacher.disciplines);
  const directions = stringList(teacher.directions);

  const tagItems = [
    ...titles.map((text) => ({ text, cls: 'tag-title' })),
    ...roles.map((text) => ({ text, cls: 'tag-role' })),
  ];
  const shownTags = tagItems.slice(0, 3);
  const extraTags = tagItems.length - shownTags.length;
  const shownDisc = disciplines.slice(0, 2);
  const extraDisc = disciplines.length - shownDisc.length;

  const tagNodes = [];
  for (const item of shownTags) tagNodes.push(h('span', { class: `tag ${item.cls}` }, item.text));
  if (extraTags > 0) {
    tagNodes.push(
      h(
        'span',
        { class: 'tag tag-more', title: tagItems.slice(3).map((it) => it.text).join(' · ') },
        `+${extraTags}`,
      ),
    );
  }
  for (const value of shownDisc) tagNodes.push(h('span', { class: 'tag tag-discipline' }, value));
  if (extraDisc > 0) {
    tagNodes.push(
      h(
        'span',
        { class: 'tag tag-more', title: disciplines.slice(2).join(' · ') },
        `+${extraDisc}`,
      ),
    );
  }

  const flags = [];
  if (typeof teacher.undergraduate === 'string' && teacher.undergraduate.trim()) {
    flags.push({ text: '欢迎本科生进组', cls: 'flag-ok' });
  }
  if (teacher.has_recruitment === true || stringList(teacher.recruitment).length) {
    flags.push({ text: '招生说明', cls: 'flag-blue' });
  }
  if (teacher.has_summary === true || (teacher.summary && typeof teacher.summary === 'object')) {
    flags.push({ text: 'AI 概览', cls: 'flag-ai' });
  }
  if (teacher.has_courses === true || (Array.isArray(teacher.courses) && teacher.courses.length > 0)) {
    flags.push({ text: '课程', cls: 'flag-teal' });
  }

  const dirText = directions.join('；');
  const unitText = units.join(' · ');

  const entries = new Map();
  for (const {kind, url} of teacher.links ?? []) {
    const label = {personal:'个人主页',faculty:'教师主页',college:'学院',lab:'课题组'}[kind];
    if(label && safeHttpUrl(url) && !entries.has(label))entries.set(label,url);
  }
  const article = h(
    'article',
    { class: 'teacher-card' },
    h(
      'header',
      { class: 'card-head' },
      h('h3', { class: 'card-name' }, h('a', { class: 'card-link', href: teacherHref(teacher.id), 'aria-label': `查看 ${name} 详情` }, name)),
      altNames.length
        ? h('p', { class: 'card-alt', title: altNames.join(' · ') }, altNames.join(' · '))
        : null,
    ),
    units.length
      ? h('p', { class: 'card-unit', title: unitText }, unitText)
      : h('p', { class: 'card-unit muted' }, '院系未收录'),
    tagNodes.length ? h('div', { class: 'card-tags' }, tagNodes) : null,
    dirText ? h('p', { class: 'card-directions', title: dirText }, dirText) : null,
    flags.length
      ? h(
          'ul',
          { class: 'card-flags', 'aria-label': '档案标记' },
          flags.map((flag) => h('li', { class: `flag ${flag.cls}` }, flag.text)),
        )
      : null,
  );
  if(entries.size)article.append(h('div',{class:'card-entries'},[...entries].slice(0,3).map(([label,href])=>h('a',{href,target:'_blank',rel:'noopener noreferrer'},label+' ↗'))));
  return h('li', { class: 'card-cell' }, article);
}

function matchesQuery(item, q) {
  if (!q) return true;
  return item.names.some((name) => name.includes(q));
}

function matchesFacets(item) {
  for (const def of FACET_DEFS) {
    const set = selected[def.key];
    if (!set || !set.size) continue;
    const values = item.facets[def.key];
    let hit = false;
    for (const value of values) {
      if (set.has(value)) {
        hit = true;
        break;
      }
    }
    if (!hit) return false;
  }
  return true;
}

function renderResults() {
  const q = compact(query);
  const matched = [];
  for (const item of items) {
    if (matchesQuery(item, q) && matchesFacets(item)) matched.push(item.teacher);
  }
  const total = items.length;
  const filtered = !!q || FACET_DEFS.some((def) => selected[def.key]?.size);
  els.resultStatus.textContent = filtered
    ? `显示 ${matched.length} / 共 ${total} 份档案`
    : `共 ${total} 份档案`;

  const more=document.getElementById('more-results');
  let shown=0;
  const appendPage=()=>{
    const nodes = matched.slice(shown,shown+48).map((teacher) => {
    let node = cardCache.get(teacher.id);
    if (!node) {
      node = buildCard(teacher);
      cardCache.set(teacher.id, node);
    }
    return node;
  });
    shown+=nodes.length;
    els.list.append(...nodes);
    more.hidden=shown>=matched.length;
  };
  els.list.replaceChildren();
  more.onclick=appendPage;
  appendPage();
  const empty = matched.length === 0;
  els.list.hidden = empty;
  els.emptyState.hidden = !empty;
  if (empty) {
    els.emptyText.textContent =
      total === 0
        ? '教师目录为空，请稍后再试。'
        : '没有找到匹配的教师。可尝试缩短姓名，或移除部分筛选条件。';
  }
}

function applyState() {
  if (!ready) return;
  syncControls();
  renderActive();
  renderResults();
  syncUrl();
}

function clearAll() {
  query = '';
  for (const def of FACET_DEFS) selected[def.key] = new Set();
  applyState();
}

function setPanel(open) {
  els.filterPanel.hidden = !open;
  els.filterToggle.setAttribute('aria-expanded', String(open));
}

function wireEvents() {
  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    query = els.q.value;
    applyState();
  });
  els.q.addEventListener('input', () => {
    query = els.q.value;
    applyState();
  });
  els.q.addEventListener('keydown', (event) => {
    if (!event.defaultPrevented && event.key === 'Escape' && els.q.value) {
      event.preventDefault();
      query = '';
      els.q.value = '';
      applyState();
    }
  });
  els.clearSearch.addEventListener('click', () => {
    query = '';
    els.q.value = '';
    applyState();
    els.q.focus();
  });
  els.clearFilters.addEventListener('click',()=>{
    for(const set of Object.values(selected))set.clear();
    for(const input of els.filterPanel.querySelectorAll('.facet-search')){input.value='';input.dispatchEvent(new Event('input'));}
    applyState();els.filterToggle.focus();
  });
  els.form.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!els.filterPanel.hidden){e.preventDefault();setPanel(false);els.filterToggle.focus();}
  },true);
  els.list.addEventListener('click',event=>{
    if(event.target.closest('.card-link'))try{sessionStorage.setItem('teacher-list-url',location.href);}catch{}
  });
  els.emptyClear.addEventListener('click', () => {
    clearAll();
    els.q.focus();
  });
  els.filterToggle.addEventListener('click', () => setPanel(els.filterPanel.hidden));
  els.panelDone.addEventListener('click', () => {
    setPanel(false);
    els.filterToggle.focus();
  });
  els.retryLoad.addEventListener('click', loadIndex);
  window.addEventListener('popstate', () => {
    parseUrlState();
    applyState();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
    ) {
      return;
    }
    event.preventDefault();
    els.q.focus();
    els.q.select();
  });
}

async function loadIndex() {
  ready = false;
  els.loadError.hidden = true;
  els.emptyState.hidden = true;
  els.list.hidden = true;
  els.resultStatus.textContent = '正在加载教师目录…';
  try {
    const res = await fetch(new URL('data/index.json', document.baseURI).href, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('目录格式无效');
    items = prepare(data);
    buildFacets(items);
    cardCache = new Map();
    for (const def of FACET_DEFS) selected[def.key] = new Set();
    query = '';
    parseUrlState();
    renderFacetPanel();
    ready = true;
    applyState();
  } catch (error) {
    ready = false;
    items = [];
    cardCache = new Map();
    els.list.replaceChildren();
    els.list.hidden = true;
    els.emptyState.hidden = true;
    els.resultStatus.textContent = '教师目录未能加载';
    els.loadErrorText.textContent = '教师目录加载失败，请检查网络后重试。';
    els.loadError.hidden = false;
  }
}

initChrome();
wireEvents();
loadIndex();
