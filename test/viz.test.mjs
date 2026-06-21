// The viz harness builder: self-hosted, accessible, no-JS-readable, local-first,
// and honest about its data source.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildVizHtml } from '../bin/right-hand-viz.mjs';

const sample = JSON.parse(readFileSync(new URL('../briefs/sample.brief.json', import.meta.url), 'utf8'));
const afterLearn = JSON.parse(readFileSync(new URL('../briefs/sample-after-learn.brief.json', import.meta.url), 'utf8'));

const html = buildVizHtml(afterLearn, [sample, afterLearn], { sources: ['briefs/sample.brief.json', 'briefs/sample-after-learn.brief.json'] });

test('the harness is a self-contained HTML page with both inline SVGs', () => {
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<svg[\s>]/);
  assert.equal((html.match(/<svg/g) || []).length, 2); // funnel + history, both inline
});

test('it is accessible and local-first: skip link, focus-visible, reduced-motion, no CDN, no script', () => {
  assert.match(html, /class="skip"/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /prefers-color-scheme: dark/);
  assert.ok(!/<script/i.test(html), 'no JavaScript: must be readable with JS off');
  assert.ok(!/https?:\/\//.test(html.replace(/xmlns="[^"]*"/g, '')), 'no external URL (CDN/font) except the SVG xmlns');
});

test('it names its in-repo data source and the regeneration path (charted-data honesty)', () => {
  assert.match(html, /briefs\/sample\.brief\.json/);
  assert.match(html, /node bin\/right-hand-viz\.mjs/);
});

test('the harness contains no em or en dash', () => {
  assert.ok(!new RegExp('[\\u2014\\u2013]').test(html));
});
