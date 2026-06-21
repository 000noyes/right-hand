// A pragmatic mbox parser, zero-dependency. Tier-1: real exported mail the user
// drops in locally, never fetched over a network.
//
// Honest scope (per the plan and the threat model): this handles the common
// case, split on `From ` separator lines, the usual headers, plain-text and
// quoted-printable bodies. FULL MIME multipart and attachment decoding are out
// of scope for v1: a multipart message is FLAGGED (item.flags includes
// 'multipart') and its body replaced with a visible note, never silently
// mangled and never dropped (the zero-drop guarantee holds).

const HEADER_MAP = { 'message-id': 'id', from: 'from', subject: 'subject', date: 'time' };

/**
 * Decode a quoted-printable string: `=XX` hex escapes and `=` soft line breaks.
 * @param {string} text
 * @returns {string}
 */
export function decodeQuotedPrintable(text) {
  return text
    .replace(/=\r?\n/g, '') // soft line break
    .replace(/=([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function splitMessages(raw) {
  const lines = raw.split(/\r?\n/);
  const messages = [];
  let current = null;
  let prev = null;
  for (const line of lines) {
    // An mbox separator is a `From ` line at the very start OR after a blank
    // line. A `From ` line inside a body (preceded by content) is NOT a
    // separator, so a message whose body says "From the desk of ..." is not
    // split. Standard `>From ` body-quoting is unescaped at body-join time.
    const isSeparator = /^From .+/.test(line) && (current === null || prev === '');
    if (isSeparator) {
      if (current) messages.push(current);
      current = []; // the `From ` envelope line itself is not a header
    } else if (current) {
      current.push(line);
    }
    prev = line;
  }
  if (current) messages.push(current);
  return messages;
}

function parseHeaders(headerLines) {
  const headers = {};
  let lastKey = null;
  for (const line of headerLines) {
    if (/^\s/.test(line) && lastKey) {
      // folded continuation
      headers[lastKey] += ' ' + line.trim();
      continue;
    }
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    headers[key] = line.slice(idx + 1).trim();
    lastKey = key;
  }
  return headers;
}

/**
 * Parse mbox bytes into NormalizedItem[] (source 'email').
 * @param {string} raw
 * @returns {object[]}
 */
export function parseMbox(raw) {
  if (!raw || !raw.trim()) return [];
  const messages = splitMessages(raw);
  const items = [];
  messages.forEach((msgLines, index) => {
    const blank = msgLines.findIndex((l) => l.trim() === '');
    const headerLines = blank === -1 ? msgLines : msgLines.slice(0, blank);
    const bodyLines = blank === -1 ? [] : msgLines.slice(blank + 1);
    const headers = parseHeaders(headerLines);

    const item = { source: 'email', time: '', body: '' };
    for (const [raw_key, mapped] of Object.entries(HEADER_MAP)) {
      if (headers[raw_key] !== undefined) item[mapped] = headers[raw_key];
    }
    if (item.id) item.id = item.id.replace(/^<|>$/g, '');
    if (!item.id) item.id = `mbox-${index + 1}`;

    // Unescape standard mbox `>From ` body quoting (strip one leading `>`).
    let body = bodyLines.map((l) => l.replace(/^>(>*From )/, '$1')).join('\n').trim();
    const contentType = (headers['content-type'] || '').toLowerCase();
    if (contentType.includes('multipart')) {
      item.flags = ['multipart'];
      item.body = '[multipart message; plain-text body not decoded by this pragmatic parser. Open the source to read it.]';
    } else {
      if ((headers['content-transfer-encoding'] || '').toLowerCase().includes('quoted-printable')) {
        body = decodeQuotedPrintable(body);
      }
      item.body = body;
    }
    items.push(item);
  });
  return items;
}
