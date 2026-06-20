// Validate a brief against brief.schema.json, zero-dependency.
//
// There is no JSON-schema validator built into Node and we stay dependency-free,
// so this does NOT run a generic schema engine. It hand-encodes exactly the
// constraints in brief.schema.json (required keys, enum membership, count bounds,
// additionalProperties:false at all three levels, the date pattern) PLUS the F1
// zero-drop equation (needs_you.length + ledger.length === stream_count). It is
// honest about what "validates against the schema" means here: this file and the
// schema are kept in lockstep, and the schema-conformance test asserts both
// committed sample briefs against it on every run.

import { fileURLToPath } from 'node:url';

const SOURCE_ENUM = ['slack', 'email', 'task', 'calendar'];
const DISPOSITION_ENUM = ['handled', 'deferred', 'filed'];
const PREDICTED_ENUM = ['needs_you', 'handled', 'deferred', 'filed'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const TOP_KEYS = new Set(['date', 'stream_count', 'founder_id', 'generated_at', 'connectors', 'value', 'needs_you', 'ledger']);
const VALUE_KEYS = new Set(['items_ingested', 'items_triaged', 'minutes_returned', 'human_kept']);
const NEEDS_KEYS = new Set(['id', 'source', 'title', 'why_you', 'recommended_call', 'context', 'thread', 'links', 'entities', 'confidence', 'rule_applied', 'predicted']);
const LEDGER_KEYS = new Set(['id', 'source', 'title', 'disposition', 'reason', 'entities', 'rule_applied', 'predicted']);
const PREDICTED_KEYS = new Set(['disposition', 'confidence']);

function isString(v) { return typeof v === 'string'; }
function isInt(v) { return Number.isInteger(v); }
function isNum(v) { return typeof v === 'number' && Number.isFinite(v); }
function isArray(v) { return Array.isArray(v); }
function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }

function checkExtraKeys(obj, allowed, where, errors) {
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) errors.push(`${where}: unknown property "${k}" (additionalProperties:false)`);
  }
}

function checkStringArray(v, where, errors) {
  if (!isArray(v)) { errors.push(`${where}: must be an array`); return; }
  v.forEach((s, i) => { if (!isString(s)) errors.push(`${where}[${i}]: must be a string`); });
}

function checkConfidence(v, where, errors) {
  if (!isNum(v) || v < 0 || v > 1) errors.push(`${where}: confidence must be a number in [0,1]`);
}

function checkPredicted(p, where, errors) {
  if (!isObject(p)) { errors.push(`${where}: predicted must be an object`); return; }
  checkExtraKeys(p, PREDICTED_KEYS, where, errors);
  if (!isString(p.disposition) || !PREDICTED_ENUM.includes(p.disposition)) {
    errors.push(`${where}.disposition: must be one of ${PREDICTED_ENUM.join(', ')}`);
  }
  checkConfidence(p.confidence, `${where}.confidence`, errors);
}

function checkNeedsItem(item, idx, errors) {
  const where = `needs_you[${idx}]`;
  if (!isObject(item)) { errors.push(`${where}: must be an object`); return; }
  for (const req of ['id', 'source', 'title', 'why_you', 'recommended_call', 'context']) {
    if (item[req] === undefined) errors.push(`${where}: missing required field "${req}"`);
  }
  checkExtraKeys(item, NEEDS_KEYS, where, errors);
  if (item.source !== undefined && !SOURCE_ENUM.includes(item.source)) {
    errors.push(`${where}.source: "${item.source}" not in ${SOURCE_ENUM.join(', ')}`);
  }
  for (const s of ['id', 'title', 'why_you', 'recommended_call']) {
    if (item[s] !== undefined && !isString(item[s])) errors.push(`${where}.${s}: must be a string`);
  }
  if (item.context !== undefined) {
    if (!isArray(item.context) || item.context.length < 1) errors.push(`${where}.context: must be a non-empty array`);
    else checkStringArray(item.context, `${where}.context`, errors);
  }
  if (item.thread !== undefined && !isString(item.thread)) errors.push(`${where}.thread: must be a string`);
  if (item.links !== undefined) checkStringArray(item.links, `${where}.links`, errors);
  if (item.entities !== undefined) checkStringArray(item.entities, `${where}.entities`, errors);
  if (item.confidence !== undefined) checkConfidence(item.confidence, `${where}.confidence`, errors);
  if (item.rule_applied !== undefined && !isString(item.rule_applied)) errors.push(`${where}.rule_applied: must be a string`);
  if (item.predicted !== undefined) checkPredicted(item.predicted, `${where}.predicted`, errors);
}

function checkLedgerItem(item, idx, errors) {
  const where = `ledger[${idx}]`;
  if (!isObject(item)) { errors.push(`${where}: must be an object`); return; }
  for (const req of ['id', 'source', 'title', 'disposition', 'reason']) {
    if (item[req] === undefined) errors.push(`${where}: missing required field "${req}"`);
  }
  checkExtraKeys(item, LEDGER_KEYS, where, errors);
  if (item.source !== undefined && !SOURCE_ENUM.includes(item.source)) {
    errors.push(`${where}.source: "${item.source}" not in ${SOURCE_ENUM.join(', ')}`);
  }
  if (item.disposition !== undefined && !DISPOSITION_ENUM.includes(item.disposition)) {
    errors.push(`${where}.disposition: "${item.disposition}" not in ${DISPOSITION_ENUM.join(', ')}`);
  }
  for (const s of ['id', 'title', 'reason']) {
    if (item[s] !== undefined && !isString(item[s])) errors.push(`${where}.${s}: must be a string`);
  }
  if (item.entities !== undefined) checkStringArray(item.entities, `${where}.entities`, errors);
  if (item.rule_applied !== undefined && !isString(item.rule_applied)) errors.push(`${where}.rule_applied: must be a string`);
  if (item.predicted !== undefined) checkPredicted(item.predicted, `${where}.predicted`, errors);
}

function checkValue(value, errors) {
  if (!isObject(value)) { errors.push('value: must be an object'); return; }
  checkExtraKeys(value, VALUE_KEYS, 'value', errors);
  for (const k of ['items_ingested', 'items_triaged']) {
    if (value[k] !== undefined && (!isInt(value[k]) || value[k] < 0)) errors.push(`value.${k}: must be a non-negative integer`);
  }
  if (value.minutes_returned !== undefined && (!isNum(value.minutes_returned) || value.minutes_returned < 0)) {
    errors.push('value.minutes_returned: must be a non-negative number');
  }
  if (value.human_kept !== undefined) checkStringArray(value.human_kept, 'value.human_kept', errors);
}

/**
 * Validate a brief object against the schema's constraints plus the F1 zero-drop
 * equation.
 * @param {object} brief
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateBrief(brief) {
  const errors = [];
  if (!isObject(brief)) return { valid: false, errors: ['brief: must be an object'] };

  for (const req of ['date', 'stream_count', 'needs_you', 'ledger']) {
    if (brief[req] === undefined) errors.push(`brief: missing required field "${req}"`);
  }
  checkExtraKeys(brief, TOP_KEYS, 'brief', errors);

  if (brief.date !== undefined && (!isString(brief.date) || !DATE_RE.test(brief.date))) {
    errors.push('date: must match YYYY-MM-DD');
  }
  if (brief.stream_count !== undefined && (!isInt(brief.stream_count) || brief.stream_count < 0)) {
    errors.push('stream_count: must be a non-negative integer');
  }
  if (brief.founder_id !== undefined && !isString(brief.founder_id)) errors.push('founder_id: must be a string');
  if (brief.generated_at !== undefined && !isString(brief.generated_at)) errors.push('generated_at: must be a string');
  if (brief.connectors !== undefined) checkStringArray(brief.connectors, 'connectors', errors);
  if (brief.value !== undefined) checkValue(brief.value, errors);

  if (brief.needs_you !== undefined) {
    if (!isArray(brief.needs_you)) errors.push('needs_you: must be an array');
    else {
      if (brief.needs_you.length > 7) errors.push('needs_you: at most 7 items (maxItems:7)');
      brief.needs_you.forEach((item, i) => checkNeedsItem(item, i, errors));
    }
  }
  if (brief.ledger !== undefined) {
    if (!isArray(brief.ledger)) errors.push('ledger: must be an array');
    else brief.ledger.forEach((item, i) => checkLedgerItem(item, i, errors));
  }

  // F1 zero-drop: every ingested item is accounted for, the count is visible.
  if (isArray(brief.needs_you) && isArray(brief.ledger) && isInt(brief.stream_count)) {
    const accounted = brief.needs_you.length + brief.ledger.length;
    if (accounted !== brief.stream_count) {
      errors.push(`stream_count: ${brief.stream_count} but needs_you+ledger account for ${accounted} (F1 zero-drop violation)`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * F1 reconciliation: prove every ingested item id is accounted for in the brief
 * (nothing silently dropped) and the brief invents no unknown id.
 * @param {string[]} manifestIds the ids the ingestion layer saw
 * @param {object} brief
 * @returns {{ ok: boolean, dropped: string[], unknown: string[] }}
 */
export function reconcile(manifestIds, brief) {
  const manifest = new Set(manifestIds);
  const briefIds = new Set([
    ...(brief.needs_you || []).map((i) => i.id),
    ...(brief.ledger || []).map((i) => i.id),
  ]);
  const dropped = [...manifest].filter((id) => !briefIds.has(id));
  const unknown = [...briefIds].filter((id) => !manifest.has(id));
  return { ok: dropped.length === 0 && unknown.length === 0, dropped, unknown };
}

// CLI: node lib/validate.mjs <brief.json> exits non-zero on an invalid brief.
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) {
    console.error('usage: node lib/validate.mjs <brief.json>');
    process.exit(1);
  }
  const { readFileSync } = await import('node:fs');
  const brief = JSON.parse(readFileSync(path, 'utf8'));
  const { valid, errors } = validateBrief(brief);
  if (valid) {
    process.stdout.write('valid\n');
  } else {
    process.stderr.write('invalid:\n' + errors.map((e) => '  - ' + e).join('\n') + '\n');
    process.exit(1);
  }
}
