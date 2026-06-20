// Tier 0 connector: synthetic. The default, ships now, zero network, zero risk.
//
// It reads the invented Marginalia day in demo/*.md and normalizes it through
// lib/ingest.mjs. This makes the tool's original implicit behavior (the model
// eyeballing demo/) an explicit, tested connector. It emits BARE ids
// (slack-01, not synthetic:slack-01) because the committed sample briefs are
// byte-locked to those ids; the namespacing in 3.H applies to the live
// multi-connector path, where this single synthetic source needs no prefix.

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseSource } from '../lib/ingest.mjs';

export const meta = {
  id: 'synthetic',
  tier: 0,
  description: 'The invented Marginalia demo day in demo/*.md. Default. No network, no real data.',
};

/**
 * @param {{ demoDir?: string }} [config]
 * @returns {Promise<object[]>} NormalizedItem[]
 */
export async function read(config = {}) {
  const dir = config.demoDir || fileURLToPath(new URL('../demo', import.meta.url));
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .sort();
  const items = [];
  for (const f of files) {
    items.push(...parseSource(readFileSync(`${dir}/${f}`, 'utf8')));
  }
  return items;
}
