// Shared text helpers, imported by BOTH lib/render.mjs and lib/render-svg.mjs so
// the source-label map and the no-em/en-dash guard live in exactly one place.
// No dependencies.

export const SOURCE_LABEL = { slack: 'Slack', email: 'Email', task: 'Task', calendar: 'Calendar' };

/** Human label for a source, falling back to the raw value. */
export function sourceTag(source) {
  return SOURCE_LABEL[source] || source;
}

// Match em dash (U+2014) and en dash (U+2013) without putting either literal in
// this file.
const DASH_RE = new RegExp('[\\u2014\\u2013]');

/** True if the string contains an em or en dash. */
export function containsDash(str) {
  return DASH_RE.test(String(str));
}

/**
 * Throw if a rendered string contains an em or en dash. The last guard before a
 * surface ships; invariant 9 says these never appear on a rendered surface.
 * @param {string} str
 * @param {string} [where]
 * @returns {string} the string unchanged, for chaining
 */
export function assertNoDashes(str, where = 'output') {
  if (containsDash(str)) throw new Error(`${where}: contains an em or en dash (invariant 9)`);
  return str;
}

/** Escape &, <, > for safe inclusion in XML/SVG/HTML text. Shared by the renderers. */
export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
