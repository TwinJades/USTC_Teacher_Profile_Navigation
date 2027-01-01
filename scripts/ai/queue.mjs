// Queue builder: purely deterministic scan of teacher snapshots and summaries.
// GitHub Actions runs only this command; models never run remotely.
import fs from 'node:fs';
import path from 'node:path';
import { staleReasons, workflowVersion, teacherFingerprint } from './version.mjs';
const PRIORITY={verify:0,new:1};

export function listJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
}

export function readJsonIfExists(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function teacherFilePath(root, id) {
  return path.join(root, 'data', 'teachers', `${id}.json`);
}

export function summaryFilePath(root, id) {
  return path.join(root, 'data', 'summaries', `${id}.json`);
}

export function isReviewSource(source) {
  return source?.kind === 'icourse' || source?.reviews === true || source?.review === true;
}

function hasStructuredContent(source) {
  if (source.courses?.length) return true;
  const facts = source.facts;
  if (!facts || typeof facts !== 'object') return false;
  for (const [key,value] of Object.entries(facts)) {
    if (['names','units','ids','emails','phones','offices'].includes(key)) continue;
    if (Array.isArray(value) && value.some((v) => String(v ?? '').trim())) return true;
    if (Number.isInteger(value)) return true;
    if (typeof value === 'string' && value.trim()) return true;
  }
  return false;
}

export function sourceUsable(source) {
  if (!source || source.status === 'error' || source.status === 'missing') return false;
  if (source.fulltext === true) return true;
  return hasStructuredContent(source);
}

export function usableSources(teacher) {
  return (teacher?.sources ?? []).filter(sourceUsable);
}

export function hasEnoughMaterials(teacher) {
  return !!teacher?.publications?.length || !!teacher?.evidence?.length || usableSources(teacher).length > 0;
}

export function buildQueue(root, options = {}) {
  const teachersDir = path.join(root, 'data', 'teachers');
  const files = listJsonFiles(teachersDir);
  const items = [];
  const insufficient = [];
  const counts = { total: 0, pending: 0, verify: 0, new: 0, insufficient: 0, fresh: 0 };
  const version = workflowVersion(root);
  for (const file of files) {
    let teacher;
    try {
      teacher = JSON.parse(fs.readFileSync(path.join(teachersDir, file), 'utf8'));
    } catch (err) {
      throw new Error(`Invalid teacher file ${file}: ${err.message}`);
    }
    if (!teacher?.id || `${teacher.id}.json` !== file) {
      throw new Error(`Teacher id does not match file name: ${file}`);
    }
    counts.total++;
    if (!hasEnoughMaterials(teacher)) {
      counts.insufficient++;
      insufficient.push({
        teacher_id: teacher.id,
        name: teacher.name ?? '',
        action: 'insufficient',
        reason: 'no_usable_sources',
        source_count: teacher.sources?.length ?? 0,
      });
      continue;
    }
    const summary = readJsonIfExists(summaryFilePath(root, teacher.id));
    const reasons = staleReasons(teacher, summary, { root, version });
    if (reasons.length === 0) {
      counts.fresh++;
      continue;
    }
    const action = summary ? 'verify' : 'new';
    const item = {
      teacher_id: teacher.id,
      name: teacher.name ?? '',
      action,
      priority: PRIORITY[action],
      reasons,
      summary_exists: Boolean(summary),
      snapshot_hash: teacherFingerprint(teacher),
      source_count: teacher.sources?.length ?? 0,
      usable_source_count: usableSources(teacher).length,
      summary_path: `data/summaries/${teacher.id}.json`,
    };
    items.push(item);
    counts.pending++;
    counts[action]++;
  }
  items.sort((a, b) => (a.priority - b.priority) || a.teacher_id.localeCompare(b.teacher_id));
  return {
    generated_at: new Date().toISOString(),
    workflow_version: version,
    counts,
    items,
    insufficient,
  };
}

export function writeQueue(root, queue, outPath) {
  const file = outPath
    ? path.resolve(root, outPath)
    : path.join(root, '.task-work', 'ai', 'queue.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, `${JSON.stringify(queue, null, 2)}\n`);
  fs.renameSync(tmp, file);
  return file;
}
