// Pure render: a brief JSON (conforming to brief.schema.json) to markdown.
//
// The model does the judgment (what needs you, and what to say, in spoken
// prose). This function does only the formatting, deterministically, so the two
// concerns stay separate and the formatting is testable. The brief is a spoken
// artifact: a 10-minute morning walk-through you could read aloud, so the
// markdown is prose, not labelled fields, and the ledger the founder never needs
// is folded into a collapsed section. No dependencies. No em or en dashes, ever.

import { fileURLToPath } from 'node:url';
import { sourceTag } from './text.mjs';

const DISPOSITION_ORDER = ['handled', 'deferred', 'filed'];
const DISPOSITION_LABEL = { handled: 'Handled', deferred: 'Deferred', filed: 'Filed' };
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Format an ISO date (YYYY-MM-DD) as "June 19, 2026", parsed part-by-part so
// there is no timezone shift. Falls back to the raw string if it does not match.
function longDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

/**
 * @param {object} brief a brief object conforming to brief.schema.json
 * @returns {string} markdown
 */
export function renderBrief(brief) {
  const needs = Array.isArray(brief.needs_you) ? brief.needs_you : [];
  const ledger = Array.isArray(brief.ledger) ? brief.ledger : [];
  const lines = [];

  // The open: answer-first, the way you would start the walk-through out loud.
  lines.push(`# Your brief for ${longDate(brief.date)}`);
  lines.push('');
  if (needs.length === 0) {
    lines.push(
      `${brief.stream_count} items came in, and none of them need you today. ` +
        `All ${ledger.length} are handled, deferred, or filed, folded in below if you want to check.`
    );
  } else {
    lines.push(
      `${brief.stream_count} items came in. ${needs.length} need you, and I will take them ` +
        `most pressing first. The other ${ledger.length} are already handled, deferred, or filed; ` +
        `they are folded in at the end if you want them, but you do not need to look.`
    );
  }
  lines.push('');

  // Each item: the spoken headline, the walkthrough prose, then the call.
  needs.forEach((item, i) => {
    lines.push(`## ${i + 1}. ${item.title}`);
    lines.push('');
    lines.push(item.walkthrough);
    lines.push('');
    lines.push(`**My call.** ${item.recommended_call}`);
    lines.push('');
  });

  // The rest: one spoken line, then the full ledger folded away. The founder
  // never has to read it; it is here only so the buffer stays auditable.
  const groups = DISPOSITION_ORDER
    .map((d) => [d, ledger.filter((x) => x.disposition === d)])
    .filter(([, g]) => g.length > 0);

  lines.push('## The rest, already handled');
  lines.push('');
  if (ledger.length > 0) {
    const phrase = groups.map(([d, g]) => `${g.length} ${d}`).join(', ');
    lines.push(
      `The other ${ledger.length} are done, ${phrase}, each with a one-line reason. ` +
        `You do not need them; they are folded away so you can audit the buffer, not live in it.`
    );
    lines.push('');
    lines.push('<details>');
    lines.push(`<summary>Show the ${ledger.length}</summary>`);
    lines.push('');
    for (const [disposition, group] of groups) {
      lines.push(`**${DISPOSITION_LABEL[disposition]} (${group.length})**`);
      lines.push('');
      for (const item of group) {
        lines.push(`- **${item.title}** (${sourceTag(item.source)}). ${item.reason}`);
      }
      lines.push('');
    }
    lines.push('</details>');
    lines.push('');
  } else {
    lines.push('Nothing else came in.');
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
