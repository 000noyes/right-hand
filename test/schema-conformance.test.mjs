// Schema conformance + the F1 zero-drop invariant.
//
// The two committed sample briefs are byte-locked to the held application page.
// This test is the regression guard that proves they still validate, unchanged,
// against the evolved schema. It also exercises the constraints that matter:
// count bounds, required fields, the relaxed minItems:0 (quiet day), and the
// F1 equation needs_you.length + ledger.length === stream_count.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateBrief, reconcile } from '../lib/validate.mjs';
import { parseSource } from '../lib/ingest.mjs';

const sample = JSON.parse(readFileSync(new URL('../briefs/sample.brief.json', import.meta.url), 'utf8'));
const afterLearn = JSON.parse(readFileSync(new URL('../briefs/sample-after-learn.brief.json', import.meta.url), 'utf8'));

test('both committed sample briefs validate unchanged', () => {
  const a = validateBrief(sample);
  assert.deepEqual(a.errors, []);
  assert.equal(a.valid, true);
  const b = validateBrief(afterLearn);
  assert.deepEqual(b.errors, []);
  assert.equal(b.valid, true);
});

test('the F1 zero-drop equation holds on both samples', () => {
  for (const brief of [sample, afterLearn]) {
    assert.equal(brief.needs_you.length + brief.ledger.length, brief.stream_count);
  }
});

test('a quiet day with zero needs_you validates (minItems relaxed to 0)', () => {
  const quiet = {
    date: '2026-06-20',
    stream_count: 2,
    needs_you: [],
    ledger: [
      { id: 'email-01', source: 'email', title: 'Stripe summary', disposition: 'filed', reason: 'Automated.' },
      { id: 'email-02', source: 'email', title: 'CI passed', disposition: 'filed', reason: 'Automated.' },
    ],
  };
  const r = validateBrief(quiet);
  assert.deepEqual(r.errors, []);
  assert.equal(r.valid, true);
});

test('more than 7 needs_you fails', () => {
  const tooMany = JSON.parse(JSON.stringify(sample));
  const one = tooMany.needs_you[0];
  tooMany.needs_you = Array.from({ length: 8 }, (_, i) => ({ ...one, id: `dup-${i}` }));
  const r = validateBrief(tooMany);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => /needs_you/.test(e) && /7/.test(e)));
});

test('a missing required field fails', () => {
  const noDate = JSON.parse(JSON.stringify(sample));
  delete noDate.date;
  const r = validateBrief(noDate);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => /date/.test(e)));
});

test('an F1 violation (stream_count mismatch) fails', () => {
  const broken = JSON.parse(JSON.stringify(sample));
  broken.stream_count = 99;
  const r = validateBrief(broken);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => /stream_count|zero-drop|account/.test(e)));
});

test('an unknown top-level property fails (additionalProperties:false)', () => {
  const extra = JSON.parse(JSON.stringify(sample));
  extra.surprise = true;
  const r = validateBrief(extra);
  assert.equal(r.valid, false);
});

test('a bad source enum fails', () => {
  const badSource = JSON.parse(JSON.stringify(sample));
  badSource.needs_you[0].source = 'telegram';
  const r = validateBrief(badSource);
  assert.equal(r.valid, false);
});

test('an optional field present (value, confidence) still validates', () => {
  const enriched = JSON.parse(JSON.stringify(sample));
  enriched.founder_id = 'marginalia';
  enriched.connectors = ['synthetic'];
  enriched.value = { items_ingested: 36, items_triaged: 36, minutes_returned: 50, human_kept: ['personnel'] };
  enriched.needs_you[0].confidence = 0.9;
  enriched.needs_you[0].predicted = { disposition: 'needs_you', confidence: 0.8 };
  const r = validateBrief(enriched);
  assert.deepEqual(r.errors, []);
});

test('reconcile: the demo manifest is fully accounted for in the committed sample', () => {
  const slackRaw = readFileSync(new URL('../demo/slack.md', import.meta.url), 'utf8');
  const emailRaw = readFileSync(new URL('../demo/email.md', import.meta.url), 'utf8');
  const taskRaw = readFileSync(new URL('../demo/tasks.md', import.meta.url), 'utf8');
  const manifest = [...parseSource(slackRaw), ...parseSource(emailRaw), ...parseSource(taskRaw)].map((i) => i.id);
  const r = reconcile(manifest, sample);
  assert.deepEqual(r.dropped, []);
  assert.deepEqual(r.unknown, []);
  assert.equal(r.ok, true);
});

test('reconcile flags a dropped item (zero-drop guarantee)', () => {
  const manifest = ['a', 'b', 'c'];
  const brief = {
    date: '2026-06-20',
    stream_count: 3,
    needs_you: [],
    ledger: [
      { id: 'a', source: 'task', title: 'a', disposition: 'filed', reason: 'x' },
      { id: 'b', source: 'task', title: 'b', disposition: 'filed', reason: 'x' },
    ],
  };
  const r = reconcile(manifest, brief);
  assert.deepEqual(r.dropped, ['c']);
  assert.equal(r.ok, false);
});
