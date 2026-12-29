// Only transport, execution provenance and the reviewer's explicit decision.

export const VALID_COVERAGES = ['full', 'structured', 'partial', 'failed', 'excluded','link'];
export const SUMMARY_ROLES = ['author-1', 'author-2', 'author-3', 'verifier'];
const isNonEmptyString = value => typeof value==='string' && value.trim().length>0;
export const REQUIRED_EFFORT = 'high';
export function validateSummarySchema(summary) {
  const errors = [];
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) return ['summary: must be a JSON object'];
  if (!Array.isArray(summary.sources) || summary.sources.length === 0) {
    errors.push('sources: must be a non-empty array');
  } else {
    summary.sources.forEach((s, i) => {
      const label = `sources[${i}]`;
      if (!s || typeof s !== 'object') {
        errors.push(`${label}: must be an object`);
        return;
      }
      for (const key of ['source_id', 'url', 'title', 'fetched_at', 'coverage']) {
        if (!isNonEmptyString(s[key])) errors.push(`${label}.${key}: required`);
      }
      if (!VALID_COVERAGES.includes(s.coverage)) errors.push(`${label}.coverage: invalid value "${s.coverage}"`);
      if (s.coverage === 'structured' && !isNonEmptyString(s.evidence_hash)) {
        errors.push(`${label}.evidence_hash: required for structured snapshot`);
      }
    });
  }
  const rolesRequired = summary.mode==='update' ? ['author-1','verifier'] : SUMMARY_ROLES;
  if(summary.mode==='update' && !Number.isFinite(Date.parse(summary.base_verified_at))) errors.push('更新需要上次审核时间');
  if (!Array.isArray(summary.models) || summary.models.length !== rolesRequired.length) {
    errors.push(`models: must contain exactly ${rolesRequired.length} entries`);
  } else {
    const roles = summary.models.map((m) => m?.role);
    for (const role of rolesRequired) {
      if (!roles.includes(role)) errors.push(`models: missing role "${role}"`);
    }
    if (new Set(roles).size !== roles.length) errors.push('models: duplicate roles');
    const modelNames = summary.models.map((m) => m?.model);
    for (const m of summary.models) {
      if (!m || typeof m !== 'object') {
        errors.push('models: entry must be an object');
        continue;
      }
      if (!isNonEmptyString(m.role)) errors.push('models: role is required');
      if (!isNonEmptyString(m.model)) errors.push('models: model is required');
      if (m.effort !== REQUIRED_EFFORT) {
        errors.push(`models: role "${m.role}" effort must be "high"`);
      }
    }
    if (modelNames.some((m) => !isNonEmptyString(m))) {
      // already reported
    } else if (new Set(modelNames).size !== modelNames.length) {
      errors.push('models: different roles must use different models');
    }
  }
  for (const key of ['generated_at', 'verified_at']) {
    if (!isNonEmptyString(summary[key]) || Number.isNaN(Date.parse(summary[key]))) {
      errors.push(`${key}: valid ISO timestamp required`);
    }
  }
  if (!isNonEmptyString(summary.workflow_version)) errors.push('workflow_version: required');
  if (summary.stale !== undefined && typeof summary.stale !== 'boolean') errors.push('stale: must be boolean');
  return errors;
}

