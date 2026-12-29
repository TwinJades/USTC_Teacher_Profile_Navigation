// Model assignments are independent of which client executes them.
export class ModelConfigError extends Error {}
function normalizeSlot(value) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const idx = trimmed.lastIndexOf(':');
    if (idx > 0) {
      const model = trimmed.slice(0, idx).trim();
      const effort = trimmed.slice(idx + 1).trim().toLowerCase();
      if (model) return { model, effort: effort || '' };
    }
    return { model: trimmed, effort: '' };
  }
  if (!value || typeof value !== 'object') return null;
  const model = typeof value.model === 'string' ? value.model.trim() : '';
  if (!model) return null;
  const effort = typeof value.effort === 'string' ? value.effort.trim().toLowerCase() : '';
  return { model, effort };
}

function parseList(value, fallbackEffort) {
  const list = Array.isArray(value) ? value : (typeof value === 'string' ? value.split(',') : value == null ? [] : [value]);
  return list
    .map((item) => normalizeSlot(item))
    .filter(Boolean)
    .map((item) => ({
      model: item.model,
      effort: item.effort === 'default' && fallbackEffort ? fallbackEffort : item.effort,
    }));
}

export function parseModelConfig(raw, overrides = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const fallbackEffort = typeof data.default_effort === 'string' ? data.default_effort.trim() : '';
  let authors = parseList(overrides.authors ?? data.authors ?? data.author, fallbackEffort);
  let verifier = parseList(overrides.verifier ?? data.verifier ?? data.verifiers, fallbackEffort);
  if (authors.length !== 3) {
    throw new ModelConfigError(`authors must contain exactly 3 distinct models, got ${authors.length}`);
  }
  const authorModels = authors.map((a) => a.model);
  if (new Set(authorModels).size !== 3) {
    throw new ModelConfigError('authors must be 3 different models (duplicate author model)');
  }
  if (verifier.length === 0) {
    throw new ModelConfigError('verifier model is required');
  }
  for (const a of authors) {
    if (a.effort !== 'high') {
      throw new ModelConfigError(`author model "${a.model}" effort must be "high", got "${a.effort || 'missing'}"`);
    }
  }
  for (const v of verifier) {
    if (v.effort !== 'high') {
      throw new ModelConfigError(`verifier model "${v.model}" effort must be "high", got "${v.effort || 'missing'}"`);
    }
    if (authorModels.includes(v.model)) {
      throw new ModelConfigError(`verifier model "${v.model}" must differ from every author model`);
    }
  }
  const seen = new Set();
  verifier = verifier.filter((v) => {
    const key = `${v.model}\u0000${v.effort}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const repair_author_slot = Number.isInteger(data.repair_author_slot) && data.repair_author_slot >= 1 && data.repair_author_slot <= 3
    ? data.repair_author_slot
    : 1;
  return { authors, verifier, repair_author_slot };
}

export function selectVerifier(config, previousVerifierModel = null) {
  const authors = new Set(config.authors.map((a) => a.model));
  const candidates = config.verifier.filter((v) => !authors.has(v.model));
  if (candidates.length === 0) {
    throw new ModelConfigError('no verifier model distinct from the authors');
  }
  const fresh = candidates.find((v) => v.model !== previousVerifierModel);
  return fresh ?? candidates[0];
}
