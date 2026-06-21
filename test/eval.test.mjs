// F3 against the committed eval fixtures, plus a smoke test of the eval CLI in
// the real runtime. This is the committed proof that the learn loop compounds.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseRules } from '../lib/memory.mjs';
import { evalDemotionSeries } from '../lib/learn.mjs';

const streamPath = fileURLToPath(new URL('./eval/stream.json', import.meta.url));
const rulesPath = fileURLToPath(new URL('./eval/rules.md', import.meta.url));
const cli = fileURLToPath(new URL('../bin/right-hand-eval.mjs', import.meta.url));

test('the committed eval fixtures show a compounding (falling) false-needs_you rate', () => {
  const stream = JSON.parse(readFileSync(streamPath, 'utf8'));
  const rules = parseRules(readFileSync(rulesPath, 'utf8'));
  const stages = [[], rules.slice(0, 1), rules.slice(0, 2)];
  const series = evalDemotionSeries(stream, stages, { now: '2026-06-19' });
  assert.equal(series[0].false_needs_you_rate, 1);
  assert.equal(series.at(-1).false_needs_you_rate, 0);
  for (let i = 1; i < series.length; i++) {
    assert.ok(series[i].false_needs_you_rate <= series[i - 1].false_needs_you_rate);
  }
});

test('the eval CLI runs and reports the rate falling', () => {
  const out = execFileSync('node', [cli], { encoding: 'utf8' });
  assert.match(out, /false_needs_you_rate/);
  assert.match(out, /fell from 1\.00 to 0\.00/);
});
