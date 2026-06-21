#!/usr/bin/env node
// --forget <id>: the per-founder deletion path. This is the ONE place the
// read-never-write tool writes, by deleting, so it is the most careful path:
// it prints exactly what will go, requires --yes to actually remove anything,
// refuses to delete the committed demo founder (marginalia) without --force, is
// idempotent on a missing id, and never touches another founder's directory.
//
// usage: node bin/right-hand-forget.mjs <id> [--yes] [--force] [--founders-dir <path>]

import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { planForget } from '../lib/memory.mjs';

function parseArgs(argv) {
  const args = { id: null, yes: false, force: false, foundersDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--yes') args.yes = true;
    else if (a === '--force') args.force = true;
    else if (a === '--founders-dir') args.foundersDir = argv[++i];
    else if (!a.startsWith('--') && !args.id) args.id = a;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (!args.id) {
  console.error('usage: node bin/right-hand-forget.mjs <id> [--yes] [--force] [--founders-dir <path>]');
  process.exit(1);
}

const foundersDir = args.foundersDir || fileURLToPath(new URL('../founders', import.meta.url));
const plan = planForget(args.id, { foundersDir, force: args.force });

if (!plan.exists) {
  process.stdout.write(`Nothing to forget: no founder "${args.id}".\n`);
  process.exit(0);
}
if (!plan.allowed) {
  process.stderr.write(`Refused: ${plan.reason}\n`);
  process.exit(1);
}
if (!args.yes) {
  process.stdout.write(`Would remove ${plan.path}\nRe-run with --yes to confirm.\n`);
  process.exit(0);
}
rmSync(plan.path, { recursive: true, force: true });
process.stdout.write(`Removed founder "${args.id}" (${plan.path}).\n`);
