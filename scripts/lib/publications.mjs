import {hash} from './web.mjs';
import {pageKey} from '../../site/assets/catalog.mjs';

const tidy = value => String(value ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
const norm = value => tidy(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const longTitle = title => {
  const value = norm(title);
  if(!value)return false;
  const cjk = (value.match(/[\u3400-\u9fff]/g) ?? []).length;
  return cjk >= 6 || value.length >= 16;
};

const DOI_TOKEN = /10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/gi;
function trimDoi(raw) {
  let value = raw.replace(/[.,;:]+$/, '');
  while(value.endsWith(')') && (value.match(/\(/g)?.length ?? 0) < (value.match(/\)/g)?.length ?? 0)) {
    value = value.slice(0, -1).replace(/[.,;:]+$/, '');
  }
  return value;
}
function doiList(text) {
  return [...String(text ?? '').matchAll(DOI_TOKEN)].map(match => trimDoi(match[0]).toLowerCase()).filter(Boolean);
}
function canonicalDoi(value) {
  const raw = tidy(value).replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi\s*[:：]\s*/i, '');
  const match = raw.match(DOI_TOKEN)?.[0];
  return match ? trimDoi(match).toLowerCase() : '';
}
function stripDoi(text) {
  let value = tidy(text);
  value = value.replace(/\s*[（(]\s*(?:(?:doi)\s*[:：]?\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+\s*[)）]/gi, ' ');
  value = value.replace(/\s*(?:[·•|,;，；]\s*)?(?:(?:doi)\s*[:：]?\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+\s*[.。]?\s*$/i, ' ');
  return tidy(value).replace(/\s*[·•|,;，；]\s*$/, '').trim();
}

const LIST_MARKER = /^(?:\[\d{1,3}\]|\(\d{1,3}\)|\d{1,3}\s*[.、)])\s*/;
const PROSE_AUTHOR = /[。！？!?]|报道|新闻|记者|我校|我院|本人|同学|团队|项目|基金|课题|资助|学院|大学|荣获|获得|发表于/;
const INITIALS = /^(?:[A-Z]\.\s*)+$/;

function parseAuthors(raw) {
  let value = tidy(raw).replace(/^[,;，；\s]+|[,;，；\s]+$/g, '');
  value = value.replace(/\s+et\s+al\.?\s*$/i, '').replace(/\s*等\s*$/, '').trim();
  if(!value)return [];
  const groups = value.split(/\s*(?:&|;|；|、)\s*|\s+and\s+/i).map(tidy).filter(Boolean);
  const authors = [];
  for(const group of groups) {
    const tokens = group.split(/\s*[,，]\s*/).map(tidy).filter(Boolean);
    let current = '';
    for(const token of tokens) {
      const cleaned = token.replace(/[*†‡]+$/g, '').trim();
      if(!cleaned || /^(?:\.{2,}|…)$/.test(cleaned))continue;
      if(INITIALS.test(cleaned)) {
        current = current ? `${current}, ${cleaned}` : cleaned;
        continue;
      }
      if(current)authors.push(current);
      current = cleaned;
    }
    if(current)authors.push(current);
  }
  return authors;
}

function parsePaperList(text) {
  const match = tidy(text).match(/^(?:论文|paper)\s*\(\s*((?:19|20)\d{2})[a-z]?\s*\)\s*(.+)$/i);
  if(!match)return null;
  const segments = match[2].split(/\s*[·•]\s*/).map(tidy).filter(Boolean);
  const title = segments[0];
  const venue = segments.length > 1 ? segments.slice(1).join(' · ') : undefined;
  if(!title || norm(title).length < 2)return null;
  return {title, year: Number(match[1]), venue};
}

function parseStandard(text) {
  let rest = tidy(text);
  const marker = rest.match(LIST_MARKER);
  const numbered = !!marker;
  if(marker)rest = rest.slice(marker[0].length).trim();
  const match = rest.match(/^(.{2,160}?)\s*\(\s*((?:19|20)\d{2})[a-z]?\s*\)\s*(?:[.．。]\s*|[—–-]{1,2}\s*|[:：]\s*)(.+)$/);
  if(!match)return null;
  const authorsRaw = tidy(match[1]);
  const year = Number(match[2]);
  const tail = tidy(match[3]);
  if(!authorsRaw || !tail || !/\p{L}/u.test(authorsRaw) || PROSE_AUTHOR.test(authorsRaw))return null;

  let title;
  let venue;
  const dotSegments = tail.split(/\s*[·•]\s*/).map(tidy).filter(Boolean);
  if(dotSegments.length > 1) {
    title = dotSegments[0];
    venue = dotSegments.slice(1).join(' · ');
  } else {
    const split = tail.match(/^(.+?)[.。]\s+(.+)$/);
    if(split) {
      title = tidy(split[1]);
      venue = tidy(split[2]);
    } else {
      title = tidy(tail);
    }
  }
  title = tidy(title).replace(/[.。]+$/, '').trim();
  venue = venue ? tidy(venue).replace(/[.。;；]+$/, '').trim() : '';
  if(!title || norm(title).length < 2)return null;
  if(!numbered && !venue && norm(title).length < 6)return null;
  const authors = parseAuthors(authorsRaw);
  if(!authors.length)return null;
  return {title, year, venue: venue || undefined, authors};
}

function parsePublication(text) {
  const raw = tidy(text);
  if(!raw)return null;
  const dois = [...new Set(doiList(raw))];
  if(dois.length > 1)return null;
  const doi = dois[0] ?? null;
  const cleaned = doi ? stripDoi(raw) : raw;
  if(!cleaned)return null;
  const parsed = parsePaperList(cleaned) ?? parseStandard(cleaned);
  if(!parsed)return null;
  if(doi)parsed.doi = doi;
  return parsed;
}

function sourceKey(url) {
  try {
    return pageKey(url);
  } catch {
    return String(url ?? '').trim();
  }
}
function copySource(source) {
  if(!source || typeof source !== 'object')return null;
  return {...source};
}
function cloneSources(sources) {
  return (Array.isArray(sources) ? sources : []).map(copySource).filter(Boolean);
}
function mergeSources(existing, added) {
  const out = [];
  const index = new Map();
  for(const source of [...(existing ?? []), ...(added ?? [])]) {
    const copy = copySource(source);
    if(!copy || typeof copy.url !== 'string' || !copy.url.trim())continue;
    const key = sourceKey(copy.url);
    if(index.has(key)) {
      const target = out[index.get(key)];
      if(!target.title && copy.title)target.title = copy.title;
      if(!target.fetched_at && copy.fetched_at)target.fetched_at = copy.fetched_at;
      continue;
    }
    index.set(key, out.length);
    out.push(copy);
  }
  return out;
}

function normalizePrevious(value) {
  if(!value || typeof value !== 'object')return null;
  const title = tidy(value.title);
  if(!title)return null;
  const entry = {
    id: typeof value.id === 'string' && value.id.trim() ? value.id.trim() : null,
    title,
    sources: mergeSources([], value.sources),
  };
  const year = Number(value.year);
  if(Number.isInteger(year) && year > 0)entry.year = year;
  const venue = tidy(value.venue);
  if(venue)entry.venue = venue;
  const doi = canonicalDoi(value.doi);
  if(doi)entry.doi = doi;
  if(Array.isArray(value.authors)) {
    const authors = value.authors.map(tidy).filter(Boolean);
    if(authors.length)entry.authors = authors;
  }
  const role = tidy(value.role);
  if(role)entry.role = role;
  return entry;
}

function sameYear(left, right) {
  return left == null || right == null || left === right;
}
function findMatch(entries, incoming) {
  if(incoming.doi) {
    const byDoi = entries.find(entry => entry.doi && entry.doi === incoming.doi);
    if(byDoi)return byDoi;
  }
  if(incoming.title) {
    const title = norm(incoming.title);
    const compatible = entry => !incoming.doi || !entry.doi || entry.doi === incoming.doi;
    if(longTitle(incoming.title)) {
      const byTitle = entries.filter(entry => sameYear(entry.year, incoming.year) && longTitle(entry.title) && norm(entry.title) === title && compatible(entry));
      if(byTitle.length)return byTitle[0];
    }
    const venue = norm(incoming.venue ?? '');
    const byExact = entries.filter(entry => sameYear(entry.year, incoming.year) && norm(entry.title) === title && norm(entry.venue ?? '') === venue && compatible(entry));
    if(byExact.length)return byExact[0];
  }
  return null;
}

function mergeParsed(target, incoming) {
  if(!target.title)target.title = incoming.title;
  else if(incoming.title) {
    const current = norm(target.title);
    const next = norm(incoming.title);
    if(next.length > current.length && next.startsWith(current))target.title = incoming.title;
  }
  if(target.year == null && incoming.year != null)target.year = incoming.year;
  if(!target.venue)target.venue = incoming.venue;
  else if(incoming.venue) {
    const current = norm(target.venue);
    const next = norm(incoming.venue);
    if(next.length > current.length && next.startsWith(current))target.venue = incoming.venue;
  }
  if(!target.doi && incoming.doi)target.doi = incoming.doi;
  if(incoming.authors?.length && (!target.authors?.length || incoming.authors.length > target.authors.length)) {
    target.authors = [...incoming.authors];
  }
  if(!target.role && incoming.role)target.role = incoming.role;
  target.sources = mergeSources(target.sources, incoming.sources);
}

function publicationKey(entry) {
  if(entry.doi)return `doi:${entry.doi}`;
  const title = norm(entry.title);
  if(longTitle(entry.title))return `title:${entry.year ?? ''}:${title}`;
  return `title:${entry.year ?? ''}:${title}:${norm(entry.venue ?? '')}`;
}
function makeId(entry) {
  return `p${hash(publicationKey(entry)).slice(0, 16)}`;
}
function toPublication(entry) {
  const out = {
    id: entry.id || makeId(entry),
    title: tidy(entry.title),
    sources: mergeSources([], entry.sources),
  };
  if(entry.year != null)out.year = entry.year;
  if(entry.venue)out.venue = tidy(entry.venue);
  if(entry.doi)out.doi = canonicalDoi(entry.doi);
  if(entry.authors?.length)out.authors = entry.authors.map(tidy).filter(Boolean);
  if(entry.role)out.role = tidy(entry.role);
  return out;
}

const TALK = /\b(?:talk|seminar|lecture|colloquium)\b|学术报告|讲座|报告会|研讨会/i;
function associatedId(text, publications) {
  if(TALK.test(text))return null;
  const target = norm(text);
  if(!target)return null;
  const hits = [];
  for(const publication of publications) {
    if(!longTitle(publication.title))continue;
    const title = norm(publication.title);
    if(title.length >= 10 && target.includes(title))hits.push({id: publication.id, length: title.length});
  }
  if(!hits.length)return null;
  hits.sort((left, right) => right.length - left.length);
  if(hits.length > 1 && hits[1].length === hits[0].length && hits[1].id !== hits[0].id)return null;
  return hits[0].id;
}

export function splitArchive(evidence, previousPublications = []) {
  const entries = [];
  for(const publication of Array.isArray(previousPublications) ? previousPublications : []) {
    const normalized = normalizePrevious(publication);
    if(normalized)entries.push(normalized);
  }
  const kept = [];
  for(const item of Array.isArray(evidence) ? evidence : []) {
    if(!item || typeof item !== 'object')continue;
    const sources = cloneSources(item.sources);
    const text = typeof item.text === 'string' ? item.text : '';
    const parsed = text.trim() ? parsePublication(text) : null;
    if(parsed) {
      parsed.sources = sources;
      let target = findMatch(entries, parsed);
      if(!target) {
        target = {title: '', sources: []};
        entries.push(target);
      }
      mergeParsed(target, parsed);
    } else {
      kept.push({...item, sources});
    }
  }
  const publications = entries.map(toPublication);
  const ids = new Set(publications.map(publication => publication.id));
  const resultEvidence = kept.map(item => {
    const out = {...item};
    let id = typeof out.publication_id === 'string' && ids.has(out.publication_id) ? out.publication_id : null;
    if(!id)id = associatedId(typeof out.text === 'string' ? out.text : '', publications);
    if(id)out.publication_id = id;
    else delete out.publication_id;
    return out;
  });
  const byId=new Map(publications.map(p=>[p.id,p]));
  const facts=resultEvidence.filter(item=>{
    const paper=byId.get(item.publication_id);
    if(!paper)return true;
    const title=norm(paper.title);
    const line=norm(item.text);
    if(!(/^(?:New (?:paper|preprint)|Technical Review)\b/i.test(item.text)&&line.endsWith(title))&&
       !(line.startsWith(title+'publishedin')&&paper.venue&&line===title+'publishedin'+norm(paper.venue)))return true;
    paper.sources=mergeSources(paper.sources,item.sources);
    return false;
  });
  return {evidence:facts, publications};
}

export function publicationText(publication) {
  if(!publication || typeof publication !== 'object')return '';
  const clean = value => tidy(value)
    .replace(/https?:\/\/[^\s，。；;]+/gi, ' ')
    .replace(/\b(?:dx\.)?doi\.org\/[^\s，。；;]+/gi, ' ')
    .replace(/\s*[（(]\s*[)）]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const title = clean(publication.title);
  const venue = clean(publication.venue);
  const authors = (Array.isArray(publication.authors) ? publication.authors : []).map(clean).filter(Boolean);
  const role = clean(publication.role);
  const doi = typeof publication.doi === 'string'
    ? publication.doi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi\s*[:：]\s*/i, '')
    : '';
  const year = Number.isInteger(publication.year) && publication.year > 0 ? String(publication.year) : '';
  let text = '';
  if(authors.length)text = authors.join('; ');
  if(year)text = text ? `${text} (${year})` : `(${year})`;
  if(title)text = text ? `${text}. ${title}` : title;
  if(role)text += role ? `（${role}）` : '';
  if(venue)text = text ? `${text} · ${venue}` : venue;
  if(doi)text = text ? `${text} · DOI: ${doi}` : `DOI: ${doi}`;
  return tidy(text);
}
