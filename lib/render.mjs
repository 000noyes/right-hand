// Pure render: a brief JSON (conforming to brief.schema.json) to markdown.
//
// The model does the judgment (what needs you, what to say). This function does
// only the formatting, deterministically, so the formatting is testable and the
// two concerns stay separate. No dependencies. No em or en dashes, ever.

import { fileURLToPath } from 'node:url';

const SOURCE_LABEL = { slack: 'Slack', email: 'Email', task: 'Task' };
const DISPOSITION_ORDER = ['handled', 'deferred', 'filed'];
const DISPOSITION_LABEL = { handled: 'Handled', deferred: 'Deferred', filed: 'Filed' };

function sourceTag(source) {
  return SOURCE_LABEL[source] || source;
}

/**
 * @param {object} brief a brief object conforming to brief.schema.json
 * @returns {string} markdown
 */
export function renderBrief(brief) {
  const needs = Array.isArray(brief.needs_you) ? brief.needs_you : [];
  const ledger = Array.isArray(brief.ledger) ? brief.ledger : [];
  const lines = [];

  lines.push(`# The brief, ${brief.date}`);
  lines.push('');
  lines.push(
    `${brief.stream_count} items came in. ${needs.length} need you. ` +
      `${ledger.length} handled, deferred, or filed.`
  );
  lines.push('');
  lines.push('## What needs you');
  lines.push('');

  needs.forEach((item, i) => {
    lines.push(`### ${i + 1}. ${item.title}`);
    lines.push(`*${sourceTag(item.source)}*`);
    lines.push('');
    lines.push(`**Why you:** ${item.why_you}`);
    lines.push('');
    lines.push('**Context:**');
    (item.context || []).forEach((c) => lines.push(`- ${c}`));
    lines.push('');
    lines.push(`**Recommended call:** ${item.recommended_call}`);
    lines.push('');
  });

  lines.push('## The ledger');
  lines.push('');
  lines.push(`The other ${ledger.length} items, handled so you can trust the buffer without living in it.`);
  lines.push('');

  for (const disposition of DISPOSITION_ORDER) {
    const group = ledger.filter((x) => x.disposition === disposition);
    if (group.length === 0) continue;
    lines.push(`### ${DISPOSITION_LABEL[disposition]} (${group.length})`);
    lines.push('');
    for (const item of group) {
      lines.push(`- **${item.title}** (${sourceTag(item.source)}). ${item.reason}`);
    }
    lines.push('');
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

// CLI: node lib/render.mjs path/to/x.brief.json [> out.md]
// Reads the JSON, prints the markdown to stdout. fileURLToPath handles paths
// with spaces (import.meta.url percent-encodes them, argv[1] does not).
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) {
    console.error('usage: node lib/render.mjs <brief.json>');
    process.exit(1);
  }
  const { readFileSync } = await import('node:fs');
  const brief = JSON.parse(readFileSync(path, 'utf8'));
  process.stdout.write(renderBrief(brief));
}
