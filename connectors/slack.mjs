// Tier 3 connector: Slack, read-only Web API over fetch. Built to the same shape
// as the Gmail reference and the same F4 conformance kit. Default OFF, never
// connected by the agent, read-only scopes only, GET requests only, fetch
// injectable for fixture tests.

import { loadToken } from '../lib/tokens.mjs';

const API = 'https://slack.com/api/conversations.history';

export const meta = {
  id: 'slack',
  tier: 3,
  default: false,
  scopes: ['channels:history', 'channels:read'],
  description: 'Slack, read-only Web API over fetch. Default OFF; the operator connects the account.',
};

/**
 * @param {{ token?: string, fetch?: Function, channel?: string, limit?: number }} [config]
 * @returns {Promise<object[]>}
 */
export async function read(config = {}) {
  // Default OFF: injected token (tests) or the operator's 0600 token store.
  const token = config.token || loadToken('slack', { tokensDir: config.tokensDir });
  const doFetch = config.fetch || globalThis.fetch;
  const channel = config.channel || '';
  const limit = config.limit || 50;
  const url = `${API}?channel=${encodeURIComponent(channel)}&limit=${limit}`;
  const res = await doFetch(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`slack: request failed (${res.status})`);
  const data = await res.json();
  if (!data.ok) throw new Error(`slack: API error (${data.error || 'unknown'})`);
  return (data.messages || []).map((m) => ({
    id: `slack:${m.ts}`,
    source: 'slack',
    time: String(m.ts),
    from: m.user || '',
    channel,
    body: m.text || '',
  }));
}
