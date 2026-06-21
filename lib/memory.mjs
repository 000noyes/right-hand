// Per-founder memory, the external prefrontal cortex. Pure and tested.
//
// Markdown-first: hot memory lives in readable, git-tracked files under
// founders/<id>/ (profile, people, entities, rules, decisions). This module is
// the deterministic MATH over that corpus: parse the typed rules, apply decay,
// resolve precedence, surface conflicts, and predict a likely call from decision
// history. The judgment stays in the model; the math is testable, mirroring the
// render seam.
//
// "now" is ALWAYS injected (never read from the wall clock inside resolveRules)
// so decay is deterministic in tests.

import { existsSync, readFileSync, statSync } from 'node:fs';

const HALF_LIFE_DAYS = 30;
const DORMANT_BELOW = 0.2;
const DEFAULT_CONFIDENCE = 0.6;
const REINFORCE_STEP = 0.15;
const DAY_MS = 86400000;

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'at', 'is', 'are',
  'be', 'with', 'you', 'your', 'my', 'we', 'our', 'it', 'this', 'that', 'do', 'as',
]);

function clamp01(n) { return Math.max(0, Math.min(1, n)); }

function toMs(value) {
  if (value instanceof Date) return value.getTime();
  return new Date(value).getTime();
}

function warn(msg) { process.stderr.write(`memory: ${msg}\n`); }

// ---- rule parsing ----

function parseScope(value) {
  const scope = {};
  for (const part of value.split(';')) {
    const [k, v] = part.split('=').map((s) => (s || '').trim());
    if (k && v) scope[k] = v;
  }
  return scope;
}

/**
 * Parse a founder's rules.md into typed rules. Tolerant: a block with no id is
 * skipped with a warning (never a crash); a confidence outside [0,1] is clamped
 * and warned.
 * @param {string} md
 * @returns {object[]}
 */
export function parseRules(md) {
  if (!md) return [];
  const segments = md.split(/^###\s*rule:/m).slice(1);
  const rules = [];
  for (const seg of segments) {
    const nl = seg.indexOf('\n');
    const id = (nl === -1 ? seg : seg.slice(0, nl)).trim();
    const bodyLines = nl === -1 ? [] : seg.slice(nl + 1).split('\n');
    const fields = {};
    for (const line of bodyLines) {
      const m = line.match(/^-\s*([a-zA-Z_]+):\s*(.*)$/);
      if (m) fields[m[1].toLowerCase()] = m[2].trim();
    }
    if (!id) {
      warn('skipping a rule block with no id');
      continue;
    }
    let confidence = fields.confidence !== undefined ? parseFloat(fields.confidence) : DEFAULT_CONFIDENCE;
    if (!Number.isFinite(confidence)) confidence = DEFAULT_CONFIDENCE;
    if (confidence < 0 || confidence > 1) {
      warn(`rule ${id}: confidence ${confidence} clamped into [0,1]`);
      confidence = clamp01(confidence);
    }
    const reinforced = (fields.reinforced ? fields.reinforced.split(',') : [])
      .map((s) => s.trim())
      .filter(Boolean);
    if (reinforced.length === 0 && fields.learned) reinforced.push(fields.learned.trim());
    rules.push({
      id,
      type: fields.type || 'disposition',
      scope: parseScope(fields.scope || ''),
      effect: fields.effect || '',
      confidence,
      precedence: fields.precedence !== undefined ? parseInt(fields.precedence, 10) || 0 : 0,
      learned: fields.learned || '',
      reinforced,
      taught_by: fields.taught_by || '',
      audit: fields.audit || '',
    });
  }
  return rules;
}

function lastReinforcedMs(rule) {
  const dates = rule.reinforced.length ? rule.reinforced : (rule.learned ? [rule.learned] : []);
  if (!dates.length) return null;
  return Math.max(...dates.map(toMs));
}

function scopeKey(scope) {
  if (!scope || (!scope.source && !scope.entity)) return null;
  return `${scope.source || ''}|${scope.entity || ''}`;
}

/**
 * Resolve a rule corpus for a run: compute effective confidence (decay), split
 * active vs dormant, sort by the precedence tuple (precedence, effective
 * confidence, last reinforced) highest first, and surface scope conflicts.
 * @param {object[]} rules
 * @param {{ now: (Date|string|number) }} opts
 * @returns {{ active: object[], dormant: object[], conflicts: {a,b,winner}[] }}
 */
export function resolveRules(rules, { now }) {
  const nowMs = toMs(now);
  const scored = rules.map((r) => {
    const lastMs = lastReinforcedMs(r);
    const days = lastMs === null ? 0 : Math.max(0, (nowMs - lastMs) / DAY_MS);
    const effective_confidence = r.confidence * Math.pow(0.5, days / HALF_LIFE_DAYS);
    return { ...r, effective_confidence, last_reinforced: lastMs === null ? '' : (r.reinforced.length ? r.reinforced[r.reinforced.length - 1] : r.learned) };
  });
  const byTuple = (a, b) =>
    b.precedence - a.precedence ||
    b.effective_confidence - a.effective_confidence ||
    String(b.last_reinforced).localeCompare(String(a.last_reinforced));

  const active = scored.filter((r) => r.effective_confidence >= DORMANT_BELOW).sort(byTuple);
  const dormant = scored.filter((r) => r.effective_confidence < DORMANT_BELOW);

  const conflicts = [];
  const groups = new Map();
  for (const r of active) {
    const key = scopeKey(r.scope);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort(byTuple);
    const winner = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      conflicts.push({ a: winner.id, b: sorted[i].id, winner: winner.id });
    }
  }
  return { active, dormant, conflicts };
}

/**
 * Reinforce a rule: confidence += 0.15 capped at 1.0, and record the date.
 * @param {object} rule
 * @param {string} date YYYY-MM-DD
 * @returns {object} a new rule (does not mutate the input)
 */
export function reinforce(rule, date) {
  const reinforced = rule.reinforced.includes(date) ? rule.reinforced : [...rule.reinforced, date];
  return { ...rule, confidence: clamp01(rule.confidence + REINFORCE_STEP), reinforced };
}

// ---- decisions + F2 prediction ----

/**
 * Parse decisions.jsonl, skipping a corrupt line (warn, never crash).
 * @param {string} raw
 * @returns {object[]}
 */
export function parseDecisions(raw) {
  if (!raw) return [];
  const out = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object' && obj.disposition) out.push(obj);
      else warn('skipping a decisions line with no disposition');
    } catch {
      warn('skipping a corrupt decisions line');
    }
  }
  return out;
}

function tokenize(text) {
  return [...new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
  )];
}

/**
 * A stable, source-scoped signature for an item (for matching decision history).
 * @param {object} item
 * @returns {string}
 */
export function buildSignature(item) {
  const tokens = tokenize(item.title || item.subject || '').sort();
  return `${item.source}:${tokens.join(' ')}`;
}

function overlapCoeff(setA, tokensB) {
  const setB = new Set(tokensB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const t of setA) if (setB.has(t)) inter++;
  return inter / Math.min(setA.size, setB.size);
}

/**
 * F2: predict the likely disposition for an item from similar past decisions.
 * Advisory only; the model still judges and the founder still decides.
 * @param {object} item
 * @param {object[]} decisions
 * @returns {{ disposition: string, confidence: number }|null}
 */
export function predictDisposition(item, decisions) {
  const itemTokens = new Set(tokenize(item.title || item.subject || ''));
  const matches = decisions.filter(
    (d) => d.source === item.source && overlapCoeff(itemTokens, tokenize(d.title || d.subject || '')) >= 0.4
  );
  if (matches.length === 0) return null;
  const tally = {};
  for (const m of matches) tally[m.disposition] = (tally[m.disposition] || 0) + 1;
  let best = null;
  for (const [disposition, count] of Object.entries(tally)) {
    if (!best || count > best.count) best = { disposition, count };
  }
  return { disposition: best.disposition, confidence: best.count / matches.length };
}

// ---- founder loading + deletion plan ----

function readIf(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

/**
 * Load a founder's memory. A missing directory is a NEW founder (empty active
 * rules), not an error. The skill reads ONLY this founder's directory: a rule in
 * founder A provably never affects founder B.
 * @param {string} id
 * @param {{ foundersDir: string, now: (Date|string|number) }} opts
 * @returns {object}
 */
export function loadFounder(id, { foundersDir, now }) {
  const dir = `${foundersDir}/${id}`;
  const exists = existsSync(dir) && statSync(dir).isDirectory();
  if (!exists) {
    return { id, exists: false, profile: null, people: null, entities: null, rules: { active: [], dormant: [], conflicts: [] }, decisions: [] };
  }
  const rulesMd = readIf(`${dir}/rules.md`);
  const decisionsRaw = readIf(`${dir}/decisions.jsonl`);
  return {
    id,
    exists: true,
    profile: readIf(`${dir}/profile.md`),
    people: readIf(`${dir}/people.md`),
    entities: readIf(`${dir}/entities.md`),
    rules: rulesMd ? resolveRules(parseRules(rulesMd), { now }) : { active: [], dormant: [], conflicts: [] },
    decisions: decisionsRaw ? parseDecisions(decisionsRaw) : [],
  };
}

/**
 * Plan a --forget: what would be deleted, and whether it is allowed. Pure with
 * respect to the filesystem (reads existence, deletes nothing). The CLI does the
 * actual removal only after confirmation. Refuses the committed demo founder
 * without force; idempotent on a missing id.
 * @param {string} id
 * @param {{ foundersDir: string, force?: boolean }} opts
 * @returns {{ id, path, exists, willDelete, allowed, reason }}
 */
export function planForget(id, { foundersDir, force = false }) {
  const path = `${foundersDir}/${id}`;
  const exists = existsSync(path);
  if (!exists) {
    return { id, path, exists: false, willDelete: false, allowed: true, reason: 'nothing to forget' };
  }
  if (id === 'marginalia' && !force) {
    return { id, path, exists: true, willDelete: false, allowed: false, reason: 'refusing to delete the committed demo founder marginalia without --force' };
  }
  return { id, path, exists: true, willDelete: true, allowed: true, reason: `will remove ${path}` };
}
