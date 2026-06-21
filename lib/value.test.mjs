import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeValue } from './value.mjs';
import { validateBrief } from './validate.mjs';

const sample = JSON.parse(readFileSync(new URL('../briefs/sample.brief.json', import.meta.url), 'utf8'));

test('computeValue quantifies the run and names the human-kept boundary', () => {
  const manifest = Array.from({ length: 36 }, (_, i) => `id-${i}`);
  const v = computeValue(sample, { manifest, humanKept: ['sensitive personnel', 'reading the room'] });
  assert.equal(v.items_ingested, 36);
  assert.equal(v.items_triaged, sample.needs_you.length + sample.ledger.length);
  assert.equal(v.minutes_returned, Math.round(sample.ledger.length * 1.5)); // ledger items are the ones you did not handle
  assert.deepEqual(v.human_kept, ['sensitive personnel', 'reading the room']);
});

test('items_ingested falls back to the brief totals when no manifest is given', () => {
  const v = computeValue(sample, {});
  assert.equal(v.items_ingested, sample.needs_you.length + sample.ledger.length);
  assert.deepEqual(v.human_kept, []);
});

test('the computed value block validates against the schema', () => {
  const enriched = JSON.parse(JSON.stringify(sample));
  enriched.value = computeValue(sample, { manifest: Array(36).fill('x').map((_, i) => `i${i}`), humanKept: ['values calls'] });
  const r = validateBrief(enriched);
  assert.deepEqual(r.errors, []);
});
