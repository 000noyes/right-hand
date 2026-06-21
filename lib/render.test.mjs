import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderBrief } from './render.mjs';

const sample = {
  date: '2026-06-19',
  stream_count: 36,
  needs_you: [
    {
      id: 'task-01',
      source: 'task',
      title: 'Ship the autosave hotfix today, or hold?',
      walkthrough:
        'A beta user lost about two thousand words, and others report the save spinner hangs. Nadia has a small fix ready and wants to know whether to ship today or wait for the release train. This is the autosave the product rests on, so the risk is yours to weigh.',
      recommended_call: 'Ship the hotfix today, the data-loss risk outweighs the process.',
    },
    {
      id: 'email-08',
      source: 'email',
      title: 'Eleanor is cancelling',
      walkthrough:
        'Eleanor is a long-time public fan, and she is cancelling because the last release removed the typewriter sound. She wrote in to you herself, so a templated reply would cost more than her subscription.',
      recommended_call: 'Reply yourself, briefly and warmly.',
    },
  ],
  ledger: [
    { id: 'email-04', source: 'email', title: 'Stripe weekly summary', disposition: 'filed', reason: 'Automated, no action.' },
    { id: 'slack-08b', source: 'slack', title: 'Sam closed the books', disposition: 'handled', reason: 'Bookkeeper owns it, FYI only.' },
    { id: 'task-05', source: 'task', title: 'Error-tracking vendor', disposition: 'deferred', reason: 'Decision, but due end of month.' },
  ],
};

test('renders the date, formatted, and the stream count in the open', () => {
  const md = renderBrief(sample);
  assert.match(md, /Your brief for June 19, 2026/);
  assert.match(md, /36 items came in/);
});

test('renders every needs_you item as prose with its walkthrough and call', () => {
  const md = renderBrief(sample);
  assert.match(md, /Ship the autosave hotfix today, or hold\?/);
  assert.match(md, /Eleanor is cancelling/);
  assert.match(md, /Nadia has a small fix ready/);
  assert.match(md, /a templated reply would cost more than her subscription/);
  assert.match(md, /\*\*My call\.\*\* Ship the hotfix today/);
  assert.match(md, /\*\*My call\.\*\* Reply yourself, briefly and warmly/);
});

test('uses no labelled fields or context bullets in the reasoning', () => {
  const md = renderBrief(sample);
  assert.ok(!/\*\*Why you:\*\*/.test(md), 'should not emit a Why you label');
  assert.ok(!/\*\*Context:\*\*/.test(md), 'should not emit a Context label');
  assert.ok(!/\*\*Recommended call:\*\*/.test(md), 'should not emit a Recommended call label');
});

test('folds the ledger into a collapsed section grouped by disposition', () => {
  const md = renderBrief(sample);
  assert.match(md, /## The rest, already handled/);
  assert.match(md, /<details>/);
  assert.match(md, /<summary>Show the 3<\/summary>/);
  assert.match(md, /\*\*Handled \(1\)\*\*/);
  assert.match(md, /\*\*Deferred \(1\)\*\*/);
  assert.match(md, /\*\*Filed \(1\)\*\*/);
  assert.match(md, /Sam closed the books/);
  assert.match(md, /Error-tracking vendor/);
});

test('states the counts in the open and the ledger line', () => {
  const md = renderBrief(sample);
  assert.match(md, /2 need you/);
  assert.match(md, /The other 3 are done/);
});

test('a quiet day with zero needs_you reads cleanly', () => {
  const md = renderBrief({ date: '2026-06-20', stream_count: 3, needs_you: [], ledger: sample.ledger });
  assert.match(md, /none of them need you today/);
  assert.ok(!/## 1\./.test(md), 'no numbered items when nothing needs you');
});

test('never emits an em dash or en dash', () => {
  const md = renderBrief(sample);
  // Match the dash chars via escapes so no literal em/en dash lives in this source file.
  assert.ok(!new RegExp('[\\u2014\\u2013]').test(md), 'output contains an em or en dash');
});
