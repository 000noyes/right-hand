import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSource, extractLinks } from './ingest.mjs';

const slackRaw = readFileSync(new URL('../demo/slack.md', import.meta.url), 'utf8');
const emailRaw = readFileSync(new URL('../demo/email.md', import.meta.url), 'utf8');
const taskRaw = readFileSync(new URL('../demo/tasks.md', import.meta.url), 'utf8');

test('parses every block in the demo slack stream', () => {
  const items = parseSource(slackRaw);
  // 12 numbered slack items plus slack-08b
  assert.equal(items.length, 13);
  assert.equal(items[0].id, 'slack-01');
  assert.equal(items[0].source, 'slack');
  assert.equal(items[0].from, 'Priya');
  assert.equal(items[0].channel, '#support');
  assert.equal(items[0].time, '07:42');
  assert.match(items[0].body, /Heads up/);
});

test('parses email frontmatter (subject, from) and task frontmatter (title)', () => {
  const emails = parseSource(emailRaw);
  assert.equal(emails.length, 13);
  assert.equal(emails[0].id, 'email-01');
  assert.equal(emails[0].subject, 'Interview for a piece on indie writing software?');
  const tasks = parseSource(taskRaw);
  assert.equal(tasks.length, 10);
  assert.equal(tasks[0].id, 'task-01');
  assert.equal(tasks[0].title, 'Decide on autosave hotfix vs release train');
});

test('the whole demo stream is 36 items with unique ids', () => {
  const all = [...parseSource(slackRaw), ...parseSource(emailRaw), ...parseSource(taskRaw)];
  assert.equal(all.length, 36);
  const ids = new Set(all.map((i) => i.id));
  assert.equal(ids.size, 36);
});

test('an empty source yields no items', () => {
  assert.deepEqual(parseSource(''), []);
  assert.deepEqual(parseSource('# just a title\n'), []);
});

test('a block missing an id fails loud (zero-drop: never silently skip)', () => {
  const bad = '# bad\n\n---\nsource: slack\ntime: 09:00\n---\nno id here\n';
  assert.throws(() => parseSource(bad), /id/);
});

test('extractLinks pulls urls from a body, empty when none', () => {
  assert.deepEqual(extractLinks('see https://example.com/doc and http://x.io'), [
    'https://example.com/doc',
    'http://x.io',
  ]);
  assert.deepEqual(extractLinks('no links here'), []);
});

test('parsed items carry optional links extracted from the body', () => {
  const raw = '# s\n\n---\nid: slack-99\nsource: slack\nfrom: A\ntime: 09:00\n---\nping https://example.com/x please\n';
  const [item] = parseSource(raw);
  assert.deepEqual(item.links, ['https://example.com/x']);
});

test('never emits an em dash or en dash from parsing well-formed input', () => {
  const all = [...parseSource(slackRaw), ...parseSource(emailRaw), ...parseSource(taskRaw)];
  const blob = JSON.stringify(all);
  assert.ok(!new RegExp('[\\u2014\\u2013]').test(blob), 'parsed items contain an em or en dash');
});
