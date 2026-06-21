// Tier 3 connector: Gmail, read-only REST over fetch. THE reference connector,
// built deeply so the seam is proven once; Slack and Calendar follow the same
// shape and pass the same F4 conformance kit.
//
// DEFAULT OFF and NEVER connected by the agent. It requires a read-only token
// the OPERATOR provides (config.token), requests ONLY the gmail.readonly scope,
// and makes GET requests only. fetch is injectable (config.fetch) so the
// connector is exercised against recorded fixtures in tests and never touches a
// real account in this workstream. Connecting an account is the operator's
// outward, account-bound action (a STOP gate).

import { loadToken } from '../lib/tokens.mjs';

const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';

export const meta = {
  id: 'gmail',
  tier: 3,
  default: false,
  scopes: ['https://www.googleapis.com/auth/gmail.readonly'],
  description: 'Gmail, read-only REST over fetch. Default OFF; the operator connects the account.',
};

function headerMap(headers = []) {
  const m = {};
  for (const h of headers) m[h.name] = h.value;
  return m;
}

/**
 * @param {{ token?: string, fetch?: Function, maxResults?: number }} [config]
 * @returns {Promise<object[]>}
 */
export async function read(config = {}) {
  // Default OFF: use an injected token (tests/fixtures) or load the operator's
  // read-only token from the 0600 store. loadToken throws a default-OFF error if
  // none is present, so the connector never silently connects.
  const token = config.token || loadToken('gmail', { tokensDir: config.tokensDir });
  const doFetch = config.fetch || globalThis.fetch;
  const max = config.maxResults || 25;
  const auth = { Authorization: `Bearer ${token}` };

  const listRes = await doFetch(`${API}?maxResults=${max}`, { method: 'GET', headers: auth });
  if (!listRes.ok) throw new Error(`gmail: list request failed (${listRes.status})`);
  const { messages = [] } = await listRes.json();

  const out = [];
  for (const m of messages) {
    const url = `${API}/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`;
    const res = await doFetch(url, { method: 'GET', headers: auth });
    if (!res.ok) throw new Error(`gmail: message ${m.id} request failed (${res.status})`);
    const msg = await res.json();
    const h = headerMap(msg.payload && msg.payload.headers);
    out.push({ id: `gmail:${m.id}`, source: 'email', time: h.Date || '', from: h.From || '', subject: h.Subject || '', body: msg.snippet || '' });
  }
  return out;
}
