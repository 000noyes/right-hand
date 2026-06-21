// The daily-cadence runner, run in the real shell: it ingests the default
// (synthetic) connector to a brief items file and explicitly never sends.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('../bin/right-hand-daily.sh', import.meta.url));

test('the runner ingests the synthetic stream to an items file and never sends', () => {
  const root = mkdtempSync(`${tmpdir()}/rh-daily-`);
  const out = `${root}/2026-06-20.items.json`;
  try {
    const stdout = execFileSync('bash', [runner, '2026-06-20', out], { encoding: 'utf8' });
    assert.match(stdout, /never sends or acts/);
    const items = JSON.parse(readFileSync(out, 'utf8'));
    assert.equal(items.length, 36); // synthetic default
    assert.ok(items.every((i) => i.id && i.source));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
