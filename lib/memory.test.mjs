import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  parseRules,
  resolveRules,
  reinforce,
  loadFounder,
  parseDecisions,
  buildSignature,
  predictDisposition,
  planForget,
} from './memory.mjs';

const foundersDir = fileURLToPath(new URL('../founders', import.meta.url));
const fixtureFounders = fileURLToPath(new URL('../test/fixtures/founders', import.meta.url));
const NOW = new Date('2026-06-19'); // UTC midnight, so the half-life arithmetic is exact

// ---- parseRules ----

test('parseRules parses the migrated marginalia rule into a typed rule', () => {
  const md = readFileSync(new URL('../founders/marginalia/rules.md', import.meta.url), 'utf8');
  const rules = parseRules(md);
  assert.equal(rules.length, 1);
  const r = rules[0];
  assert.equal(r.id, 'sponsorship-small-spend-is-devon');
  assert.equal(r.type, 'disposition');
  assert.equal(r.scope.entity, 'sponsorship');
  assert.equal(r.confidence, 0.6);
  assert.equal(r.precedence, 0);
  assert.deepEqual(r.reinforced, ['2026-06-19']);
});

test('parseRules skips a block with no id (warns, never crashes) and clamps confidence', () => {
  const md = readFileSync(`${fixtureFounders}/messy/rules.md`, 'utf8');
  const rules = parseRules(md);
  // the no-id block is skipped; only out-of-range-confidence survives
  assert.equal(rules.length, 1);
  assert.equal(rules[0].id, 'out-of-range-confidence');
  assert.equal(rules[0].confidence, 1.0); // 1.7 clamped to 1.0
});

// ---- resolveRules: decay, dormancy, precedence, conflict ----

test('a rule reinforced today is active at full confidence', () => {
  const rules = parseRules('### rule: r1\n- type: disposition\n- scope: entity=x\n- confidence: 0.6\n- learned: 2026-06-19\n- reinforced: 2026-06-19\n');
  const { active, dormant } = resolveRules(rules, { now: NOW });
  assert.equal(active.length, 1);
  assert.equal(dormant.length, 0);
  assert.ok(Math.abs(active[0].effective_confidence - 0.6) < 1e-9);
});

test('confidence decays on a 30-day half-life', () => {
  const rules = parseRules('### rule: r1\n- type: disposition\n- scope: entity=x\n- confidence: 0.8\n- learned: 2026-04-20\n- reinforced: 2026-04-20\n');
  // 2026-04-20 to 2026-06-19 is 60 days -> 0.8 * 0.5^2 = 0.2 -> active (>= 0.2)
  const { active, dormant } = resolveRules(rules, { now: NOW });
  assert.equal(active.length, 1);
  assert.ok(Math.abs(active[0].effective_confidence - 0.2) < 1e-3);
});

test('a long-unreinforced rule goes dormant (not deleted)', () => {
  const rules = parseRules('### rule: r1\n- type: disposition\n- scope: entity=x\n- confidence: 0.6\n- learned: 2026-03-21\n- reinforced: 2026-03-21\n');
  // ~90 days -> 0.6 * 0.5^3 = 0.075 < 0.2 -> dormant
  const { active, dormant } = resolveRules(rules, { now: NOW });
  assert.equal(active.length, 0);
  assert.equal(dormant.length, 1);
  assert.equal(dormant[0].id, 'r1');
});

test('reinforce bumps confidence by 0.15 capped at 1.0 and records the date', () => {
  const [r] = parseRules('### rule: r1\n- type: disposition\n- scope: entity=x\n- confidence: 0.6\n- learned: 2026-06-19\n- reinforced: 2026-06-19\n');
  const bumped = reinforce(r, '2026-06-25');
  assert.ok(Math.abs(bumped.confidence - 0.75) < 1e-9);
  assert.ok(bumped.reinforced.includes('2026-06-25'));
  const maxed = reinforce({ ...bumped, confidence: 0.95 }, '2026-07-01');
  assert.equal(maxed.confidence, 1.0);
});

test('two active rules over the same scope are flagged as a conflict, higher precedence wins', () => {
  const md = readFileSync(`${fixtureFounders}/conflictco/rules.md`, 'utf8');
  const { active, conflicts } = resolveRules(parseRules(md), { now: NOW });
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].winner, 'widget-high-precedence');
  // active sorted by precedence tuple, the winner first
  assert.equal(active[0].id, 'widget-high-precedence');
});

// ---- loadFounder + isolation ----

test('loadFounder reads marginalia and resolves the sponsorship rule active', () => {
  const f = loadFounder('marginalia', { foundersDir, now: NOW });
  assert.equal(f.exists, true);
  assert.ok(f.rules.active.some((r) => r.id === 'sponsorship-small-spend-is-devon'));
});

test('founder isolation: a rule in alpha never appears in beta', () => {
  const a = loadFounder('alpha', { foundersDir: fixtureFounders, now: NOW });
  const b = loadFounder('beta', { foundersDir: fixtureFounders, now: NOW });
  assert.ok(a.rules.active.some((r) => r.id === 'alpha-only'));
  assert.ok(!a.rules.active.some((r) => r.id === 'beta-only'));
  assert.ok(b.rules.active.some((r) => r.id === 'beta-only'));
  assert.ok(!b.rules.active.some((r) => r.id === 'alpha-only'));
});

test('a missing founder dir is a NEW founder, not an error', () => {
  const f = loadFounder('nobody', { foundersDir: fixtureFounders, now: NOW });
  assert.equal(f.exists, false);
  assert.deepEqual(f.rules.active, []);
});

// ---- decisions + F2 predict ----

test('parseDecisions skips a corrupt line, keeps the valid ones', () => {
  const raw = readFileSync(`${fileURLToPath(new URL('../test/fixtures', import.meta.url))}/founder-decisions.jsonl`, 'utf8');
  const decisions = parseDecisions(raw);
  assert.equal(decisions.length, 4);
  assert.ok(decisions.every((d) => d.disposition));
});

test('predictDisposition predicts from similar past decisions', () => {
  const raw = readFileSync(`${fileURLToPath(new URL('../test/fixtures', import.meta.url))}/founder-decisions.jsonl`, 'utf8');
  const decisions = parseDecisions(raw);
  const item = { source: 'slack', title: 'Sponsor The Quiet Quill newsletter?' };
  const p = predictDisposition(item, decisions);
  assert.ok(p);
  assert.equal(p.disposition, 'handled');
  assert.ok(p.confidence > 0.5);
});

test('predictDisposition returns null when there is no similar history', () => {
  const raw = readFileSync(`${fileURLToPath(new URL('../test/fixtures', import.meta.url))}/founder-decisions.jsonl`, 'utf8');
  const decisions = parseDecisions(raw);
  const item = { source: 'task', title: 'Water the office plants' };
  assert.equal(predictDisposition(item, decisions), null);
});

test('buildSignature drops stopwords and is source-scoped', () => {
  const sig = buildSignature({ source: 'slack', title: 'Sponsor the Cabin Desk newsletter?' });
  assert.match(sig, /^slack:/);
  assert.ok(sig.includes('sponsor'));
  assert.ok(!sig.includes('the'));
});

// ---- planForget ----

test('planForget refuses to delete the committed demo founder without force', () => {
  const p = planForget('marginalia', { foundersDir, force: false });
  assert.equal(p.exists, true);
  assert.equal(p.willDelete, false);
  assert.equal(p.allowed, false);
});

test('planForget allows deleting the demo founder with force', () => {
  const p = planForget('marginalia', { foundersDir, force: true });
  assert.equal(p.allowed, true);
  assert.equal(p.willDelete, true);
});

test('planForget is idempotent on a missing id (nothing to forget)', () => {
  const p = planForget('ghost', { foundersDir: fixtureFounders, force: false });
  assert.equal(p.exists, false);
  assert.equal(p.willDelete, false);
  assert.equal(p.allowed, true);
});
