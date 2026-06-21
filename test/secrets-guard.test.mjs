// secrets-guard, run in the real shell: it refuses a token-shaped string or a
// real-data path, and passes a clean file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadToken } from '../lib/tokens.mjs';

const guard = fileURLToPath(new URL('../bin/secrets-guard.sh', import.meta.url));

function runGuard(args) {
  try {
    execFileSync('bash', [guard, ...args], { encoding: 'utf8', stdio: 'pipe' });
    return 0;
  } catch (e) {
    return e.status || 1;
  }
}

test('a clean file passes', () => {
  const root = mkdtempSync(`${tmpdir()}/rh-guard-`);
  try {
    const f = `${root}/clean.md`;
    writeFileSync(f, 'just some ordinary notes, nothing secret here.\n');
    assert.equal(runGuard([f]), 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a token-shaped string is refused', () => {
  const root = mkdtempSync(`${tmpdir()}/rh-guard-`);
  try {
    const f = `${root}/leak.txt`;
    // Build the token by concatenation so this SOURCE file carries no literal
    // that would trip the guard (and block committing this very test); the
    // temp file written at runtime is the real, full token-shaped string.
    const fakeToken = 'ghp_' + 'a1b2c3d4e5f6g7h8i9j0klmnop';
    writeFileSync(f, `token: ${fakeToken}\n`);
    assert.equal(runGuard([f]), 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a real-data path is refused even if the file is clean', () => {
  // config.json matches the blocked-path pattern regardless of contents
  assert.equal(runGuard(['config.json']), 1);
  assert.equal(runGuard(['some/dir/foo.token']), 1);
});

test('loadToken throws when the token is absent (Tier-3 default OFF)', () => {
  const root = mkdtempSync(`${tmpdir()}/rh-tok-`);
  try {
    assert.throws(() => loadToken('gmail', { tokensDir: root }), /no token|default OFF/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('loadToken reads a token the operator placed', () => {
  const root = mkdtempSync(`${tmpdir()}/rh-tok-`);
  try {
    writeFileSync(`${root}/gmail.json`, JSON.stringify({ access_token: 'placeholder' }));
    const t = loadToken('gmail', { tokensDir: root });
    assert.equal(t.access_token, 'placeholder');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
