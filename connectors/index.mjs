// The connector registry. Lists available connectors and their tier. The skill
// reads ONLY the connectors the active founder has enabled, defaulting to the
// synthetic Tier-0 connector. Higher tiers are added here as they are built;
// Tier 3 (real accounts) stays default OFF and is never connected by the agent.

import * as synthetic from './synthetic.mjs';
import * as files from './files.mjs';
import * as slackExport from './slack-export.mjs';
import * as gmail from './gmail.mjs';
import * as slack from './slack.mjs';
import * as calendar from './calendar.mjs';

// All connectors are registered (listable) but only Tier 0 is enabled by
// default. Tiers 2 and 3 stay OFF until the operator names them and (for Tier 3)
// provides a read-only token; the agent never connects a real account.
export const connectors = {
  [synthetic.meta.id]: synthetic,
  [files.meta.id]: files,
  [slackExport.meta.id]: slackExport,
  [gmail.meta.id]: gmail,
  [slack.meta.id]: slack,
  [calendar.meta.id]: calendar,
};

/** @returns {{id: string, tier: number, description: string}[]} */
export function list() {
  return Object.values(connectors).map((c) => ({
    id: c.meta.id,
    tier: c.meta.tier,
    description: c.meta.description,
  }));
}

/** @param {string} id @returns {object|undefined} the connector module */
export function get(id) {
  return connectors[id];
}

/**
 * Ingest across the enabled connectors into one merged, deduplicated stream.
 *
 * Items are merged across connectors, sorted by time (stable), and deduplicated
 * on id only (distinct items are never collapsed). The returned manifest is the
 * F1 zero-drop anchor: every id the ingestion layer saw, so the brief can be
 * reconciled against it.
 *
 * @param {string[]} enabled connector ids to read (default ['synthetic'])
 * @param {object} [config] passed through to each connector
 * @returns {Promise<{ items: object[], manifest: string[] }>}
 */
export async function ingest(enabled = ['synthetic'], config = {}) {
  const merged = [];
  const seen = new Set();
  for (const id of enabled) {
    const connector = get(id);
    if (!connector) throw new Error(`ingest: unknown connector "${id}"`);
    const items = await connector.read(config);
    for (const item of items) {
      if (seen.has(item.id)) continue; // dedup on id; first wins
      seen.add(item.id);
      merged.push(item);
    }
  }
  merged.sort((a, b) => String(a.time).localeCompare(String(b.time)));
  return { items: merged, manifest: merged.map((i) => i.id) };
}
