import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeCorrection, applyBehavioralCorrection, wouldDemote, evalDemotionSeries } from './learn.mjs';
import { parseRules, resolveRules } from './memory.mjs';

const NOW = new Date('2026-06-19');

// ---- the correction router: typing is judgment, the write is deterministic ----

test('routeCorrection maps each type to a deterministic write target', () => {
  assert.equal(routeCorrection({ type: 'behavioral' }).target, 'founder-rules');
  assert.equal(routeCorrection({ type: 'structural' }).target, 'schema-or-renderer');
  assert.equal(routeCorrection({ type: 'voice' }).target, 'founder-voice');
});

// ---- applyBehavioralCorrection: add, reinforce, conflict-resolve ----

test('a new behavioral correction adds a rule with an audit line', () => {
  const corpus = [];
  const correction = {
    type: 'behavioral',
    rule: { id: 'new-rule', type: 'disposition', scope: { entity: 'sponsorship' }, effect: 'demote sponsorships' },
  };
  const { corpus: next, audit } = applyBehavioralCorrection(corpus, correction, { date: '2026-06-19' });
  assert.equal(next.length, 1);
  assert.equal(next[0].id, 'new-rule');
  assert.deepEqual(next[0].reinforced, ['2026-06-19']);
  assert.match(audit, /learned/i);
});

test('reinforcing an existing rule grows its confidence and records the date', () => {
  const corpus = parseRules('### rule: r1\n- type: disposition\n- scope: entity=x\n- confidence: 0.6\n- learned: 2026-06-10\n- reinforced: 2026-06-10\n');
  const correction = { type: 'behavioral', rule: { id: 'r1', type: 'disposition', scope: { entity: 'x' }, effect: 'same' } };
  const { corpus: next, audit } = applyBehavioralCorrection(corpus, correction, { date: '2026-06-19' });
  assert.equal(next.length, 1);
  assert.ok(Math.abs(next[0].confidence - 0.75) < 1e-9);
  assert.ok(next[0].reinforced.includes('2026-06-19'));
  assert.match(audit, /reinforced/i);
});

test('a contradicting correction raises the new rule and demotes (keeps) the old, with an audit', () => {
  const corpus = parseRules('### rule: old\n- type: disposition\n- scope: entity=widget\n- confidence: 0.9\n- precedence: 0\n- learned: 2026-06-10\n- reinforced: 2026-06-10\n');
  const correction = {
    type: 'behavioral',
    contradicts: 'old',
    rule: { id: 'new', type: 'disposition', scope: { entity: 'widget' }, effect: 'opposite' },
  };
  const { corpus: next, audit } = applyBehavioralCorrection(corpus, correction, { date: '2026-06-19' });
  // both still present (old demoted, not deleted)
  assert.ok(next.find((r) => r.id === 'old'));
  assert.ok(next.find((r) => r.id === 'new'));
  // the newer judgment wins after resolution
  const { active } = resolveRules(next, { now: NOW });
  const widget = active.filter((r) => r.scope.entity === 'widget');
  assert.equal(widget[0].id, 'new');
  assert.match(audit, /contradict|demote/i);
});

// ---- wouldDemote: rule matching ----

test('wouldDemote matches a disposition rule by entity', () => {
  const [rule] = parseRules('### rule: spons\n- type: disposition\n- scope: entity=sponsorship\n- confidence: 0.6\n- reinforced: 2026-06-19\n');
  const { active } = resolveRules([rule], { now: NOW });
  const hit = wouldDemote({ id: 'x', source: 'slack', entities: ['sponsorship'] }, active);
  assert.ok(hit);
  assert.equal(hit.id, 'spons');
  assert.equal(wouldDemote({ id: 'y', source: 'slack', entities: ['press'] }, active), null);
});

// ---- F3: the compounding eval ----

test('evalDemotionSeries shows the false-needs_you rate fall as memory grows', () => {
  const stream = [
    { id: 's1', source: 'slack', entities: ['sponsorship'], should_demote: true },
    { id: 's2', source: 'slack', entities: ['sponsorship'], should_demote: true },
    { id: 't1', source: 'task', entities: ['invoices'], should_demote: true },
    { id: 'e1', source: 'email', entities: ['press'], should_demote: false },
  ];
  const sponsorship = parseRules('### rule: spons\n- type: disposition\n- scope: entity=sponsorship\n- confidence: 0.6\n- reinforced: 2026-06-19\n');
  const invoices = parseRules('### rule: inv\n- type: disposition\n- scope: entity=invoices\n- confidence: 0.6\n- reinforced: 2026-06-19\n');
  const stages = [[], sponsorship, [...sponsorship, ...invoices]];
  const rates = evalDemotionSeries(stream, stages, { now: NOW });
  assert.equal(rates.length, 3);
  assert.equal(rates[0].false_needs_you_rate, 1); // no rules: all 3 should-demote items still surface
  assert.ok(rates[1].false_needs_you_rate < rates[0].false_needs_you_rate);
  assert.equal(rates[2].false_needs_you_rate, 0); // both rules: none of the should-demote items remain
  // monotonic non-increasing
  for (let i = 1; i < rates.length; i++) {
    assert.ok(rates[i].false_needs_you_rate <= rates[i - 1].false_needs_you_rate);
  }
});
