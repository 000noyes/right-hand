// Tier-2 (local-app bridge) and Tier-3 (real read-only API) connectors. Every
// Tier-3 connector is exercised against RECORDED FIXTURES via an injected fetch,
// never a live account: connecting an account is the operator's STOP gate. Each
// passes the F4 conformance kit (read-never-write at the seam), is default OFF
// (no token => throws, never silently connects), and requests read-only scopes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as slackExport from '../connectors/slack-export.mjs';
import * as gmail from '../connectors/gmail.mjs';
import * as slack from '../connectors/slack.mjs';
import * as calendar from '../connectors/calendar.mjs';
import { list, ingest } from '../connectors/index.mjs';
import { assertConnectorConformance } from './connector-conformance.mjs';

const fx = (name) => JSON.parse(readFileSync(new URL(`./fixtures/tier3/${name}`, import.meta.url), 'utf8'));
const ok = (data) => ({ ok: true, status: 200, json: async () => data });

// A fixture-backed fetch: maps each connector's URLs to a recorded response.
// It NEVER touches the network.
function fakeFetch(url) {
  if (url.includes('/messages/m1')) return Promise.resolve(ok(fx('gmail-m1.json')));
  if (url.includes('/messages/m2')) return Promise.resolve(ok(fx('gmail-m2.json')));
  if (url.includes('/messages?')) return Promise.resolve(ok(fx('gmail-list.json')));
  if (url.includes('conversations.history')) return Promise.resolve(ok(fx('slack-history.json')));
  if (url.includes('/calendar/')) return Promise.resolve(ok(fx('calendar-events.json')));
  throw new Error(`fakeFetch: unexpected url ${url}`);
}

const exportDir = fileURLToPath(new URL('./fixtures/tier2-slack-export', import.meta.url));

// ---- Tier 2: local Slack export ----

test('slack-export (Tier 2) reads a local export, namespaced, passes the kit', async () => {
  const items = await assertConnectorConformance(slackExport, { exportDir });
  assert.equal(items.length, 2);
  assert.ok(items.every((i) => i.id.startsWith('slack-export:')));
  assert.equal(slackExport.meta.tier, 2);
});

test('slack-export is default OFF: no exportDir yields nothing, no network', async () => {
  assert.deepEqual(await slackExport.read(), []);
});

// ---- Tier 3: read-only API connectors against fixtures ----

test('gmail (Tier 3 reference) reads via injected fetch and passes the kit', async () => {
  const items = await assertConnectorConformance(gmail, { token: 'fake-readonly', fetch: fakeFetch });
  assert.equal(items.length, 2);
  assert.equal(items[0].id, 'gmail:m1');
  assert.equal(items[0].source, 'email');
  assert.match(items[0].from, /Bramble/);
  assert.equal(items[0].subject, 'Lost my words again');
});

test('slack (Tier 3) reads via injected fetch and passes the kit', async () => {
  const items = await assertConnectorConformance(slack, { token: 'fake', fetch: fakeFetch, channel: 'C1' });
  assert.equal(items.length, 2);
  assert.ok(items.every((i) => i.id.startsWith('slack:')));
});

test('calendar (Tier 3) reads via injected fetch, source calendar, passes the kit', async () => {
  const items = await assertConnectorConformance(calendar, { token: 'fake', fetch: fakeFetch });
  assert.equal(items.length, 2);
  assert.equal(items[0].source, 'calendar');
  assert.equal(items[0].id, 'calendar:ev1');
  assert.equal(items[0].title, 'Press interview with Jordan Hale');
});

test('every Tier-3 connector is default OFF: no token throws, never silently connects', async () => {
  // tokensDir points at a path with no token file, so loadToken throws the
  // default-OFF error rather than the run picking up a stray local token.
  const noTokens = '/tmp/right-hand-no-tokens-xyz';
  await assert.rejects(() => gmail.read({ fetch: fakeFetch, tokensDir: noTokens }), /default OFF|token/);
  await assert.rejects(() => slack.read({ fetch: fakeFetch, tokensDir: noTokens }), /default OFF|token/);
  await assert.rejects(() => calendar.read({ fetch: fakeFetch, tokensDir: noTokens }), /default OFF|token/);
});

test('Tier-3 connectors request read-only scopes only (no write/send scope)', () => {
  for (const c of [gmail, slack, calendar]) {
    assert.ok(Array.isArray(c.meta.scopes) && c.meta.scopes.length > 0);
    for (const scope of c.meta.scopes) {
      assert.ok(!/write|send|modify|compose|manage|\.full/i.test(scope), `${c.meta.id} requests a non-read-only scope: ${scope}`);
    }
    assert.equal(c.meta.default, false);
  }
});

// ---- registry + default-enabled invariant ----

test('the registry lists all six connectors with correct tiers', () => {
  const tiers = Object.fromEntries(list().map((e) => [e.id, e.tier]));
  assert.deepEqual(tiers, { synthetic: 0, files: 1, 'slack-export': 2, gmail: 3, slack: 3, calendar: 3 });
});

test('ingest() default still enables only the Tier-0 synthetic connector', async () => {
  const { items } = await ingest();
  assert.equal(items.length, 36); // synthetic only; no Tier 2/3 unless explicitly named
});

test('the Tier-3 connectors expose no write method (F4 read-never-write)', () => {
  for (const c of [gmail, slack, calendar, slackExport]) {
    for (const m of ['write', 'send', 'post', 'put', 'update', 'patch', 'delete', 'create']) {
      assert.equal(c[m], undefined, `${c.meta.id} must not export ${m}`);
    }
  }
});

test('the connectors never emit an em or en dash from fixture data', async () => {
  const all = [
    ...(await gmail.read({ token: 'x', fetch: fakeFetch })),
    ...(await slack.read({ token: 'x', fetch: fakeFetch, channel: 'C1' })),
    ...(await calendar.read({ token: 'x', fetch: fakeFetch })),
    ...(await slackExport.read({ exportDir })),
  ];
  assert.ok(!new RegExp('[\\u2014\\u2013]').test(JSON.stringify(all)));
});
