// Integration test for the --forget deletion path, run in the real Node runtime
// (spawned CLI), since this is the one place the tool writes by deleting.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/right-hand-forget.mjs', import.meta.url));

function makeFounders() {
  const root = mkdtempSync(`${tmpdir()}/rh-forget-`);
  const foundersDir = `${root}/founders`;
  for (const id of ['victim', 'keeper', 'marginalia']) {
    mkdirSync(`${foundersDir}/${id}`, { recursive: true });
    writeFileSync(`${foundersDir}/${id}/rules.md`, `### rule: ${id}-rule\n- type: disposition\n`);
  }
  return { root, foundersDir };
}

test('--forget --yes removes the target founder and leaves the others untouched', () => {
  const { root, foundersDir } = makeFounders();
  try {
    const out = execFileSync('node', [cli, 'victim', '--yes', '--founders-dir', foundersDir], { encoding: 'utf8' });
    assert.match(out, /Removed founder "victim"/);
    assert.equal(existsSync(`${foundersDir}/victim`), false);
    assert.equal(existsSync(`${foundersDir}/keeper`), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--forget without --yes is a dry run (nothing deleted)', () => {
  const { root, foundersDir } = makeFounders();
  try {
    const out = execFileSync('node', [cli, 'keeper', '--founders-dir', foundersDir], { encoding: 'utf8' });
    assert.match(out, /Would remove/);
    assert.equal(existsSync(`${foundersDir}/keeper`), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--forget refuses the demo founder without --force', () => {
  const { root, foundersDir } = makeFounders();
  try {
    assert.throws(
      () => execFileSync('node', [cli, 'marginalia', '--yes', '--founders-dir', foundersDir], { encoding: 'utf8', stdio: 'pipe' }),
      /Refused/
    );
    assert.equal(existsSync(`${foundersDir}/marginalia`), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('--forget on a missing id is idempotent (nothing to forget)', () => {
  const { root, foundersDir } = makeFounders();
  try {
    const out = execFileSync('node', [cli, 'ghost', '--yes', '--founders-dir', foundersDir], { encoding: 'utf8' });
    assert.match(out, /Nothing to forget/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
