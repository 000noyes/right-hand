// The Tier-1 files connector: parses mbox/json/markdown the user drops in,
// passes the F4 conformance kit, namespaces ids, and fails loud on a malformed
// source. Real-shaped but synthetic fixtures (safe to commit).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as files from '../connectors/files.mjs';
import { get, list, ingest } from '../connectors/index.mjs';
import { assertConnectorConformance } from './connector-conformance.mjs';

const fixtureDir = fileURLToPath(new URL('./fixtures/tier1', import.meta.url));
const badDir = fileURLToPath(new URL('./fixtures/bad-json', import.meta.url));

test('the files connector passes the F4 conformance kit', async () => {
  const items = await assertConnectorConformance(files, { inputDir: fixtureDir });
  assert.equal(items.length, 6); // 3 mbox + 2 json + 1 md
});

test('reads all three formats and namespaces every id with files:', async () => {
  const items = await files.read({ inputDir: fixtureDir });
  const ids = items.map((i) => i.id);
  assert.ok(ids.every((id) => id.startsWith('files:')));
  assert.ok(ids.includes('files:msg-1')); // mbox
  assert.ok(ids.includes('files:task-99')); // json
  assert.ok(ids.includes('files:note-1')); // markdown
});

test('a multipart mbox message is flagged, not dropped', async () => {
  const items = await files.read({ inputDir: fixtureDir });
  const loom = items.find((i) => i.id === 'files:msg-3');
  assert.ok(loom);
  assert.ok(loom.flags.includes('multipart'));
});

test('a missing input dir yields no items (no crash)', async () => {
  const items = await files.read({ inputDir: '/tmp/right-hand-does-not-exist-xyz' });
  assert.deepEqual(items, []);
});

test('a malformed json source fails loud (zero-drop: never silently skip)', async () => {
  await assert.rejects(() => files.read({ inputDir: badDir }), /not valid JSON/);
});

test('the registry lists files at tier 1 and resolves it', () => {
  const entries = list();
  const f = entries.find((e) => e.id === 'files');
  assert.ok(f);
  assert.equal(f.tier, 1);
  assert.equal(get('files'), files);
});

test('ingest can merge files with synthetic, deduping on id', async () => {
  const { items, manifest } = await ingest(['synthetic', 'files'], { inputDir: fixtureDir });
  assert.equal(items.length, 36 + 6);
  assert.equal(new Set(manifest).size, 36 + 6);
});

test('files default input dir is absent so it reads empty by default (default OFF for real data)', async () => {
  const items = await files.read();
  assert.deepEqual(items, []);
});
