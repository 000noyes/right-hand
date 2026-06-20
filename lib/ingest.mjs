// Ingestion: turn a source's raw bytes into NormalizedItem[]. Pure and tested.
//
// This is the "automate the ingestion layer, not generation" idea made literal:
// ingestion is a deterministic, tested function, not the model eyeballing prose.
// No dependencies. The judgment (what needs you) stays in the model; this only
// normalizes the stream into one item shape so every connector and renderer
// downstream sees the same contract.
//
// The NormalizedItem shape (all fields beyond id/source/time/body are optional):
//   { id, source, time, body, from?, title?, subject?, channel?,
//     thread?, links?, entities? }

import { fileURLToPath } from 'node:url';

// Frontmatter keys we lift onto the normalized item. Unknown keys are ignored.
const KNOWN_KEYS = new Set(['id', 'source', 'from', 'title', 'subject', 'channel', 'time']);

// A bare http(s) url, stopping before trailing sentence punctuation.
const URL_RE = /\bhttps?:\/\/[^\s)<>"']+[^\s)<>"'.,;:!?]/g;

/**
 * Pull urls/doc refs out of a body. Returns [] when there are none.
 * @param {string} body
 * @returns {string[]}
 */
export function extractLinks(body) {
  if (!body) return [];
  const found = body.match(URL_RE);
  return found ? [...found] : [];
}

function stripQuotes(value) {
  const v = value.trim();
  if (v.length >= 2 && ((v[0] === '"' && v.at(-1) === '"') || (v[0] === "'" && v.at(-1) === "'"))) {
    return v.slice(1, -1);
  }
  return v;
}

function parseFrontmatter(block) {
  const fm = {};
  for (const line of block.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(':');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = stripQuotes(trimmed.slice(idx + 1));
    fm[key] = value;
  }
  return fm;
}

/**
 * Parse one source file's content (the `---`-delimited frontmatter-block format
 * the demo and Tier-1 markdown exports use) into NormalizedItem[].
 *
 * The format: an optional title preamble, then repeated blocks of
 *   `---` <frontmatter> `---` <body>
 * Bodies never contain a line that is exactly `---`.
 *
 * A block missing an `id` FAILS LOUD (throws), never silently dropped: the
 * zero-drop guarantee starts here.
 *
 * @param {string} raw
 * @returns {object[]} NormalizedItem[]
 */
export function parseSource(raw) {
  if (!raw || !raw.trim()) return [];
  // Split on lines that are exactly `---`. segments[0] is the preamble (title);
  // thereafter they pair up as (frontmatter, body).
  const segments = raw.split(/^---[ \t]*$/m);
  if (segments.length < 3) return []; // no complete block
  const items = [];
  for (let i = 1; i + 1 < segments.length; i += 2) {
    const fm = parseFrontmatter(segments[i]);
    const body = segments[i + 1].trim();
    if (!fm.id) {
      throw new Error(`ingest: a block is missing an id (near "${body.slice(0, 40)}")`);
    }
    if (!fm.source) {
      throw new Error(`ingest: block ${fm.id} is missing a source`);
    }
    const item = { id: fm.id, source: fm.source, time: fm.time || '', body };
    for (const key of KNOWN_KEYS) {
      if (key === 'id' || key === 'source' || key === 'time') continue;
      if (fm[key] !== undefined) item[key] = fm[key];
    }
    const links = extractLinks(body);
    if (links.length) item.links = links;
    items.push(item);
  }
  return items;
}

// CLI: node lib/ingest.mjs <source.md> prints the normalized items as JSON.
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) {
    console.error('usage: node lib/ingest.mjs <source.md>');
    process.exit(1);
  }
  const { readFileSync } = await import('node:fs');
  const items = parseSource(readFileSync(path, 'utf8'));
  process.stdout.write(JSON.stringify(items, null, 2) + '\n');
}
