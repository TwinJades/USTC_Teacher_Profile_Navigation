import { absolute, json, makeSource, page } from '../lib/web.mjs';

const ORIGIN = 'https://faculty.ustc.edu.cn';
const SEARCH_ENDPOINT = `${ORIGIN}/system/resource/tsites/advancesearch.jsp`;
const DEFAULT_PAGE_SIZE = 100;
const CONCURRENCY = 4;

// Human entry pages. The roster data itself is loaded by search.jsp from
// advancesearch.jsp with the fixed view/site identifiers below.
export const FACULTY_SEARCH_PAGE = `${ORIGIN}/search.jsp?urltype=tree.TreeTempUrl&wbtreeid=1016`;
export const FACULTY_UNITS_PAGE = `${ORIGIN}/xylbx.jsp?urltype=tree.TreeTempUrl&wbtreeid=1014`;
export const FACULTY_DISCIPLINES_PAGE = `${ORIGIN}/xkfx.jsp?urltype=tree.TreeTempUrl&wbtreeid=1015`;

const VIEW_PARAMS = {
  productType: '0',
  viewUniqueId: '1066239',
  showlang: 'zh_CN',
  viewmode: '8',
  viewid: '1066239',
  siteOwner: '2006639312',
};

function textOf(value) {
  return String(value ?? '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}

function unique(values) {
  return [...new Set(values.map(textOf).filter(Boolean))];
}

function compact(object) {
  for (const key of Object.keys(object)) {
    const value = object[key];
    if (Array.isArray(value) ? value.length === 0 : !value) delete object[key];
  }
  return object;
}

export function normalizeFacultyName(value) {
  return textOf(value).replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '');
}

export function facultyPageSize(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.min(DEFAULT_PAGE_SIZE, Math.trunc(number))
    : DEFAULT_PAGE_SIZE;
}

export function searchUrl({ collegeId = '', disciplineId = '', page: pageNumber = 1, pageSize = DEFAULT_PAGE_SIZE } = {}) {
  const params = new URLSearchParams({
    collegeid: String(collegeId ?? ''),
    disciplineid: String(disciplineId || '0'),
    pageindex: String(pageNumber),
    pagesize: String(facultyPageSize(pageSize)),
    ...VIEW_PARAMS,
  });
  return `${SEARCH_ENDPOINT}?${params}`;
}

export function canonicalTeacherUrl(href) {
  const resolved = absolute(href, ORIGIN);
  if (!resolved) return '';
  let url;
  try {
    url = new URL(resolved);
  } catch {
    return '';
  }
  const facultyHost = url.hostname.toLowerCase() === 'faculty.ustc.edu.cn';
  url.hash = '';
  url.pathname = url.pathname.replace(/\/+/g, '/');
  if (facultyHost) {
    url.protocol = 'https:';
    url.search = '';
    if (
      url.pathname === '/' ||
      /^\/(?:index|search|jsjg|pyjslb|rdzy|zxzy|gyzy|xyjslb|xkjslb|xylbx|xkfx)\.jsp$/i.test(url.pathname)
    ) {
      return '';
    }
  }
  return url.href;
}

function splitCollegeName(value) {
  const raw = String(value ?? '').replace(/&nbsp;|&#160;/gi, '\u00a0');
  return raw
    .split(/\u00a0+|\s{2,}|\//)
    .map(textOf)
    .filter(Boolean);
}

function recordUnits(raw) {
  const unit = textOf(raw?.unit);
  const specific = unit && !/(?:\.\.\.|…)/.test(unit) ? unit.split('/').map(textOf).filter(Boolean) : [];
  const college = splitCollegeName(raw?.collegeName);
  return unique([...specific, ...college]);
}

export function normalizeFacultyRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = normalizeFacultyName(raw.name || raw.showName || raw.teacherName);
  const profileUrl = canonicalTeacherUrl(raw.url);
  const uid = raw.a === null || raw.a === undefined ? '' : textOf(raw.a);
  if (!name || !profileUrl) return null;

  const facultyProfile = new URL(profileUrl).hostname.toLowerCase() === 'faculty.ustc.edu.cn';
  const anchor = facultyProfile || !uid ? profileUrl : `faculty:${uid}`;
  const ename = normalizeFacultyName(raw.ename);
  const title = textOf(raw.prorank);
  const roles = unique([textOf(raw.gtutor), textOf(raw.doctorTutor)]);
  const honors = unique([textOf(raw.academician)]);
  const units = recordUnits(raw);

  return {
    name,
    ename,
    anchor,
    profileUrl,
    units,
    title,
    roles,
    honors,
    email: textOf(raw.mail ?? raw.email),
    phone: textOf(raw.phone),
    office: textOf(raw.address),
    uid,
  };
}

export function parseSearchPayload(payload, options = {}) {
  const pageSize = facultyPageSize(options.pageSize);
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.teacherData)) {
    throw new Error('教师名录响应格式异常');
  }
  const total = Number(payload.totalnum);
  if (!Number.isInteger(total) || total < 0) {
    throw new Error('教师名录总数异常');
  }
  const raw = payload.teacherData;
  if (total === 0 && raw.length) {
    throw new Error('教师名录总数与记录不一致');
  }
  const records = raw.map(normalizeFacultyRecord).filter(Boolean);
  if (raw.length && !records.length) {
    throw new Error('教师名录页面没有可解析的记录');
  }
  return {
    total,
    totalPages: total ? Math.ceil(total / pageSize) : 0,
    records,
  };
}

export function facultyFacts(record, discipline) {
  const facts = compact({
    names: unique([record.name, record.ename]),
    units: record.units,
    titles: record.title ? [record.title] : [],
    roles: record.roles,
    honors: record.honors,
    emails: record.email ? [record.email] : [],
    phones: record.phone ? [record.phone] : [],
    offices: record.office ? [record.office] : [],
    ids: record.uid ? [`faculty:${record.uid}`] : [],
  });
  if (discipline) facts.disciplines = [discipline];
  return facts;
}

function recordText(record, headings = []) {
  return [
    ...headings,
    `姓名：${record.name}`,
    record.ename && record.ename !== record.name ? `英文名：${record.ename}` : '',
    record.units.length ? `单位：${record.units.join('；')}` : '',
    record.title ? `职称：${record.title}` : '',
    record.roles.length ? `角色：${record.roles.join('；')}` : '',
    record.honors.length ? `荣誉：${record.honors.join('；')}` : '',
    record.email ? `邮箱：${record.email}` : '',
    record.phone ? `电话：${record.phone}` : '',
    record.office ? `办公地点：${record.office}` : '',
    `主页：${record.profileUrl}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function facultyLink(record) {
  return [{ kind: 'faculty', title: '教师主页', url: record.profileUrl }];
}

function rosterRow(record, { url, page: pageNumber, scopeName }) {
  const title = scopeName
    ? `${scopeName}教师名录（第 ${pageNumber} 页）`
    : `中国科学技术大学教师名录（第 ${pageNumber} 页）`;
  const source = makeSource(
    {
      url,
      kind: 'faculty',
      title,
      facts: facultyFacts(record),
      links: facultyLink(record),
    },
    recordText(record),
    `faculty:roster:${record.anchor}`,
  );
  return { name: record.name, source, anchors: [record.anchor] };
}

function disciplineRow(record, discipline, { url, page: pageNumber }) {
  const title = `学科方向：${discipline.name}教师名录（第 ${pageNumber} 页）`;
  const source = makeSource(
    {
      url,
      kind: 'faculty',
      title,
      facts: facultyFacts(record, discipline.name),
      links: facultyLink(record),
    },
    recordText(record, [`学科方向：${discipline.name}`]),
    `faculty:discipline:${discipline.id}:${record.anchor}`,
  );
  return { name: record.name, source, anchors: [record.anchor] };
}

export function parseUnitTree($) {
  const list = $('#tsites_teacher_query_college_id').next('ul.select_list');
  const roots = [];
  const stack = [];

  list.find('li').each((_, element) => {
    const id =
      String(element.attribs?.id || '').match(/^xy(\d+)$/)?.[1] ||
      String(element.attribs?.onclick || '').match(/selectByCollege\([^,]+,\s*(\d+)\s*\)/)?.[1] ||
      '';
    if (!id) return;

    const raw = $(element).text().replace(/\s+/g, ' ').trim();
    const match = raw.match(/^((?:\|[-]+)*)\s*(.*)$/);
    const prefix = match?.[1] || '';
    const name = textOf(match?.[2] || raw);
    if (!name) return;

    const depth = Math.max(1, (prefix.match(/-/g) || []).length / 2);
    while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
    const parent = stack[stack.length - 1] || null;
    const node = {
      id,
      name,
      depth,
      path: parent ? `${parent.path}/${name}` : name,
      children: [],
    };
    if (parent) parent.children.push(node);
    else roots.push(node);
    stack.push(node);
  });

  return roots;
}

export function resolveUnit(tree, selector) {
  const nodes = [];
  const walk = list => {
    for (const node of list || []) {
      nodes.push(node);
      walk(node.children);
    }
  };
  walk(tree);

  const raw =
    selector && typeof selector === 'object'
      ? selector.id ?? selector.name ?? selector.path ?? ''
      : selector;
  const query = textOf(raw);
  if (!query) throw new Error('单位选择不能为空');

  const idMatch = query.match(/^(?:xy)?(\d+)$/i);
  if (idMatch) {
    const found = nodes.find(node => node.id === idMatch[1]);
    if (found) return found;
    throw new Error(`未找到单位：${query}`);
  }

  const parts = query.split('/').map(textOf).filter(Boolean);
  if (parts.length > 1) {
    const found = nodes.find(node => {
      const nodeParts = node.path.split('/');
      if (nodeParts.length < parts.length) return false;
      return parts.every((part, index) => nodeParts[nodeParts.length - parts.length + index] === part);
    });
    if (found) return found;
    throw new Error(`未找到单位：${query}`);
  }

  const found = nodes.find(node => node.name === query);
  if (!found) throw new Error(`未找到单位：${query}`);
  return found;
}

export function parseDisciplineList($) {
  const seen = new Set();
  const disciplines = [];
  $('a[href*="xkjslb.jsp"]').each((_, element) => {
    const href = String(element.attribs?.href || '');
    if (!/urltype=tsites\.DisciplineTeacherList/i.test(href)) return;
    const id = href.match(/[?&]id=(\d+)/)?.[1];
    const name = textOf($(element).text());
    if (!id || !name || seen.has(id)) return;
    seen.add(id);
    disciplines.push({ id, name });
  });
  return disciplines;
}

export async function getUnitTree(loadPage = page) {
  const $ = await loadPage(FACULTY_SEARCH_PAGE);
  const tree = parseUnitTree($);
  if (!tree.length) throw new Error('未解析到院系单位层级');
  return tree;
}

async function mapLimit(items, limit, fn) {
  const output = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      output[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return output;
}

async function fetchSearchPage(loadJson, params, pageNumber, pageSize, label) {
  const url = searchUrl({ ...params, page: pageNumber, pageSize });
  let payload;
  try {
    payload = await loadJson(url);
  } catch (error) {
    throw new Error(`${label}第 ${pageNumber} 页抓取失败：${error?.message || error}`, { cause: error });
  }
  return { url, ...parseSearchPayload(payload, { pageSize }) };
}

async function fetchSearchPages(loadJson, params, pageSize, label) {
  const first = await fetchSearchPage(loadJson, params, 1, pageSize, label);
  if (first.total === 0) return [];
  if (!first.records.length) throw new Error(`${label}第 1 页为空`);

  const pages = [{ page: 1, url: first.url, records: first.records }];
  if (first.totalPages <= 1) return pages;

  const remaining = Array.from({ length: first.totalPages - 1 }, (_, index) => index + 2);
  const rest = await mapLimit(remaining, CONCURRENCY, async pageNumber => {
    const current = await fetchSearchPage(loadJson, params, pageNumber, pageSize, label);
    if (current.total !== first.total) {
      throw new Error(`${label}第 ${pageNumber} 页总数与首页不一致`);
    }
    if (!current.records.length) throw new Error(`${label}第 ${pageNumber} 页为空`);
    return { page: pageNumber, url: current.url, records: current.records };
  });
  return [...pages, ...rest];
}

export async function collect(options = {}) {
  const loadJson = options.json || json;
  const loadPage = options.page || page;
  const pageSize = facultyPageSize(options.pageSize);
  const includeDisciplines = options.includeDisciplines !== false && options.disciplines !== false;
  const selector = options.unit ?? options.unitId ?? options.unitName ?? options.unitPath;

  let unit = null;
  if (selector !== undefined && selector !== null && selector !== '') {
    const tree = await getUnitTree(loadPage);
    unit = resolveUnit(tree, selector);
  }
  const collegeId = unit?.id || '';
  const scopeName = unit?.name || '';

  const rosterPages = await fetchSearchPages(
    loadJson,
    { collegeId },
    pageSize,
    scopeName ? `${scopeName}教师名录` : '教师名录',
  );
  const rosterRows = [];
  const seenRoster = new Set();
  for (const current of rosterPages) {
    for (const record of current.records) {
      if (seenRoster.has(record.anchor)) continue;
      seenRoster.add(record.anchor);
      rosterRows.push(rosterRow(record, { url: current.url, page: current.page, scopeName }));
    }
  }

  const disciplineRows = [];
  if (includeDisciplines) {
    const $ = await loadPage(FACULTY_DISCIPLINES_PAGE);
    const disciplines = parseDisciplineList($);
    if (!disciplines.length) throw new Error('未解析到学科方向目录');

    const groups = await mapLimit(disciplines, 2, async discipline => {
      const pages = await fetchSearchPages(
        loadJson,
        { collegeId, disciplineId: discipline.id },
        pageSize,
        `学科方向“${discipline.name}”教师名录`,
      );
      const rows = [];
      const seen = new Set();
      for (const current of pages) {
        for (const record of current.records) {
          const key = `${discipline.id}:${record.anchor}`;
          if (seen.has(key)) continue;
          seen.add(key);
          rows.push(disciplineRow(record, discipline, { url: current.url, page: current.page }));
        }
      }
      return rows;
    });
    for (const rows of groups) disciplineRows.push(...rows);
  }

  return [...rosterRows, ...disciplineRows];
}
