#!/usr/bin/env node
// Generate the self-hosted, accessible viz/ harness from committed brief JSON.
// Local-first: no CDN, no third-party fonts or scripts, readable with NO
// JavaScript (the SVGs carry their own text). Martini-glass framing: the finding
// leads, the funnel and small multiples are supporting. Charted-data honesty:
// every chart names its in-repo source and ships this regeneration path.
//
// usage: node bin/right-hand-viz.mjs [brief.json ...] [--out viz/index.html]
// The LAST brief is the funnel subject; ALL briefs form the history archive.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderFunnelSvg, renderHistorySvg, funnelData } from '../lib/render-svg.mjs';
import { assertNoDashes } from '../lib/text.mjs';

/**
 * Build the harness HTML. Pure (no fs), so it is testable.
 * @param {object} funnelBrief the brief the funnel is drawn from
 * @param {object[]} briefs the archive for the small multiples
 * @param {{sources: string[]}} meta
 * @returns {string} html
 */
export function buildVizHtml(funnelBrief, briefs, meta = { sources: [] }) {
  const d = funnelData(funnelBrief);
  const funnel = renderFunnelSvg(funnelBrief);
  const history = renderHistorySvg(briefs);
  const sourceNote = meta.sources.length
    ? `Source data: ${meta.sources.join(', ')} (committed, synthetic). Regenerate: node bin/right-hand-viz.mjs`
    : 'Regenerate: node bin/right-hand-viz.mjs';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>right-hand: the brief, charted</title>
<style>
  :root {
    --bg: #ffffff; --fg: #1a1a1a; --muted: #595959; --accent: #1f6f3f;
    --rule: #cfcfcf; --maxw: 760px;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #14110e; --fg: #f2efe9; --muted: #b9b2a7; --accent: #6fcf97; --rule: #3a352e; }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--fg);
    font-family: Georgia, "Iowan Old Style", "Times New Roman", serif;
    line-height: 1.55; font-size: 18px;
  }
  main { max-width: var(--maxw); margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  h1 { font-size: 1.9rem; margin: 0 0 .25rem; }
  .finding { font-size: 1.25rem; color: var(--fg); margin: 0 0 2rem; }
  figure { margin: 2.5rem 0; }
  figure svg { max-width: 100%; height: auto; display: block; }
  figcaption { color: var(--muted); font-size: .9rem; margin-top: .5rem; }
  a.skip {
    position: absolute; left: -999px; top: 0; background: var(--accent); color: #fff;
    padding: .5rem .75rem; border-radius: 4px;
  }
  a.skip:focus { left: .5rem; top: .5rem; }
  a { color: var(--accent); }
  :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  @media print {
    body { background: #fff; color: #000; font-size: 12pt; }
    a.skip { display: none; }
  }
</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<main id="main">
  <h1>The brief, charted</h1>
  <p class="finding">${esc(d.finding)} The point of the morning brief is the few that need you; the rest is handled and auditable.</p>

  <figure>
    ${funnel}
    <figcaption>The triage funnel, off the brief's own committed numbers. ${esc(sourceNote)}</figcaption>
  </figure>

  <figure>
    ${history}
    <figcaption>Brief history as small multiples on a shared scale; the need-you bar trends down as memory learns the founder. ${esc(sourceNote)}</figcaption>
  </figure>
</main>
</body>
</html>
`;
  return assertNoDashes(html, 'viz harness');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// CLI
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let out = fileURLToPath(new URL('../viz/index.html', import.meta.url));
  const briefPaths = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out') out = args[++i];
    else briefPaths.push(args[i]);
  }
  const paths = briefPaths.length
    ? briefPaths
    : [
        fileURLToPath(new URL('../briefs/sample.brief.json', import.meta.url)),
        fileURLToPath(new URL('../briefs/sample-after-learn.brief.json', import.meta.url)),
      ];
  const briefs = paths.map((p) => JSON.parse(readFileSync(p, 'utf8')));
  const sources = paths.map((p) => p.split('/').slice(-2).join('/'));
  const html = buildVizHtml(briefs.at(-1), briefs, { sources });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  process.stdout.write(`Wrote ${out}\n`);
}
