// Name-only source-link lookup for the teacher navigation site.
// Reads data/agent/index.json and data/agent/teachers/<id>.json. Never reads
// summaries, external summaries, source bodies or the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const INDEX = path.join(ROOT, 'data', 'agent', 'index.json');
const TEACHERS = path.join(ROOT, 'data', 'agent', 'teachers');

function norm(value) {
  return String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

function linksOf(id) {
  const file = path.join(TEACHERS, `${id}.json`);
  const person = readJson(file, null);
  if (!person || person.id !== id) return [];
  return (Array.isArray(person.links) ? person.links : [])
    .filter((link) => link && /^https?:\/\//i.test(String(link.url ?? '')))
    .map((link) => ({kind: link.kind ?? '', title: link.title ?? '', url: link.url}));
}

export function queryByName(name) {
  const q = norm(name);
  if (!q) return {query: '', matches: []};
  const index = readJson(INDEX, []);
  if (!Array.isArray(index)) return {query: String(name), matches: []};
  const exact = [];
  const loose = [];
  for (const entry of index) {
    if (!entry || typeof entry.id !== 'string') continue;
    const names = [entry.name, ...(Array.isArray(entry.names) ? entry.names : [])].map(norm).filter(Boolean);
    const target = names.includes(q) ? exact : names.some((n) => n.includes(q)) ? loose : null;
    if (!target) continue;
    target.push({
      id: entry.id,
      name: entry.name ?? '',
      names: Array.isArray(entry.names) ? entry.names : [],
      units: Array.isArray(entry.units) ? entry.units : [],
      links: linksOf(entry.id),
    });
  }
  const seen = new Set();
  const dedupe = (list) => list.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
  return {query: String(name), matches: dedupe(exact.length ? exact : loose)};
}

function printText(result) {
  if (!result.matches.length) {
    console.log(`未收录或未匹配到：${result.query}`);
    return;
  }
  for (const person of result.matches) {
    console.log(`${person.name}（${person.id}）${person.units.length ? `｜${person.units.join('、')}` : ''}`);
    if (!person.links.length) console.log('  （无来源链接）');
    for (const link of person.links) console.log(`  [${link.kind}] ${link.title} — ${link.url}`);
  }
  if (result.matches.length > 1) console.log('\n存在同名或多位候选，请让用户选择具体 id 后再继续；不要猜测身份。');
  console.log('\n如用户需要独立研究，请另行询问并取得明确同意。');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const name = args.filter((a) => a !== '--json').join(' ').trim();
  if (!name) {
    console.error('用法：node skills/teacher-query/query.mjs <姓名> [--json]');
    process.exitCode = 2;
  } else {
    const result = queryByName(name);
    if (asJson) console.log(JSON.stringify(result, null, 2));
    else printText(result);
  }
}
