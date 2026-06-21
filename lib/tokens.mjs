// Read-only OAuth token loading for Tier-3 connectors. Local-first: tokens live
// in a 0600 file under .tokens/ (gitignored), never committed, never embedded in
// code. The agent never creates a real token; the operator places one here and
// opts the connector in. This module only READS a token the operator provided.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Load a read-only token from .tokens/<name>.json.
 * @param {string} name connector id (e.g. 'gmail')
 * @param {{ tokensDir?: string }} [opts]
 * @returns {object} the parsed token object
 */
export function loadToken(name, opts = {}) {
  const dir = opts.tokensDir || fileURLToPath(new URL('../.tokens', import.meta.url));
  const path = `${dir}/${name}.json`;
  if (!existsSync(path)) {
    throw new Error(`tokens: no token at ${path}. Tier-3 is default OFF; the operator places a read-only token here (chmod 600) and opts the connector in. The agent never connects an account.`);
  }
  const mode = statSync(path).mode & 0o777;
  if (mode & 0o077) {
    process.stderr.write(`tokens: ${path} is mode ${mode.toString(8)}, not 0600. Tighten it: chmod 600 ${path}\n`);
  }
  return JSON.parse(readFileSync(path, 'utf8'));
}
