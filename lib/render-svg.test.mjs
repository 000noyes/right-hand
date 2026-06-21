import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { funnelData, renderFunnelSvg, historyData, renderHistorySvg, assertCharted } from './render-svg.mjs';

const sample = JSON.parse(readFileSync(new URL('../briefs/sample.brief.json', import.meta.url), 'utf8'));
const afterLearn = JSON.parse(readFileSync(new URL('../briefs/sample-after-learn.brief.json', import.meta.url), 'utf8'));

test('funnelData derives only numbers present in the brief', () => {
  const d = funnelData(sample);
  assert.equal(d.streamCount, 36);
  assert.equal(d.needsCount, 7);
  assert.equal(d.ledgerCount, 29);
  assert.equal(d.handled + d.deferred + d.filed, 29);
});

test('assertCharted refuses a number not derivable from the brief (charted-data honesty)', () => {
  assert.doesNotThrow(() => assertCharted(36, sample));
  assert.doesNotThrow(() => assertCharted(7, sample));
  assert.throws(() => assertCharted(999, sample), /charted/i);
});

test('funnelData refuses a brief whose counts do not reconcile (F1)', () => {
  const broken = { ...sample, stream_count: 99 };
  assert.throws(() => funnelData(broken), /reconcile|honest|charted/i);
});

test('renderFunnelSvg produces valid SVG stating the finding from real counts', () => {
  const svg = renderFunnelSvg(sample);
  assert.match(svg, /^<svg[\s>]/);
  assert.match(svg, /<\/svg>\s*$/);
  assert.match(svg, /36/);
  assert.match(svg, /7/);
  assert.match(svg, /29/);
  // accessible: a role and a title/desc describing the finding, readable with no JS
  assert.match(svg, /role="img"/);
  assert.match(svg, /<title[\s>]/);
  assert.match(svg, /<desc[\s>]/);
});

test('renderHistorySvg draws one panel per brief on a shared scale', () => {
  const svg = renderHistorySvg([sample, afterLearn]);
  assert.match(svg, /^<svg[\s>]/);
  // both days' needs_you counts present (7 then 6)
  assert.match(svg, /\b7\b/);
  assert.match(svg, /\b6\b/);
  const data = historyData([sample, afterLearn]);
  assert.equal(data.length, 2);
  assert.equal(data[0].needsCount, 7);
  assert.equal(data[1].needsCount, 6);
});

test('the SVGs never contain an em or en dash', () => {
  const dash = new RegExp('[\\u2014\\u2013]');
  assert.ok(!dash.test(renderFunnelSvg(sample)));
  assert.ok(!dash.test(renderHistorySvg([sample, afterLearn])));
});

test('renderHistorySvg on an empty archive does not crash', () => {
  const svg = renderHistorySvg([]);
  assert.match(svg, /<svg/);
});
