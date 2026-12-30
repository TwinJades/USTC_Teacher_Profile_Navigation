import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { absolute as webAbsolute, clean as webClean, makeSource as webMakeSource, page as webPage } from '../lib/web.mjs';

const SITE = 'https://icourse.club';
const MAX_COURSE_PROBES = 3;
const DEFAULT_CANDIDATE_FILE = '.task-work/icourse/candidates.json';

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
  const re = new RegExp(`^https://icourse\\.club/${kind}/(\\d+)/?$`);
  const match = String(url || '').match(re);
  return match ? match[1] : '';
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

function parseCourses($, baseUrl, absolute) {
  const courses = [];
  $('.col-md-8 .ud-pd-md.dashed').each((_, element) => {
    const item = $(element);
    const link = item.find('a.px16').first();
    const href = absolute(link.attr('href') || '', baseUrl);
    const id = idFromUrl(href, 'course');
    const name = tidy(link.text());
    if (!id || !name) return;

    const meta = tidy(item.find('span.small.grey').first().text());
    const terms = [];
    for (const match of meta.matchAll(/(?:19|20)\d{2}\s*[春秋]/g)) {
      const term = match[0].replace(/\s+/g, '');
      if (!terms.includes(term)) terms.push(term);
    }
    const codeMatch = meta.match(/课程号\s*[：:]\s*([^\s\u00a0]+)/);
    const code = codeMatch ? codeMatch[1].trim() : '';
    courses.push({ name, code, url: courseUrl(id), terms });
  });
  return courses;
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
      if (new URL(clean).hostname === 'icourse.club') return;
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

export function parseCourseTeachers($, name, absolute = webAbsolute) {
  const ids = [];
  const target = tidy(name);
  $('a[href]').each((_, element) => {
    const href = absolute($(element).attr('href') || '', `${SITE}/`);
    const id = idFromUrl(href, 'teacher');
    if (!id) return;
    if (tidy($(element).text()) !== target) return;
    if (!ids.includes(id)) ids.push(id);
  });
  return ids;
}

export function parseTeacherPage($, url, absolute = webAbsolute) {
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
  const courses = parseCourses($, canonical, absolute);
  const homepages = parseHomepages($, canonical, absolute);
  return { id, url: canonical, name, title, homepages, courses, courseCount };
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

function addUrl(target, value, absolute) {
  if (typeof value !== 'string') return;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return;
  const resolved = absolute(trimmed, `${SITE}/`);
  if (!resolved) return;
  const clean = stripHash(resolved);
  if (!clean) return;
  try {
    if (new URL(clean).hostname === 'icourse.club') return;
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
    if(source.kind==='icourse'){
      const match=source.url?.match(/^https?:\/\/icourse\.club\/teacher\/(\d+)\/?$/);
      if(match)existingIcourseIds.push(match[1]);
      continue;
    }
    if (typeof source.url === 'string') {
      const match = source.url.match(/^https?:\/\/(?:www\.)?icourse\.club\/teacher\/(\d+)\/?$/i);
      if (match && !existingIcourseIds.includes(match[1])) existingIcourseIds.push(match[1]);
      addUrl(urls, source.url, absolute);
    }
    for (const link of source.links??[])if(['personal','homepage','faculty','college'].includes(link.kind))addLink(link);
  }
  for (const anchor of Array.isArray(raw.anchors) ? raw.anchors : []) {
    const value = typeof anchor === 'string' ? anchor : anchor?.url;
    const match = String(value || '').match(/^https?:\/\/(?:www\.)?icourse\.club\/teacher\/(\d+)\/?$/i);
    if (match && !existingIcourseIds.includes(match[1])) existingIcourseIds.push(match[1]);
    addUrl(urls, value, absolute);
  }
  return { id, name, urls, existingIcourseIds };
}

function homepageMatches(icourseHomepages, inputUrls) {
  const matches = [];
  for (const icourse of icourseHomepages) {
    const input = inputUrls.find(url => sameHomepage(icourse, url));
    if (input) matches.push({ icourse, input });
  }
  return matches;
}

function candidateRecord(profile, id, parsed, status, evidence, reason = '') {
  return {
    name: profile.name,
    icourse_id: id,
    url: teacherUrl(id),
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
    if (entry && typeof entry === 'object') map.set(`${entry.name}\0${entry.icourse_id ?? ''}`, entry);
  }
  for (const entry of entries) {
    const key = `${entry.name}\0${entry.icourse_id ?? ''}`;
    const previous = map.get(key);
    map.set(key, { ...previous, ...entry, first_seen_at: previous?.first_seen_at || entry.checked_at });
  }
  const payload = { updated_at: new Date().toISOString(), candidates: [...map.values()] };
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

async function collectOne(profile, options, caches) {
  const rows = [];
  const candidates = [];
  const observedIds = [];
  const parsedById = new Map();
  const loadErrors = [];
  const addId = id => {
    if (!observedIds.includes(id)) observedIds.push(id);
  };

  const loadTeacher = async id => {
    if (parsedById.has(id)) return parsedById.get(id);
    const url = teacherUrl(id);
    const $ = await options.page(url);
    const parsed = parseTeacherPage($, url, options.absolute);
    const text = options.clean($);
    const source = options.makeSource({ url, kind: 'icourse', title: parsed.title }, text, url);
    source.facts = { names: parsed.name ? [parsed.name] : [] };
    source.links = parsed.homepages.map(homepage => ({ kind: 'homepage', title: '教师主页', url: homepage }));
    source.courses = parsed.courses;
    source.match_method = 'homepage';
    const loaded = { ...parsed, source };
    parsedById.set(id, loaded);
    return loaded;
  };
  const loadTeacherSafe = async id => {
    try {
      return await loadTeacher(id);
    } catch (error) {
      loadErrors.push({ id, reason: String(error?.message || error).slice(0, 300) });
      return null;
    }
  };

  const getSearch = async () => {
    if (caches.search.has(profile.name)) return caches.search.get(profile.name);
    const url = searchUrl(profile.name);
    const $ = await options.page(url);
    const parsed = parseSearchPage($, profile.name, options.absolute);
    caches.search.set(profile.name, parsed);
    return parsed;
  };

  const probeCourse = async course => {
    const key = `${course.url}\0${profile.name}`;
    let ids = caches.courseIds.get(key);
    if (!ids) {
      const $ = await options.page(course.url);
      ids = parseCourseTeachers($, profile.name, options.absolute);
      caches.courseIds.set(key, ids);
    }
    for (const id of ids) addId(id);
    return ids;
  };

  let searchTotal = null;
  let searchCourses = [];

  if (profile.existingIcourseIds.length) {
    for (const id of profile.existingIcourseIds) addId(id);
  } else {
    const search = await getSearch();
    searchTotal = search.total;
    searchCourses = search.courses;
    if (!searchCourses.length) return { rows, candidates };

    const maxProbes = Math.max(1, Math.min(options.maxCourseProbes, searchCourses.length));
    for (let index = 0; index < maxProbes && !observedIds.length; index++) {
      await probeCourse(searchCourses[index]);
    }
  }

  for (const id of [...observedIds]) await loadTeacherSafe(id);

  const firstLoaded = observedIds.map(id => parsedById.get(id)).find(Boolean);
  const firstId = observedIds.find(id => parsedById.get(id));
  const looksUnique = Boolean(
    firstLoaded &&
    firstId &&
    observedIds.length === 1 &&
    searchTotal !== null &&
    firstLoaded.courseCount !== null &&
    firstLoaded.courseCount > 0 &&
    searchTotal === firstLoaded.courseCount &&
    firstLoaded.courses.length === firstLoaded.courseCount
  );

  if (!profile.existingIcourseIds.length && searchCourses.length && !looksUnique) {
    const maxProbes = Math.max(1, Math.min(options.maxCourseProbes, searchCourses.length));
    for (let index = 1; index < maxProbes; index++) {
      const before = observedIds.length;
      await probeCourse(searchCourses[index]);
      if (observedIds.length > before) {
        for (const id of observedIds.slice(before)) await loadTeacherSafe(id);
      }
    }
  }

  for (const id of observedIds) {
    const parsed = parsedById.get(id);
    if (!parsed) continue;
    const exactName = parsed.name === profile.name;
    const matches = homepageMatches(parsed.homepages, profile.urls);
    const uniqueName = Boolean(
      exactName &&
      observedIds.length === 1 &&
      searchTotal !== null &&
      parsed.courseCount !== null &&
      parsed.courseCount > 0 &&
      searchTotal === parsed.courseCount &&
      parsed.courses.length === parsed.courseCount
    );
    const existingAnchor = profile.existingIcourseIds.includes(id);
    const confirmed = exactName && matches.length > 0;
    const status = confirmed ? 'confirmed' : observedIds.length > 1 ? 'ambiguous' : 'unconfirmed';
    const evidence = {
      exact_name: exactName,
      homepage_matches: matches,
      homepage_urls: parsed.homepages,
      search_course_count: searchTotal,
      teacher_course_count: parsed.courseCount,
      parsed_course_count: parsed.courses.length,
      observed_teacher_ids: [...observedIds],
      unique_name_and_course_count: uniqueName,
      existing_icourse_anchor: existingAnchor,
    };
    let reason = '';
    if (!exactName) reason = 'display_name_mismatch';
    else if (!confirmed && status === 'ambiguous') reason = 'multiple_teacher_pages_for_name';
    else if (!confirmed) reason = 'insufficient_identity_evidence';
    candidates.push(candidateRecord(profile, id, parsed, status, evidence, reason));
    if (confirmed) {
      const anchors = [teacherUrl(id)];
      if (profile.id) anchors.push(profile.id);
      rows.push({ name: parsed.name, source: parsed.source, anchors });
    }
  }

  for (const failure of loadErrors) {
    candidates.push(candidateRecord(profile, failure.id, null, 'error', { observed_teacher_ids: [...observedIds] }, failure.reason));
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
    maxCourseProbes: MAX_COURSE_PROBES,
    ...options,
  };
  const list = Array.isArray(teachers) ? teachers : [];
  const caches = { search: new Map(), courseIds: new Map() };
  const rows = [];
  const candidates = [];

  for (const raw of list) {
    const profile = readTeacherInput(raw, opts.absolute);
    if (!profile.name) continue;
    try {
      const result = await collectOne(profile, opts, caches);
      if (options.onDiscovery) {
        const urls = result.candidates.filter(c => c.evidence.exact_name && c.status !== 'confirmed').map(c => c.url);
        if (!result.candidates.some(c => c.status === 'error')) options.onDiscovery(raw, urls);
      }
      rows.push(...result.rows);
      candidates.push(...result.candidates);
    } catch (error) {
      candidates.push(candidateRecord(profile, '', null, 'error', {}, String(error?.message || error).slice(0, 300)));
    }
  }

  await saveCandidates(opts.candidateFile, candidates);
  return rows;
}
