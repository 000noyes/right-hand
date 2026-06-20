// The Tier-0 synthetic connector, run through the F4 conformance kit, plus the
// end-to-end F1 zero-drop reconciliation: the ingested manifest is fully
// accounted for in the committed sample brief.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as synthetic from '../connectors/synthetic.mjs';
import { list, get, ingest } from '../connectors/index.mjs';
import { assertConnectorConformance } from './connector-conformance.mjs';
import { reconcile } from '../lib/validate.mjs';

const sample = JSON.parse(readFileSync(new URL('../briefs/sample.brief.json', import.meta.url), 'utf8'));

test('the synthetic connector passes the F4 conformance kit', async () => {
  const items = await assertConnectorConformance(synthetic);
  assert.equal(items.length, 36);
});

test('the synthetic connector emits the full demo day with unique bare ids', async () => {
  const items = await synthetic.read();
  const ids = items.map((i) => i.id);
  assert.equal(new Set(ids).size, 36);
  assert.ok(ids.includes('slack-01'));
  assert.ok(ids.includes('email-01'));
  assert.ok(ids.includes('task-01'));
  // bare ids, not namespaced (byte-lock compatibility)
  assert.ok(!ids.some((id) => id.includes(':')));
});

test('the registry lists synthetic at tier 0 and resolves it', () => {
  const entries = list();
  const syn = entries.find((e) => e.id === 'synthetic');
  assert.ok(syn);
  assert.equal(syn.tier, 0);
  assert.equal(get('synthetic'), synthetic);
});

test('ingest() defaults to synthetic and yields a 36-id manifest', async () => {
  const { items, manifest } = await ingest();
  assert.equal(items.length, 36);
  assert.equal(manifest.length, 36);
  assert.equal(new Set(manifest).size, 36);
});

test('the ingested manifest is fully accounted for in the committed sample brief (F1)', async () => {
  const { manifest } = await ingest(['synthetic']);
  const r = reconcile(manifest, sample);
  assert.deepEqual(r.dropped, []);
  assert.deepEqual(r.unknown, []);
  assert.equal(r.ok, true);
});

test('ingest() throws loud on an unknown connector', async () => {
  await assert.rejects(() => ingest(['nope']), /unknown connector/);
});
