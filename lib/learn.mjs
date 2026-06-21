// The deeper --learn pass: the correction router. Pure and tested.
//
// This is the differentiator over every other AI-chief-of-staff demo: a
// correction does not just get remembered, it gets ENFORCED in the right home.
// The split mirrors the rest of the tool: the MODEL types a correction
// (behavioral / structural / voice) the way it classifies an item; the ROUTER
// then writes deterministically, the way render is deterministic. Typing is
// judgment; the write target is a pure function of the type.
//
//   behavioral -> the active founder's rules (with confidence growth + conflict
//                 resolution): "this person owns this", "this outranks that".
//   structural -> a schema or renderer constraint, so the shape cannot recur.
//   voice      -> the founder's voice/register note.

import { reinforce, resolveRules } from './memory.mjs';

const ROUTE = {
  behavioral: { target: 'founder-rules', file: 'founders/<id>/rules.md' },
  structural: { target: 'schema-or-renderer', file: 'brief.schema.json or lib/render*.mjs' },
  voice: { target: 'founder-voice', file: 'founders/<id>/profile.md' },
};

/**
 * Route a typed correction to its deterministic write target.
 * @param {{type: 'behavioral'|'structural'|'voice'}} correction
 * @returns {{target: string, file: string}}
 */
export function routeCorrection(correction) {
  return ROUTE[correction.type] || { target: 'unknown', file: '' };
}

function maxPrecedence(corpus) {
  return corpus.reduce((m, r) => Math.max(m, r.precedence || 0), 0);
}

/**
 * Apply a behavioral correction to a rule corpus. Returns a NEW corpus and an
 * audit line; never mutates the input.
 *
 * - contradicts an existing rule: add the new rule above it (higher precedence),
 *   lower (do NOT delete) the contradicted rule, and leave an audit trail on
 *   both. The most recently reinforced judgment wins, which is the trust
 *   property: the founder's judgment is honored, not the model's instinct.
 * - reinforces an existing rule (same id): grow its confidence, record the date.
 * - otherwise: add the new rule.
 *
 * @param {object[]} corpus
 * @param {object} correction
 * @param {{date: string}} opts
 * @returns {{corpus: object[], audit: string}}
 */
export function applyBehavioralCorrection(corpus, correction, { date }) {
  const next = corpus.map((r) => ({ ...r, reinforced: [...r.reinforced], scope: { ...r.scope } }));
  const incoming = correction.rule;

  if (correction.contradicts) {
    const old = next.find((r) => r.id === correction.contradicts);
    const newPrecedence = (old ? old.precedence : maxPrecedence(next)) + 1;
    if (old) {
      old.precedence = (old.precedence || 0) - 1;
      old.audit = `${old.audit ? old.audit + '; ' : ''}contradicted by ${incoming.id} on ${date}, demoted (kept for audit)`;
    }
    next.push({
      id: incoming.id,
      type: incoming.type || 'disposition',
      scope: incoming.scope || {},
      effect: incoming.effect || '',
      confidence: incoming.confidence ?? 0.6,
      precedence: newPrecedence,
      learned: date,
      reinforced: [date],
      taught_by: correction.taught_by || '',
      audit: `contradicts ${correction.contradicts}; learned ${date}`,
    });
    return { corpus: next, audit: `${incoming.id} contradicts ${correction.contradicts}: new rule raised, old demoted (kept).` };
  }

  const existing = next.find((r) => r.id === incoming.id);
  if (existing) {
    const bumped = reinforce(existing, date);
    Object.assign(existing, bumped);
    existing.audit = `${existing.audit ? existing.audit + '; ' : ''}reinforced ${date}`;
    return { corpus: next, audit: `reinforced ${incoming.id} (confidence -> ${existing.confidence.toFixed(2)}).` };
  }

  next.push({
    id: incoming.id,
    type: incoming.type || 'disposition',
    scope: incoming.scope || {},
    effect: incoming.effect || '',
    confidence: incoming.confidence ?? 0.6,
    precedence: incoming.precedence ?? 0,
    learned: date,
    reinforced: [date],
    taught_by: correction.taught_by || '',
    audit: `learned ${date}`,
  });
  return { corpus: next, audit: `learned ${incoming.id}.` };
}

/**
 * Would any active disposition rule demote this item from needs_you? Returns the
 * matching rule (by entity or source scope) or null. A pure function of
 * (item, activeRules), which is what makes the F3 eval deterministic.
 * @param {object} item
 * @param {object[]} activeRules
 * @returns {object|null}
 */
export function wouldDemote(item, activeRules) {
  const entities = item.entities || [];
  for (const rule of activeRules) {
    if (rule.type !== 'disposition') continue;
    const { source, entity } = rule.scope || {};
    if (entity && entities.includes(entity)) return rule;
    if (source && item.source === source) return rule;
  }
  return null;
}

/**
 * F3: measure the false-needs_you rate dropping as memory grows. For each stage
 * (a cumulative rule set), count how many items the founder has flagged as
 * over-surfaced (should_demote) the rules would STILL leave in needs_you. As
 * rules accumulate, more get demoted, so the rate falls. This is the rule
 * engine's demotion rate, a pure function of (rules, stream); it does not claim
 * to measure live-model variance.
 * @param {object[]} stream items, each optionally {should_demote: boolean}
 * @param {object[][]} ruleStages cumulative rule sets
 * @param {{now: (Date|string|number)}} opts
 * @returns {{stage: number, rules: number, remaining: number, total: number, false_needs_you_rate: number}[]}
 */
export function evalDemotionSeries(stream, ruleStages, { now }) {
  // resolveRules is imported lazily to avoid a cycle at module load.
  const candidates = stream.filter((i) => i.should_demote);
  const total = candidates.length;
  return ruleStages.map((rules, stage) => {
    const active = resolveRules(rules, { now }).active;
    const remaining = candidates.filter((i) => wouldDemote(i, active) === null).length;
    return {
      stage,
      rules: rules.length,
      remaining,
      total,
      false_needs_you_rate: total === 0 ? 0 : remaining / total,
    };
  });
}
