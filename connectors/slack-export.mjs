// Tier 2 connector: a local Slack export. App-shaped, but still files on disk,
// ZERO network. The user exports their workspace and drops the per-channel JSON
// files in a local dir; this reads them. Default OFF: with no exportDir it reads
// nothing. Ids are namespaced slack-export:<ts>.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extractLinks } from '../lib/ingest.mjs';

export const meta = {
  id: 'slack-export',
  tier: 2,
  description: 'A local Slack export directory (per-file JSON arrays of messages). Local, no network, opt-in.',
};

/**
 * @param {{ exportDir?: string }} [config]
 * @returns {Promise<object[]>}
 */
export async function read(config = {}) {
  const dir = config.exportDir;
  if (!dir || !existsSync(dir) || !statSync(dir).isDirectory()) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const out = [];
  for (const f of files) {
    const arr = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
    if (!Array.isArray(arr)) throw new Error(`slack-export: ${f} must be a JSON array of messages`);
    for (const m of arr) {
      if (!m.ts) throw new Error(`slack-export: a message in ${f} is missing ts`);
      const body = m.text || '';
      const item = { id: `slack-export:${m.ts}`, source: 'slack', time: String(m.ts), from: m.user || m.username || '', channel: m.channel || '', body };
      const links = extractLinks(body);
      if (links.length) item.links = links;
      out.push(item);
    }
  }
  return out;
}
