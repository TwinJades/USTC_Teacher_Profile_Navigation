import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { absolute as webAbsolute, clean as webClean, makeSource as webMakeSource, page as webPage } from '../lib/web.mjs';

const SITE = 'https://icourse.club';
const DEFAULT_CANDIDATE_FILE = '.task-work/icourse/candidates.json';
const MAX_PAGINATION_PAGES = 100;
const FINALIZED = Symbol('icourse.finalized');

const tidy = value => String(value ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
const teacherUrl = id => `${SITE}/teacher/${id}/`;
const courseUrl = id => `${SITE}/course/${id}/`;
export const searchUrl = name => `${SITE}/search/?q=${encodeURIComponent(name)}`;

function cleanName(value) {
  return tidy(value).replace(/(?:\.\.\.|…)$/, '').trim();
}

function titleHasTeacher(title, name) {
  const target = tidy(name);
  if (!target) return false;
  const re = /[（(]([^（）()]*)[）)]/g;
  let match;
  while ((match = re.exec(title))) {
    const tokens = match[1].split(/[,，、;；]/).map(cleanName);
    if (tokens.includes(target)) return true;
  }
  return false;
}

function idFromUrl(url, kind) {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    if (parsed.hostname.replace(/^www\./i, '').toLowerCase() !== 'icourse.club') return '';
    const match = parsed.pathname.match(new RegExp(`^/${kind}/(\\d+)/?$`));
    return match ? match[1] : '';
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

function parseTerms(value) {
  const terms = [];
  for (const match of String(value ?? '').matchAll(/(?:19|20)\d{2}\s*[春夏秋冬]/g)) {
    const term = match[0].replace(/\s+/g, '');
    if (!terms.includes(term)) terms.push(term);
  }
  return terms;
}

function parseCode(value) {
  const match = String(value ?? '').match(/课程号\s*[：:]\s*([^\s\u00a0]+)/);
  return match ? match[1].trim() : '';
}

function parseReviewCount(value) {
  const text = String(value ?? '');
  const match = text.match(/[（(]?\s*(\d+)\s*人评价\s*[）)]?/);
  if (match) {
    const count = Number(match[1]);
    return Number.isFinite(count) ? count : null;
  }
  if (/暂无评价|暂无点评/.test(text)) return 0;
  return null;
}

function parseCourseCards($, baseUrl, absolute) {
  const cards = [];
  const seen = new Set();
  const items = $('.col-md-8 .ud-pd-md.dashed');
  items.each((_, element) => {
    const item = $(element);
    const link = item.find('a.px16').first().length ? item.find('a.px16').first() : item.find('a[href*="/course/"]').first();
    const href = absolute(link.attr('href') || '', baseUrl);
    const id = idFromUrl(href, 'course');
    const name = tidy(link.text());
    if (!id || !name || seen.has(id)) return;
    seen.add(id);

    const metaElement = item.find('span.small.grey').first().length ? item.find('span.small.grey').first() : item.find('.small.grey').first();
    const meta = tidy(metaElement.text());
    const terms = parseTerms(meta);
    const code = parseCode(meta);
    const termsTruncated = /(?:\.\.\.|…)/.test(meta);
    const itemText = tidy(item.text());
    const parsedReviewCount = parseReviewCount(itemText);
    const reviewCount = parsedReviewCount ?? undefined;
    const explicitReview = parsedReviewCount !== null || /人评价|暂无评价|暂无点评/.test(itemText);
    const noReview = parsedReviewCount === 0;
    cards.push({
      id,
      name,
      code,
      url: courseUrl(id),
      terms,
      termsTruncated,
      reviewCount: reviewCount ?? undefined,
      explicitReview,
      noReview,
    });
  });
  return cards;
}

function courseFromCard(card) {
  const course = { name: card.name, code: card.code, url: card.url, terms: card.terms };
  if (card.reviewCount !== undefined && card.reviewCount !== null) course.review_count = card.reviewCount;
  return course;
}

function parseCourses($, baseUrl, absolute) {
  return parseCourseCards($, baseUrl, absolute).map(courseFromCard);
}

function parseHomepages($, url, absolute) {
  const homepages = [];
  const infoBox = $('.col-md-4 .ud-pd-md.dashed').filter((_, element) => $(element).find('h3').length > 0).first();
  const add = href => {
    const resolved = absolute(href, url);
    if (!resolved) return;
    const clean = stripHash(resolved);
    if (!clean) return;
    try {
      if (new URL(clean).hostname.replace(/^www\./, '') === 'icourse.club') return;
    } catch {
      return;
    }
    if (!homepages.includes(clean)) homepages.push(clean);
  };

  infoBox.find('a[href]').each((_, element) => {
    const anchor = $(element);
    const paragraph = tidy(anchor.closest('p').text());
    if (paragraph && !/主页|homepage|website/i.test(paragraph) && !/^https?:\/\//i.test(paragraph)) return;
    add(anchor.attr('href'));
  });

  if (!homepages.length) {
    infoBox.find('p').each((_, element) => {
      const text = tidy($(element).text());
      for (const match of text.matchAll(/https?:\/\/[^\s<]+/gi)) {
        const candidate = match[0].replace(/[，。；、,)）]+$/u, '');
        add(candidate);
      }
    });
  }
  return homepages;
}

export function parseSearchPage($, name, absolute = webAbsolute) {
  const text = tidy($('body').text());
  const totalMatch = text.match(/共\s*(\d+)\s*门课/);
  const total = totalMatch ? Number(totalMatch[1]) : null;
  const courses = [];
  const seen = new Set();
  $('a[href]').each((_, element) => {
    const href = absolute($(element).attr('href') || '', `${SITE}/search/`);
    const id = idFromUrl(href, 'course');
    if (!id || seen.has(id)) return;
    const title = tidy($(element).text());
    if (!titleHasTeacher(title, name)) return;
    seen.add(id);
    courses.push({ id, title, url: courseUrl(id) });
  });
  return { total, courses };
}

function parseSearchMeta($, absolute, baseUrl) {
  const meta = new Map();
  $('a[href]').each((_, element) => {
    const anchor = $(element);
    const href = absolute(anchor.attr('href') || '', baseUrl);
    const id = idFromUrl(href, 'course');
    if (!id || meta.has(id)) return;
    const card = anchor.closest('.ud-pd-md.dashed');
    const container = card.length ? card : anchor.parent();
    const text = tidy(container.text());
    const parsedReviewCount = parseReviewCount(text);
    const reviewCount = parsedReviewCount ?? undefined;
    const explicitReview = parsedReviewCount !== null || /人评价|暂无评价|暂无点评/.test(text);
    const noReview = parsedReviewCount === 0;
    const termsElement = container.find('.small.grey, .small.text-muted').first();
    const termsText = termsElement.length ? tidy(termsElement.text()) : text;
    meta.set(id, {
      reviewCount: reviewCount ?? undefined,
      explicitReview,
      noReview,
      terms: parseTerms(termsText),
      termsTruncated: /(?:\.\.\.|…)/.test(termsText),
    });
  });
  return meta;
}

function courseTeacherEntries($, baseUrl, absolute) {
  const entries = [];
  const seenIds = new Set();
  const read = root => root.each((_, element) => {
    const href = absolute($(element).attr('href') || '', baseUrl);
    const teacherId = idFromUrl(href, 'teacher');
    if (!teacherId) return;
    const teacherName = tidy($(element).text());
    if (!teacherName || seenIds.has(teacherId)) return;
    seenIds.add(teacherId);
    entries.push({ id: teacherId, name: teacherName });
  });
  read($('.col-md-4 a[href]'));
  if (!entries.length) read($('a[href]'));
  return entries;
}

export function parseCourseTeachers($, name, absolute = webAbsolute) {
  const target = tidy(name);
  const ids = [];
  for (const teacher of courseTeacherEntries($, `${SITE}/`, absolute)) {
    if (teacher.name !== target) continue;
    if (!ids.includes(teacher.id)) ids.push(teacher.id);
  }
  return ids;
}

function parseCoursePageData($, url, absolute) {
  const id = idFromUrl(url, 'course');
  if (!id) throw new Error(`非评课社区课程页 ${url}`);
  const canonical = courseUrl(id);
  const teachers = courseTeacherEntries($, canonical, absolute);

  let terms = [];
  let code = '';
  const consider = text => {
    if (!text) return;
    const found = parseTerms(text);
    if (found.length > terms.length) terms = found;
    if (!code) code = parseCode(text);
  };
  const header = $('.col-md-8.inline-h3').first().length ? $('.col-md-8.inline-h3').first() : $('.col-md-8').first();
  if (header.length) {
    const grey = header.find('.small.grey').first();
    consider(tidy(grey.length ? grey.text() : header.text()));
    if (!terms.length || !code) {
      header.find('.small.grey').each((_, element) => consider(tidy($(element).text())));
    }
  }
  const description = String($('meta[name="description"]').attr('content') || '');
  const reviewCount = parseReviewCount(description) ?? undefined;
  return { id, url: canonical, teachers, terms, code, reviewCount };
}

function parseTeacherPageData($, url, absolute) {
  const id = idFromUrl(url, 'teacher');
  if (!id) throw new Error(`非评课社区教师页 ${url}`);
  const canonical = teacherUrl(id);
  const title = tidy($('title').first().text()) || `${tidy($('.col-md-4 h3 bdi').first().text())} - USTC评课社区`;
  const name = tidy($('.col-md-4 h3 bdi').first().text() || $('.col-md-4 h3').first().text());
  const sidebarText = tidy($('.col-md-4').text());
  const countMatch = sidebarText.match(/共\s*(\d+)\s*门课/);
  const description = String($('meta[name="description"]').attr('content') || '');
  const descCount = description.match(/共有\s*(\d+)\s*门课程/);
  const courseCount = countMatch ? Number(countMatch[1]) : descCount ? Number(descCount[1]) : null;
  const cards = parseCourseCards($, canonical, absolute);
  const courses = cards.map(courseFromCard);
  const homepages = parseHomepages($, canonical, absolute);
  return {
    parsed: { id, url: canonical, name, title, homepages, courses, courseCount },
    cards,
  };
}

export function parseTeacherPage($, url, absolute = webAbsolute) {
  const { parsed } = parseTeacherPageData($, url, absolute);
  return { ...parsed, courses: parsed.courses.map(course => ({ ...course })) };
}

function normalizeComparable(url) {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    let host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let path = parsed.pathname.replace(/\/+/g, '/').replace(/\/+$/, '');
    path = path.replace(/\/index\.html?$/i, '').replace(/\/+$/, '');
    const query = [...parsed.searchParams.entries()].sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv));
    return { host, path, query: new URLSearchParams(query).toString() };
  } catch {
    return null;
  }
}

function sameHomepage(a, b) {
  const left = normalizeComparable(a);
  const right = normalizeComparable(b);
  if (!left || !right || left.host !== right.host) return false;
  if (left.query !== right.query) return false;
  if (left.path === right.path) return true;
  if (!left.path || !right.path) return false;
  return left.path.startsWith(`${right.path}/`) || right.path.startsWith(`${left.path}/`);
}

function homepageKey(url) {
  const comparable = normalizeComparable(url);
  if (!comparable) return stripHash(url) || String(url || '');
  return `${comparable.host}|${comparable.path}|${comparable.query}`;
}

const LISTING_SEGMENTS = new Set([
  'faculty', 'faculties', 'people', 'members', 'staff', 'directory', 'directories',
  'teachers', 'teacher-list', 'faculty-list', 'people-list', 'staff-list', 'roster', 'personnel',
]);
const DIRECTORY_QUERY_KEYS = new Set([
  'cat', 'class', 'type', 'dept', 'department', 'unit', 'college', 'school', 'letter', 'group', 'role', 'title', 'lang',
]);
const PAGINATION_QUERY_KEYS = /^(?:page|p|pageindex|page_no|pn|pag|offset|start)$/i;
const LISTING_FILE_TOKEN = /(?:^|[-_.])(?:list|lists|directory|directories|roster|teacherlist|people|staff|faculty|members)(?:[-_.]|$)/i;

function isSharedDirectoryUrl(value) {
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) return true;
    const segments = parsed.pathname.split('/').filter(Boolean).map(segment => {
      try { return decodeURIComponent(segment).toLowerCase(); } catch { return segment.toLowerCase(); }
    });
    if (!segments.length) return true;
    const last = segments.at(-1);
    if (LISTING_SEGMENTS.has(last)) return true;
    if (LISTING_FILE_TOKEN.test(last)) return true;
    if (segments.length === 1 && /^index\.(?:html?|php|jsp|aspx?)$/i.test(last) && !parsed.search) return true;
    if (/(?:^|\/)(?:search|directory|list)(?:\/|$)/i.test(parsed.pathname)) return true;
    const entries = [...parsed.searchParams.entries()];
    if (entries.some(([key]) => PAGINATION_QUERY_KEYS.test(key))) return true;
    if (entries.length && entries.every(([key]) => DIRECTORY_QUERY_KEYS.has(key.toLowerCase()))) return true;
    return false;
  } catch {
    return true;
  }
}

function homepageMatches(icourseHomepages, inputUrls, isExclusive = () => true) {
  const matches = [];
  const shared = [];
  for (const icourse of icourseHomepages) {
    let matchedExclusive = false;
    for (const input of inputUrls) {
      if (!sameHomepage(icourse, input)) continue;
      if (isExclusive(icourse, input)) {
        if (!matchedExclusive) {
          matches.push({ icourse, input });
          matchedExclusive = true;
        }
      } else if (!shared.some(item => item.icourse === icourse && item.input === input)) {
        shared.push({ icourse, input });
      }
    }
  }
  return { matches, shared };
}

function addUrl(target, value, absolute) {
  if (typeof value !== 'string') return;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return;
  const resolved = absolute(trimmed, `${SITE}/`);
  if (!resolved) return;
  const clean = stripHash(resolved);
  if (!clean) return;
  try {
    if (new URL(clean).hostname.replace(/^www\./, '') === 'icourse.club') return;
  } catch {
    return;
  }
  if (!target.includes(clean)) target.push(clean);
}

function readTeacherInput(raw, absolute) {
  if (typeof raw === 'string') return { id: '', name: tidy(raw), urls: [], existingIcourseIds: [] };
  if (!raw || typeof raw !== 'object') return { id: '', name: '', urls: [], existingIcourseIds: [] };
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const names = Array.isArray(raw.names) ? raw.names : Array.isArray(raw.facts?.names) ? raw.facts.names : [];
  const name = tidy(raw.name ?? raw.display_name ?? names[0] ?? '');
  const urls = [];
  const existingIcourseIds = [];
  const addLink = link => {
    const value = typeof link === 'string' ? link : link?.url || link?.href;
    addUrl(urls, value, absolute);
  };
  for (const field of ['homepage', 'homepage_url', 'website', 'url']) addLink(raw[field]);
  for (const link of Array.isArray(raw.links) ? raw.links : []) addLink(link);
  const sources = Array.isArray(raw.sources) ? raw.sources : raw.source ? [raw.source] : [];
  for (const source of sources) {
    if (!source || typeof source !== 'object') continue;
    if (source.kind === 'icourse') {
      if (source.match_method === 'reviewed_courses' || source.withdrawn || source.status === 'withdrawn') continue;
      const match = typeof source.url === 'string'
        ? source.url.match(/^https?:\/\/(?:www\.)?icourse\.club\/teacher\/(\d+)\/?$/i)
        : null;
      if (match && !existingIcourseIds.includes(match[1])) existingIcourseIds.push(match[1]);
      continue;
    }
    if (typeof source.url === 'string') addUrl(urls, source.url, absolute);
    for (const link of source.links ?? []) if (['personal', 'homepage', 'faculty', 'college'].includes(link.kind)) addLink(link);
  }
  for (const anchor of Array.isArray(raw.anchors) ? raw.anchors : []) {
    const value = typeof anchor === 'string' ? anchor : anchor?.url;
    addUrl(urls, value, absolute);
  }
  return { id, name, urls, existingIcourseIds };
}

function candidateRecord(profile, id, parsed, status, evidence, reason = '') {
  const url = id ? teacherUrl(id) : evidence?.url || evidence?.course_url || '';
  return {
    name: profile.name,
    icourse_id: id,
    url,
    display_name: parsed?.name || '',
    homepages: parsed?.homepages || [],
    course_count: parsed?.courseCount ?? parsed?.courses?.length ?? null,
    search_course_count: evidence?.search_course_count ?? null,
    status,
    ...(reason ? { reason } : {}),
    evidence,
    checked_at: new Date().toISOString(),
  };
}

function candidateKey(entry) {
  const id = entry.icourse_id ?? '';
  if (id) return `${entry.name}\0${id}`;
  return `${entry.name}\0\0${entry.url ?? ''}\0${entry.reason ?? ''}`;
}

async function saveCandidates(file, entries) {
  if (!entries.length) return;
  let existing = [];
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    existing = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.candidates) ? parsed.candidates : [];
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const map = new Map();
  for (const entry of existing) {
    if (entry && typeof entry === 'object') map.set(candidateKey(entry), entry);
  }
  for (const entry of entries) {
    const key = candidateKey(entry);
    const previous = map.get(key);
    map.set(key, { ...previous, ...entry, first_seen_at: previous?.first_seen_at || entry.checked_at });
  }
  const payload = { updated_at: new Date().toISOString(), candidates: [...map.values()] };
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

export async function readTeacherPage(target, options = {}) {
  const opts = {
    page: webPage,
    makeSource: webMakeSource,
    clean: webClean,
    absolute: webAbsolute,
    ...options,
  };
  const value = typeof target === 'number' ? String(target) : String(target ?? '').trim();
  const id = /^\d+$/.test(value) ? value : idFromUrl(value, 'teacher');
  if (!id) throw new Error(`非评课社区教师页 ${target}`);
  const caches = { courses: new Map(), teachers: new Map() };
  const loaded = await loadTeacher(id, opts, caches);
  const finalized = await finalizeTeacher(loaded, opts, caches, new Map());
  const pagesComplete = (finalized.pageErrors ?? []).length === 0;
  const listComplete = finalized.courseCount === null || finalized.cards.length === finalized.courseCount;
  const courseMetadataComplete = (finalized.courseErrors ?? []).length === 0;
  return {
    id: finalized.id,
    url: finalized.url,
    name: finalized.name,
    title: finalized.title,
    homepages: [...finalized.homepages],
    courseCount: finalized.courseCount,
    courses: finalized.courses.map(course => ({ ...course, terms: [...course.terms] })),
    pageUrls: [...finalized.pageUrls],
    pageErrors: (finalized.pageErrors ?? []).map(item => ({ ...item })),
    courseErrors: (finalized.courseErrors ?? []).map(item => ({ ...item })),
    complete: pagesComplete && listComplete && courseMetadataComplete,
  };
}

function pageParam(url) {
  try {
    const value = new URL(url).searchParams.get('page');
    return value && /^\d+$/.test(value) ? Number(value) : 0;
  } catch {
    return 0;
  }
}

function paginationLinks($, baseUrl, absolute, accept) {
  const urls = [];
  const add = href => {
    const resolved = absolute(href || '', baseUrl);
    if (!resolved) return;
    if (accept && !accept(resolved)) return;
    if (!urls.includes(resolved)) urls.push(resolved);
  };
  $('.pagination a[href], nav a[href][rel="next"], a[rel="next"][href], a[aria-label="Next"][href]').each((_, element) => {
    add($(element).attr('href'));
  });
  urls.sort((a, b) => pageParam(a) - pageParam(b));
  return urls;
}

function isSearchPageFor(url, name) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.replace(/^www\./, '').toLowerCase() !== 'icourse.club') return false;
    if (!/^\/search\/?$/.test(parsed.pathname)) return false;
    const query = parsed.searchParams.get('q');
    return query !== null && tidy(query) === tidy(name);
  } catch {
    return false;
  }
}

async function getCourseData(url, options, caches) {
  const id = idFromUrl(url, 'course');
  const key = id ? courseUrl(id) : url;
  if (caches.courses.has(key)) return caches.courses.get(key);
  let result;
  try {
    const $ = await options.page(key);
    result = { ok: true, data: parseCoursePageData($, key, options.absolute) };
  } catch (error) {
    result = { ok: false, error: String(error?.message || error).slice(0, 300) };
  }
  caches.courses.set(key, result);
  return result;
}

async function loadSearchPages(name, options, caches) {
  if (caches.search.has(name)) return caches.search.get(name);
  const startedUrl = searchUrl(name);
  const visited = new Set();
  const queue = [startedUrl];
  const courses = new Map();
  const courseMeta = new Map();
  const pageErrors = [];
  let total = null;
  let pagesFetched = 0;
  let failed = false;

  while (queue.length) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    if (visited.size >= MAX_PAGINATION_PAGES) {
      pageErrors.push({ url, reason: 'pagination_page_limit' });
      break;
    }
    visited.add(url);
    let $;
    try {
      $ = await options.page(url);
    } catch (error) {
      const reason = String(error?.message || error).slice(0, 300);
      pageErrors.push({ url, reason });
      if (pagesFetched === 0) {
        failed = true;
        break;
      }
      continue;
    }
    pagesFetched++;
    const parsed = parseSearchPage($, name, options.absolute);
    const meta = parseSearchMeta($, options.absolute, url);
    if (options.indexOnly && parsed.total !== null) {
      // A co-teacher can be hidden after the ellipsis. Verify the teacher ID on the course page.
      for (const el of $('a[href*="/course/"]').toArray()) {
        const title = tidy($(el).text());
        const id = idFromUrl(options.absolute($(el).attr('href'), url), 'course');
        if (id && /(?:…|\.\.\.)[）)]$/.test(title)) parsed.courses.push({id, title, url:courseUrl(id)});
      }
    }
    if (total === null && parsed.total !== null) total = parsed.total;
    for (const course of parsed.courses) {
      if (!courses.has(course.id)) courses.set(course.id, { ...course });
      if (!courseMeta.has(course.id) && meta.has(course.id)) courseMeta.set(course.id, meta.get(course.id));
    }
    if (options.indexOnly && /没有找到完全匹配的结果/.test($('body').text())) break;
    for (const link of paginationLinks($, url, options.absolute, candidate => isSearchPageFor(candidate, name))) {
      if (!visited.has(link) && !queue.includes(link)) queue.push(link);
    }
  }

  const result = {
    name,
    total,
    courses: [...courses.values()],
    courseMeta,
    pageErrors,
    pages: pagesFetched,
    pageUrls: [...visited],
    failed,
  };
  caches.search.set(name, result);
  return result;
}

async function loadTeacher(id, options, caches) {
  if (caches.teachers.has(id)) {
    const cached = caches.teachers.get(id);
    if (cached.failed) {
      const error = new Error(cached.message);
      error.pageErrors = cached.pageErrors;
      throw error;
    }
    return cached;
  }
  const startUrl = teacherUrl(id);
  const visited = new Set();
  const queue = [startUrl];
  const pageErrors = [];
  const pageUrls = [];
  const pageTexts = [];
  const cards = new Map();
  const homepages = [];
  let base = null;

  while (queue.length) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    if (visited.size >= MAX_PAGINATION_PAGES) {
      pageErrors.push({ url, reason: 'pagination_page_limit' });
      break;
    }
    visited.add(url);
    let $;
    try {
      $ = await options.page(url);
    } catch (error) {
      const reason = String(error?.message || error).slice(0, 300);
      pageErrors.push({ url, reason });
      if (!base) {
        caches.teachers.set(id, { failed: true, message: reason, pageErrors: [...pageErrors] });
        const failure = new Error(reason);
        failure.pageErrors = [...pageErrors];
        throw failure;
      }
      continue;
    }
    const data = parseTeacherPageData($, url, options.absolute);
    if (!base) base = data.parsed;
    for (const card of data.cards) {
      if (!cards.has(card.url)) cards.set(card.url, card);
    }
    for (const homepage of data.parsed.homepages) {
      if (!homepages.includes(homepage)) homepages.push(homepage);
    }
    const links = paginationLinks($, url, options.absolute, candidate => idFromUrl(candidate, 'teacher') === id);
    pageUrls.push(url);
    pageTexts.push(options.clean($));
    for (const link of links) {
      if (!visited.has(link) && !queue.includes(link)) queue.push(link);
    }
  }

  const loaded = {
    id,
    url: teacherUrl(id),
    name: base.name,
    title: base.title,
    homepages,
    courseCount: base.courseCount,
    cards: [...cards.values()],
    pageUrls,
    pageErrors,
    pageTexts,
    text: pageTexts.join('\n'),
    [FINALIZED]: false,
    courses: null,
    source: null,
    courseErrors: [],
  };
  caches.teachers.set(id, loaded);
  return loaded;
}

async function finalizeTeacher(loaded, options, caches, searchMeta) {
  if (loaded[FINALIZED]) return loaded;
  const courses = [];
  const courseErrors = [];
  const seen = new Set();

  for (const card of loaded.cards) {
    if (seen.has(card.url)) continue;
    seen.add(card.url);
    const courseId = idFromUrl(card.url, 'course');
    let terms = [...card.terms];
    let code = card.code;
    let reviewCount = card.reviewCount;
    let courseData = null;

    if (card.termsTruncated && !options.indexOnly) {
      const result = await getCourseData(card.url, options, caches);
      if (result.ok) {
        courseData = result.data;
      } else {
        courseErrors.push({ url: card.url, course_id: courseId, reason: result.error });
      }
    } else if (caches.courses.has(card.url)) {
      const cached = caches.courses.get(card.url);
      if (cached?.ok) courseData = cached.data;
    }

    if (courseData) {
      if (courseData.terms?.length && (card.termsTruncated || courseData.terms.length > terms.length)) {
        terms = [...courseData.terms];
      }
      if (!code && courseData.code) code = courseData.code;
      if ((reviewCount === undefined || reviewCount === null) && !card.noReview && courseData.reviewCount !== undefined && courseData.reviewCount !== null) {
        reviewCount = courseData.reviewCount;
      }
    }

    if ((reviewCount === undefined || reviewCount === null) && !card.noReview && !card.explicitReview && searchMeta?.has?.(courseId)) {
      const search = searchMeta.get(courseId);
      if (search?.reviewCount !== undefined && search.reviewCount !== null) reviewCount = search.reviewCount;
    }

    const course = { name: card.name, code, url: card.url, terms };
    if (reviewCount !== undefined && reviewCount !== null) course.review_count = reviewCount;
    courses.push(course);
  }

  loaded.courses = courses;
  loaded.courseErrors = courseErrors;
  const source = options.makeSource({ url: loaded.url, kind: 'icourse', title: loaded.title }, loaded.text, loaded.url);
  source.facts = { names: loaded.name ? [loaded.name] : [] };
  source.links = loaded.homepages.map(homepage => ({ kind: 'homepage', title: '教师主页', url: homepage }));
  source.courses = courses;
  source.match_method = 'homepage';
  loaded.source = source;
  loaded[FINALIZED] = true;
  return loaded;
}

function failureReason(failure) {
  const prefix = {
    search: 'search_failed',
    search_page: 'search_page_failed',
    course: 'course_failed',
    teacher_page: 'teacher_page_failed',
    collect: 'collect_failed',
  }[failure.stage] || `${failure.stage || 'stage'}_failed`;
  return `${prefix}: ${failure.reason}`;
}

async function collectOne(profile, options, caches) {
  const rows = [];
  const candidates = [];
  const observedIds = [];
  const loadErrors = [];
  const failures = [];
  const addId = id => {
    if (!observedIds.includes(id)) observedIds.push(id);
  };
  const addFailure = (stage, url, reason) => {
    const cleanReason = String(reason ?? '').slice(0, 300);
    if (!failures.some(item => item.stage === stage && item.url === url && item.reason === cleanReason)) {
      failures.push({ stage, url, reason: cleanReason });
    }
  };
  const failureViews = () => failures.map(item => ({
    stage: item.stage,
    url: item.url,
    course_id: idFromUrl(item.url, 'course'),
    reason: item.reason,
  }));

  let searchTotal = null;
  let searchMeta = null;
  let searchPageErrors = [];
  let unmatchedReason = '';

  const probeCourse = async course => {
    const result = await getCourseData(course.url, options, caches);
    if (!result.ok) {
      addFailure('course', course.url, result.error);
      return [];
    }
    const ids = result.data.teachers.filter(teacher => teacher.name === profile.name).map(teacher => teacher.id);
    for (const id of ids) addId(id);
    return ids;
  };

  if (profile.existingIcourseIds.length) {
    for (const id of profile.existingIcourseIds) addId(id);
  } else {
    let search;
    try {
      search = await loadSearchPages(profile.name, options, caches);
    } catch (error) {
      search = {
        failed: true,
        total: null,
        courses: [],
        courseMeta: new Map(),
        pageErrors: [{ url: searchUrl(profile.name), reason: String(error?.message || error).slice(0, 300) }],
      };
    }
    searchTotal = search.total ?? null;
    searchMeta = search.courseMeta ?? new Map();
    searchPageErrors = search.pageErrors ?? [];
    if (search.failed) {
      for (const pageError of searchPageErrors) addFailure('search', pageError.url, pageError.reason);
    } else {
      for (const pageError of searchPageErrors) addFailure('search_page', pageError.url, pageError.reason);
      if (!search.courses.length) {
        unmatchedReason = search.total === 0 || search.total === null ? 'no_search_results' : 'no_search_course_matches_name';
      } else {
        const covered = new Set();
        for (const course of search.courses) {
          if (covered.has(course.url)) continue;
          try {
            const ids = await probeCourse(course);
            if (options.indexOnly) {
              for (const id of ids) {
                const teacher = await loadTeacher(id, options, caches);
                if (teacher.name === profile.name) for (const card of teacher.cards) covered.add(card.url);
              }
            }
          } catch (error) {
            addFailure('course', course.url, String(error?.message || error).slice(0, 300));
          }
        }
        if (!observedIds.length) {
          const courseFailures = failures.filter(item => item.stage === 'course').length;
          unmatchedReason = courseFailures >= search.courses.length ? 'course_probes_failed' : 'no_matching_teacher_page';
        }
      }
    }
  }

  const loadedById = new Map();
  for (const id of [...observedIds]) {
    try {
      const loaded = await loadTeacher(id, options, caches);
      loadedById.set(id, loaded);
      for (const pageError of loaded.pageErrors ?? []) addFailure('teacher_page', pageError.url, pageError.reason);
    } catch (error) {
      loadErrors.push({
        id,
        reason: String(error?.message || error).slice(0, 300),
        pageErrors: error?.pageErrors ?? [],
      });
    }
  }

  const homepageOwners = new Map();
  for (const [teacherId, loaded] of loadedById) {
    for (const homepage of loaded.homepages) {
      const key = homepageKey(homepage);
      if (!homepageOwners.has(key)) homepageOwners.set(key, new Set());
      homepageOwners.get(key).add(teacherId);
    }
  }
  const sharedHomepages = new Set(
    [...homepageOwners.entries()].filter(([, owners]) => owners.size > 1).map(([key]) => key),
  );
  const isExclusive = (icourseHomepage, inputUrl) => (
    !isSharedDirectoryUrl(icourseHomepage) &&
    !isSharedDirectoryUrl(inputUrl) &&
    !sharedHomepages.has(homepageKey(icourseHomepage)) &&
    !sharedHomepages.has(homepageKey(inputUrl))
  );

  for (const id of observedIds) {
    const loaded = loadedById.get(id);
    if (!loaded) continue;
    const exactName = loaded.name === profile.name;
    const { matches, shared: sharedMatches } = homepageMatches(loaded.homepages, profile.urls, isExclusive);
    const existingAnchor = profile.existingIcourseIds.includes(id);
    const parsedCourseCount = loaded.cards.length;
    const pagesComplete = (loaded.pageErrors?.length ?? 0) === 0;
    const listComplete = loaded.courseCount === null || parsedCourseCount === loaded.courseCount;
    const complete = pagesComplete && listComplete;
    const confirmed = complete && exactName && (matches.length > 0 || existingAnchor);
    let status = confirmed ? 'confirmed' : !complete ? 'error' : observedIds.length > 1 ? 'ambiguous' : 'unconfirmed';
    let reason = '';
    if (!complete) reason = pagesComplete ? 'incomplete_course_list' : 'teacher_page_pagination_failed';
    else if (!exactName) reason = 'display_name_mismatch';
    else if (!confirmed && observedIds.length > 1) reason = 'multiple_teacher_pages_for_name';
    else if (!confirmed && sharedMatches.length) reason = 'shared_homepage_not_exclusive';
    else if (!confirmed) reason = 'insufficient_identity_evidence';
    const uniqueName = Boolean(
      exactName &&
      observedIds.length === 1 &&
      searchTotal !== null &&
      loaded.courseCount !== null &&
      loaded.courseCount > 0 &&
      searchTotal === loaded.courseCount &&
      parsedCourseCount === loaded.courseCount,
    );
    const evidence = {
      exact_name: exactName,
      homepage_matches: matches,
      homepage_urls: loaded.homepages,
      shared_homepage_matches: sharedMatches,
      search_course_count: searchTotal,
      teacher_course_count: loaded.courseCount,
      parsed_course_count: parsedCourseCount,
      observed_teacher_ids: [...observedIds],
      unique_name_and_course_count: uniqueName,
      existing_icourse_anchor: existingAnchor,
      teacher_pages_complete: pagesComplete,
      course_list_complete: listComplete,
    };
    if (searchPageErrors.length) evidence.search_page_errors = searchPageErrors;
    if (loaded.pageErrors?.length) evidence.page_errors = loaded.pageErrors;

    if (confirmed) {
      const finalized = await finalizeTeacher(loaded, options, caches, searchMeta);
      for (const courseError of finalized.courseErrors ?? []) {
        addFailure('course', courseError.url, courseError.reason);
      }
      if (finalized.courseErrors?.length) {
        status = 'error';
        reason = 'course_metadata_incomplete';
      } else {
        const anchors = [teacherUrl(id)];
        if (profile.id) anchors.push(profile.id);
        rows.push({ name: finalized.name, source: finalized.source, anchors });
      }
    }
    if (failures.some(item => item.stage === 'course')) {
      evidence.course_errors = failureViews().filter(item => item.stage === 'course');
    }
    candidates.push(candidateRecord(profile, id, loaded, status, evidence, reason));
  }

  for (const failure of loadErrors) {
    const evidence = { observed_teacher_ids: [...observedIds], stage: 'teacher_page', url: teacherUrl(failure.id) };
    if (failure.pageErrors?.length) evidence.page_errors = failure.pageErrors;
    candidates.push(candidateRecord(profile, failure.id, null, 'error', evidence, failureReason({ stage: 'teacher_page', reason: failure.reason })));
  }

  if (unmatchedReason) {
    const evidence = {
      stage: 'search',
      url: searchUrl(profile.name),
      search_course_count: searchTotal,
      observed_teacher_ids: [...observedIds],
      ...(failures.length ? { errors: failureViews() } : {}),
    };
    candidates.push(candidateRecord(profile, '', null, 'unmatched', evidence, unmatchedReason));
  }

  for (const failure of failures) {
    const evidence = {
      stage: failure.stage,
      url: failure.url,
      observed_teacher_ids: [...observedIds],
    };
    if (failure.stage === 'search_page') evidence.search_course_count = searchTotal;
    candidates.push(candidateRecord(profile, '', null, 'error', evidence, failureReason(failure)));
  }

  return { rows, candidates };
}

export async function collect(teachers, options = {}) {
  const opts = {
    page: webPage,
    makeSource: webMakeSource,
    clean: webClean,
    absolute: webAbsolute,
    candidateFile: DEFAULT_CANDIDATE_FILE,
    ...options,
  };
  const list = Array.isArray(teachers) ? teachers : [];
  const caches = { search: new Map(), courses: new Map(), teachers: new Map() };
  const rows = [];
  const candidates = [];

  for (const raw of list) {
    const profile = readTeacherInput(raw, opts.absolute);
    if (!profile.name) continue;
    try {
      const result = await collectOne(profile, opts, caches);
      if (options.onDiscovery) {
        const urls = result.candidates
          .filter(c => c.evidence?.exact_name && c.status !== 'confirmed')
          .map(c => c.url);
        if (!result.candidates.some(c => c.status === 'error')) options.onDiscovery(raw, urls);
      }
      rows.push(...result.rows);
      candidates.push(...result.candidates);
    } catch (error) {
      candidates.push(candidateRecord(profile, '', null, 'error', {
        stage: 'collect',
        url: searchUrl(profile.name),
      }, failureReason({ stage: 'collect', reason: String(error?.message || error) })));
    }
  }

  await saveCandidates(opts.candidateFile, candidates);
  return rows;
}
