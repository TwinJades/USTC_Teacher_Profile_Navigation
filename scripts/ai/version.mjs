// Workflow version, source fingerprinting and summary staleness.
// Public contract: export function stale(teacher, summary) from scripts/ai/version.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
export const SCHEMA_VERSION = 'ai-summary-v1';
export const PROMPT_FILES = ['common.md','lead.md','request.md','scope.md','scope-authorized.md','author.md','update.md','verifier.md','repair.md'];

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function projectRoot(root) {
  return path.resolve(root || process.env.AI_PROJECT_ROOT || process.cwd());
}

// Structured evidence is only allowed for roster/list records. It hashes the
// structured snapshot that is persisted with the teacher facts, never raw HTML.
export function structuredEvidence(source) {
  return sha256Hex(JSON.stringify({
    title: source.title,
    facts: source.facts,
    links: source.links,
    courses: source.courses,
  }));
}

function isFulltext(source) {
  return source?.fulltext === true;
}

function isReviewSource(source) {
  return source?.kind === 'icourse' || source?.reviews === true || source?.review === true;
}

function listFiles(dir, relBase = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const abs = path.join(dir, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(abs, rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out.sort();
}

// workflow_version covers the fixed prompts/schema plus every file under
// skills/. Skill module changes therefore invalidate old summaries.
export function workflowVersion(root) {
  const base = projectRoot(root);
  const hash = crypto.createHash('sha256');
  hash.update(`schema:${SCHEMA_VERSION}\n`);
  const promptsDir = path.join(MODULE_DIR, 'prompts');
  hash.update('prompts:\n');
  for (const name of PROMPT_FILES) {
    const p = path.join(promptsDir, name);
    const body = fs.existsSync(p) ? fs.readFileSync(p) : Buffer.from(`missing:${name}`);
    hash.update(`${name}:${sha256Hex(body)}\n`);
  }
  hash.update('skills:\n');
  const skillsDir = path.join(base, 'skills');
  for (const rel of listFiles(skillsDir)) {
    const body = fs.readFileSync(path.join(skillsDir, rel));
    hash.update(`${rel}:${sha256Hex(body)}\n`);
  }
  return `${SCHEMA_VERSION}-${hash.digest('hex').slice(0, 16)}`;
}

// Snapshot identity used by the ledger to detect that the underlying teacher
// data changed while a task was in progress. Timestamps that do not affect the
// evidence (fetched_at) are intentionally excluded.
export function teacherFingerprint(teacher) {
  const sources = Array.isArray(teacher?.sources)
    ? teacher.sources.filter(s=>s.kind!=='mentor').map((s) => ({
        id: s.id,
        url: s.url,
        kind: s.kind,
        title: s.title,
        content_hash: s.content_hash,
        status: s.status ?? 'ok',
        fulltext: isFulltext(s) || isReviewSource(s),
        ...(isFulltext(s) || isReviewSource(s) ? {} : { evidence_hash: structuredEvidence(s) }),
      }))
    : [];
  const candidates=teacher?.icourse_candidates?.length ? teacher.icourse_candidates.toSorted() : undefined;
  const evidence=teacher?.evidence?.length?teacher.evidence.map(e=>[e.type,e.text,e.sources.map(s=>s.url),...e.publication_id?[e.publication_id]:[]]):undefined;
  const publications=teacher?.publications?.length?teacher.publications.map(({sources,...paper})=>({...paper,sources:sources.map(s=>s.url)})):undefined;
  return sha256Hex(JSON.stringify({ id: teacher?.id ?? '', name: teacher?.name ?? '', sources, candidates, evidence, publications }));
}

// Human/model-readable explanation of why a summary is stale. Empty array
// means the summary still matches the teacher snapshot and workflow version.
export function staleReasons(teacher, summary, options = {}) {
  const reasons = [];
  if (!summary || typeof summary !== 'object') return ['no_summary'];
  if (summary.stale === true) reasons.push('stale_flag');
  if (!teacher || !Array.isArray(teacher.sources)) {
    reasons.push('teacher_sources_missing');
    return reasons;
  }
  const currentVersion = options.version ?? workflowVersion(options.root);
  if (summary.workflow_version !== currentVersion) reasons.push('workflow_version_changed');
  const required=summary.mode==='update' ? ['author-1','verifier'] : ['author-1','author-2','author-3','verifier'];
  const modelsValid = Array.isArray(summary.models) && summary.models.length === required.length
    && required.every((role) => summary.models.some((m) => m?.role === role))
    && new Set(summary.models.map((m) => m?.role)).size === required.length
    && summary.models.every((m) => typeof m?.model === 'string' && m.model.trim() && m.effort === 'high')
    && new Set(summary.models.map((m) => m?.model)).size === required.length;
  if (!modelsValid) reasons.push('invalid_models');
  if (!Array.isArray(summary.sources)) {
    reasons.push('sources_missing');
    return reasons;
  }
  if(summary.source_version){
    if(summary.source_version!==teacherFingerprint(teacher))reasons.push('sources_changed');
    return reasons;
  }
  if (summary.sources.filter(s=>s.coverage!=='link').length !== teacher.sources.length) reasons.push('sources_changed');
  const count = Math.min(summary.sources.length, teacher.sources.length);
  for (let i = 0; i < count; i++) {
    const ts = teacher.sources[i];
    const ss = summary.sources[i];
    if (!ss || ss.source_id !== ts.id) {
      reasons.push(`source_id_changed:${ts.id ?? i}`);
      continue;
    }
    if (ss.url !== ts.url) reasons.push(`source_url_changed:${ts.id}`);
    if (isReviewSource(ts) && !(ts.courses?.length && ts.match_method==='homepage')) {
      // Review content is used only when authorization produced full/partial
      // coverage; excluded/failed sources contribute no material.
      if (['full', 'partial'].includes(ss.coverage) && ss.content_hash !== ts.content_hash) {
        reasons.push(`source_content_changed:${ts.id}`);
      }
    } else if (isFulltext(ts)) {
      if (ss.content_hash !== ts.content_hash) reasons.push(`source_content_changed:${ts.id}`);
    } else {
      const evidence = structuredEvidence(ts);
      if (!ss.evidence_hash) reasons.push(`evidence_hash_missing:${ts.id}`);
      else if (ss.evidence_hash !== evidence) reasons.push(`source_evidence_changed:${ts.id}`);
    }
  }
  return [...new Set(reasons)];
}

export function stale(teacher, summary, options = {}) {
  return staleReasons(teacher, summary, options).length > 0;
}
