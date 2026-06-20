// Tier 1 connector: local files the user drops in. Real data, ZERO network.
//
// The user themselves places exported mbox / json / markdown in a local input
// dir (default ./input, gitignored). This connector parses them into the
// normalized item shape. No account, no token, no fetch: the only new risk over
// Tier 0 is real data at rest, which is handled by gitignore + honesty labeling,
// not by any network surface.
//
// Ids are namespaced `files:<rawid>` (per eng decision 3.H) so a Tier-1 item can
// never collide with another connector's id and break F1 zero-drop or dedup.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseSource, extractLinks } from '../lib/ingest.mjs';
import { parseMbox } from '../lib/mbox.mjs';

export const meta = {
  id: 'files',
  tier: 1,
  description: 'Local exported mbox/json/markdown the user drops into ./input. Real data, no network.',
};

const ns = (id) => `files:${id}`;

function coerceJsonItems(raw, file) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`files: ${file} is not valid JSON (${err.message})`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`files: ${file} must be a JSON array of items`);
  }
  return parsed.map((it, i) => {
    if (!it || typeof it !== 'object') throw new Error(`files: ${file}[${i}] is not an object`);
    if (!it.id) throw new Error(`files: ${file}[${i}] is missing an id`);
    if (!it.source) throw new Error(`files: ${file}[${i}] (${it.id}) is missing a source`);
    const item = { ...it, time: it.time || '', body: it.body || '' };
    const links = extractLinks(item.body);
    if (links.length && !item.links) item.links = links;
    return item;
  });
}

/**
 * @param {{ inputDir?: string }} [config]
 * @returns {Promise<object[]>} NormalizedItem[] with namespaced ids
 */
export async function read(config = {}) {
  const dir = config.inputDir || fileURLToPath(new URL('../input', import.meta.url));
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];

  const files = readdirSync(dir).sort();
  const out = [];
  for (const f of files) {
    const path = `${dir}/${f}`;
    if (!statSync(path).isFile()) continue;
    const raw = readFileSync(path, 'utf8');
    let items = [];
    if (f.endsWith('.mbox') || f.endsWith('.mbox.txt')) {
      items = parseMbox(raw);
    } else if (f.endsWith('.json')) {
      items = coerceJsonItems(raw, f);
    } else if (f.endsWith('.md') || f.endsWith('.markdown')) {
      items = parseSource(raw);
    } else {
      continue; // not a recognized export, skip (not malformed, just not a source)
    }
    for (const item of items) out.push({ ...item, id: ns(item.id) });
  }
  return out;
}
