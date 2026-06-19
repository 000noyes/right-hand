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
      title: 'Decide on the autosave hotfix',
      why_you: 'Data-loss risk, only you can weigh shipping outside the review window.',
      recommended_call: 'Ship the hotfix today, the data-loss risk outweighs the process.',
      context: ['Nadia has a small fix ready.', 'Multiple users report lost words.'],
    },
    {
      id: 'email-08',
      source: 'email',
      title: 'Eleanor is cancelling',
      why_you: 'A first paying user, wants a human, not a macro.',
      recommended_call: 'Reply yourself, briefly and warmly.',
      context: ['Long-time public fan.', 'Left over the removed typewriter sound.'],
    },
  ],
  ledger: [
    { id: 'email-04', source: 'email', title: 'Stripe weekly summary', disposition: 'filed', reason: 'Automated, no action.' },
    { id: 'slack-08b', source: 'slack', title: 'Sam closed the books', disposition: 'handled', reason: 'Bookkeeper owns it, FYI only.' },
    { id: 'task-05', source: 'task', title: 'Error-tracking vendor', disposition: 'deferred', reason: 'Decision, but due end of month.' },
  ],
};

test('renders the date and stream count in the header', () => {
  const md = renderBrief(sample);
  assert.match(md, /2026-06-19/);
  assert.match(md, /36/);
});

test('renders every needs_you item with its recommended call and context', () => {
  const md = renderBrief(sample);
  assert.match(md, /Decide on the autosave hotfix/);
  assert.match(md, /Eleanor is cancelling/);
  assert.match(md, /Ship the hotfix today/);
  assert.match(md, /Reply yourself, briefly and warmly/);
  assert.match(md, /Nadia has a small fix ready/);
});

test('renders the ledger grouped by disposition', () => {
  const md = renderBrief(sample);
  assert.match(md, /Handled/);
  assert.match(md, /Deferred/);
  assert.match(md, /Filed/);
  assert.match(md, /Sam closed the books/);
  assert.match(md, /Error-tracking vendor/);
});

test('counts the needs_you and ledger totals', () => {
  const md = renderBrief(sample);
  // 2 need-you items, 3 ledger items
  assert.match(md, /2 need you/);
  assert.match(md, /3 handled, deferred, or filed/);
});

test('never emits an em dash or en dash', () => {
  const md = renderBrief(sample);
  // Match the dash chars via escapes so no literal em/en dash lives in this source file.
  assert.ok(!new RegExp('[\\u2014\\u2013]').test(md), 'output contains an em or en dash');
});
