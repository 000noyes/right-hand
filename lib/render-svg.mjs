// Pure SVG renderers, built ONLY from a brief's own committed numbers. No
// dependencies, no em or en dashes. Form is an argument: the funnel and the
// small multiples make the triage and the compounding legible, off real data.
//
// Charted-data honesty (hard gate): every number plotted must be present in or
// derivable from the source brief. funnelData refuses a brief whose stages do
// not reconcile (F1); assertCharted refuses any value not in the brief's
// derivable set. Coordinates are computed from the counts, never placed by eye.

import { fileURLToPath } from 'node:url';
import { assertNoDashes } from './text.mjs';

// AA-contrast tokens (text >= 4.5:1 on white, graphical fills >= 3:1).
const COLOR = { text: '#1a1a1a', bg: '#ffffff', accent: '#1f6f3f', muted: '#595959', grid: '#cfcfcf' };

function dispositionCounts(ledger) {
  const c = { handled: 0, deferred: 0, filed: 0 };
  for (const item of ledger || []) if (c[item.disposition] !== undefined) c[item.disposition]++;
  return c;
}

/**
 * Derive the funnel's numbers from the brief, refusing a brief whose counts do
 * not reconcile (you cannot draw an honest funnel from numbers that do not add
 * up). All returned numbers are present in or derived from the brief.
 */
export function funnelData(brief) {
  const streamCount = brief.stream_count;
  const needsCount = (brief.needs_you || []).length;
  const ledgerCount = (brief.ledger || []).length;
  if (needsCount + ledgerCount !== streamCount) {
    throw new Error(`charted-data honesty: ${needsCount} + ${ledgerCount} does not reconcile to stream_count ${streamCount}; refusing to draw`);
  }
  const { handled, deferred, filed } = dispositionCounts(brief.ledger);
  return {
    streamCount,
    needsCount,
    ledgerCount,
    handled,
    deferred,
    filed,
    finding: `${streamCount} came in, ${needsCount} need you.`,
  };
}

function chartedSet(brief) {
  const d = funnelData(brief);
  return new Set([d.streamCount, d.needsCount, d.ledgerCount, d.handled, d.deferred, d.filed]);
}

/**
 * Refuse to plot any value not present in/derivable from the source brief.
 * @param {number} value
 * @param {object} brief
 * @returns {number} the value, if it is honest
 */
export function assertCharted(value, brief) {
  if (!chartedSet(brief).has(value)) {
    throw new Error(`charted-data honesty: ${value} is not a number present in the source brief`);
  }
  return value;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * A triage funnel as hand-authored inline SVG. Three real stages from the
 * brief's own counts: stream_count -> needs_you -> the ledger dispositions.
 * The headline states the FINDING, not an axis label. Direct labels, no legend.
 * @param {object} brief
 * @returns {string} svg
 */
export function renderFunnelSvg(brief) {
  const d = funnelData(brief);
  const W = 640;
  const barX = 170;
  const maxBarW = 440;
  const rowH = 54;
  const top = 70;
  const scale = (n) => (d.streamCount === 0 ? 0 : (assertCharted(n, brief) / d.streamCount) * maxBarW);

  const rows = [
    { label: 'Came in', count: d.streamCount, color: COLOR.muted },
    { label: 'Need you', count: d.needsCount, color: COLOR.accent },
    { label: 'Handled, deferred, filed', count: d.ledgerCount, color: COLOR.grid },
  ];
  const H = top + rows.length * rowH + 50;

  const bars = rows
    .map((r, i) => {
      const y = top + i * rowH;
      const w = Math.max(2, scale(r.count));
      const labelColor = r.color === COLOR.grid ? COLOR.text : '#ffffff';
      return [
        `<text x="${barX - 12}" y="${y + 24}" text-anchor="end" font-size="15" fill="${COLOR.text}">${esc(r.label)}</text>`,
        `<rect x="${barX}" y="${y}" width="${w.toFixed(1)}" height="36" rx="4" fill="${r.color}"/>`,
        `<text x="${barX + 10}" y="${y + 24}" font-size="15" font-weight="600" fill="${labelColor}">${r.count}</text>`,
      ].join('\n  ');
    })
    .join('\n  ');

  const sub = `Of the ledger: ${d.handled} handled, ${d.deferred} deferred, ${d.filed} filed.`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="rh-funnel-title rh-funnel-desc">
  <title id="rh-funnel-title">Triage funnel: ${esc(d.finding)}</title>
  <desc id="rh-funnel-desc">${esc(d.finding)} ${esc(sub)}</desc>
  <rect x="0" y="0" width="${W}" height="${H}" fill="${COLOR.bg}"/>
  <text x="${barX - 12}" y="36" text-anchor="end" font-size="20" font-weight="700" fill="${COLOR.text}">The brief, ${esc(brief.date)}</text>
  <text x="${barX}" y="36" font-size="16" fill="${COLOR.muted}">${esc(d.finding)}</text>
  ${bars}
  <text x="${barX - 12}" y="${H - 20}" text-anchor="end" font-size="13" fill="${COLOR.muted}">${esc(sub)}</text>
</svg>
`;
  return assertNoDashes(svg, 'renderFunnelSvg');
}

/** Derive the per-day series from an archive of briefs (only brief numbers). */
export function historyData(briefs) {
  return (briefs || []).map((b) => ({
    date: b.date,
    streamCount: b.stream_count,
    needsCount: (b.needs_you || []).length,
  }));
}

/**
 * Small multiples: one tiny panel per day across the brief archive, SHARED
 * scales, only the data varying. Static panels (not animation) are the
 * accuracy-correct way to show the learn loop compounding: needs_you trends down
 * as memory learns the founder.
 * @param {object[]} briefs
 * @returns {string} svg
 */
export function renderHistorySvg(briefs) {
  const data = historyData(briefs);
  const panelW = 130;
  const panelH = 150;
  const pad = 24;
  const W = Math.max(panelW + pad * 2, pad * 2 + data.length * panelW);
  const H = panelH + 70;
  const yMax = Math.max(1, ...data.map((d) => d.streamCount));
  const plotH = 100;
  const baseY = 40 + plotH;

  const panels = data
    .map((d, i) => {
      const x = pad + i * panelW;
      const streamH = (d.streamCount / yMax) * plotH;
      const needsH = (d.needsCount / yMax) * plotH;
      return `
  <g transform="translate(${x},0)">
    <rect x="20" y="${baseY - streamH}" width="34" height="${streamH.toFixed(1)}" fill="${COLOR.grid}"/>
    <rect x="58" y="${baseY - needsH}" width="34" height="${needsH.toFixed(1)}" fill="${COLOR.accent}"/>
    <text x="37" y="${baseY - streamH - 6}" text-anchor="middle" font-size="13" fill="${COLOR.text}">${d.streamCount}</text>
    <text x="75" y="${baseY - needsH - 6}" text-anchor="middle" font-size="13" font-weight="600" fill="${COLOR.text}">${d.needsCount}</text>
    <text x="56" y="${baseY + 18}" text-anchor="middle" font-size="11" fill="${COLOR.muted}">${esc(d.date)}</text>
  </g>`;
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="rh-hist-title rh-hist-desc">
  <title id="rh-hist-title">Brief history: came in (gray) and need you (green) per day</title>
  <desc id="rh-hist-desc">Small multiples on a shared scale. The need-you bar trends down as memory learns the founder.</desc>
  <rect x="0" y="0" width="${W}" height="${H}" fill="${COLOR.bg}"/>
  <text x="${pad}" y="26" font-size="16" font-weight="700" fill="${COLOR.text}">What came in, and what needed you</text>${panels}
</svg>
`;
  return assertNoDashes(svg, 'renderHistorySvg');
}

// CLI: node lib/render-svg.mjs <brief.json> prints the funnel SVG to stdout.
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) {
    console.error('usage: node lib/render-svg.mjs <brief.json>');
    process.exit(1);
  }
  const { readFileSync } = await import('node:fs');
  process.stdout.write(renderFunnelSvg(JSON.parse(readFileSync(path, 'utf8'))));
}
