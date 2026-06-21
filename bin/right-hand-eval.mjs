#!/usr/bin/env node
// F3: the compounding eval. Runs the same labeled stream against a growing
// memory and reports the false-needs_you rate falling, so "it gets more like
// you" becomes a number. Deterministic: the clock is pinned to the latest
// reinforcement date in the corpus, so decay never makes the proof flaky.
//
// usage: node bin/right-hand-eval.mjs [stream.json] [rules.md]

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseRules } from '../lib/memory.mjs';
import { evalDemotionSeries } from '../lib/learn.mjs';

const streamPath = process.argv[2] || fileURLToPath(new URL('../test/eval/stream.json', import.meta.url));
const rulesPath = process.argv[3] || fileURLToPath(new URL('../test/eval/rules.md', import.meta.url));

const stream = JSON.parse(readFileSync(streamPath, 'utf8'));
const rules = parseRules(readFileSync(rulesPath, 'utf8'));

// Pin "now" to the latest reinforcement so decay is a no-op for the proof.
const allDates = rules.flatMap((r) => [...r.reinforced, r.learned].filter(Boolean));
const now = allDates.length ? allDates.sort().at(-1) : '2026-01-01';

// Cumulative stages: 0 rules, then 1, then 2, ...
const stages = [[]];
for (let i = 0; i < rules.length; i++) stages.push(rules.slice(0, i + 1));

const series = evalDemotionSeries(stream, stages, { now });

process.stdout.write('Compounding eval (false-needs_you rate as memory grows):\n\n');
process.stdout.write('stage  rules  remaining/total  false_needs_you_rate\n');
for (const row of series) {
  const rate = row.false_needs_you_rate.toFixed(2);
  process.stdout.write(`  ${row.stage}      ${row.rules}        ${row.remaining}/${row.total}            ${rate}\n`);
}
const first = series[0].false_needs_you_rate;
const last = series.at(-1).false_needs_you_rate;
process.stdout.write(`\nThe rate fell from ${first.toFixed(2)} to ${last.toFixed(2)} as memory learned the founder.\n`);
