import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseMbox, decodeQuotedPrintable } from './mbox.mjs';

const raw = readFileSync(new URL('../test/fixtures/tier1/inbox.mbox', import.meta.url), 'utf8');

test('decodeQuotedPrintable decodes =XX and soft line breaks', () => {
  assert.equal(decodeQuotedPrintable('sad=2C not angry'), 'sad, not angry');
  assert.equal(decodeQuotedPrintable('from =\nme'), 'from me');
  assert.equal(decodeQuotedPrintable('a=3Db'), 'a=b');
  assert.equal(decodeQuotedPrintable('plain text'), 'plain text');
});

test('parses each From-separated message into a normalized email item', () => {
  const items = parseMbox(raw);
  assert.equal(items.length, 3);
  assert.equal(items[0].id, 'msg-1');
  assert.equal(items[0].source, 'email');
  assert.match(items[0].from, /Bramble/);
  assert.equal(items[0].subject, 'Lost my words again');
  assert.match(items[0].time, /16 Jun 2026/);
  assert.match(items[0].body, /did not autosave/);
});

test('decodes a quoted-printable body', () => {
  const items = parseMbox(raw);
  const eleanor = items.find((i) => i.id === 'msg-2');
  assert.match(eleanor.body, /sit down, and the last/);
  assert.match(eleanor.body, /sad, not angry/);
  assert.match(eleanor.body, /from me/);
  assert.ok(!eleanor.body.includes('=2C'), 'quoted-printable was not decoded');
});

test('flags a multipart message rather than silently mangling it', () => {
  const items = parseMbox(raw);
  const loom = items.find((i) => i.id === 'msg-3');
  assert.ok(Array.isArray(loom.flags) && loom.flags.includes('multipart'));
  assert.match(loom.body, /multipart/i);
  // it is still counted (zero-drop): present in the result
  assert.equal(loom.subject, 'partnership idea');
});

test('a body line starting with "From " does not split the message', () => {
  const raw = [
    'From sender@example.com Mon Jun 16 09:00:00 2026',
    'Message-ID: <b1>',
    'From: Sender <sender@example.com>',
    'Subject: a note',
    'Date: Mon, 16 Jun 2026 09:00:00 +0000',
    '',
    'Hello there.',
    'From the desk of the editor, a quick reply.',
    '>From a quoted line too.',
    '',
  ].join('\n');
  const items = parseMbox(raw);
  assert.equal(items.length, 1);
  assert.match(items[0].body, /From the desk of the editor/);
  assert.match(items[0].body, /From a quoted line too/);
  assert.ok(!items[0].body.includes('>From'), 'mbox >From quoting was not unescaped');
});

test('an empty mbox yields no items', () => {
  assert.deepEqual(parseMbox(''), []);
});

test('parsed mbox items carry no em or en dash', () => {
  const items = parseMbox(raw);
  assert.ok(!new RegExp('[\\u2014\\u2013]').test(JSON.stringify(items)));
});
