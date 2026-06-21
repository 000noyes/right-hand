// Tier 3 connector: Google Calendar, read-only REST over fetch. Same shape as
// the Gmail reference and the same F4 conformance kit. Default OFF, never
// connected by the agent, read-only scope only, GET requests only, fetch
// injectable for fixture tests.

import { loadToken } from '../lib/tokens.mjs';

const API = 'https://www.googleapis.com/calendar/v3/calendars';

export const meta = {
  id: 'calendar',
  tier: 3,
  default: false,
  scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
  description: 'Google Calendar, read-only REST over fetch. Default OFF; the operator connects the account.',
};

/**
 * @param {{ token?: string, fetch?: Function, calendarId?: string, maxResults?: number }} [config]
 * @returns {Promise<object[]>}
 */
export async function read(config = {}) {
  // Default OFF: injected token (tests) or the operator's 0600 token store.
  const token = config.token || loadToken('calendar', { tokensDir: config.tokensDir });
  const doFetch = config.fetch || globalThis.fetch;
  const cal = config.calendarId || 'primary';
  const max = config.maxResults || 25;
  const url = `${API}/${encodeURIComponent(cal)}/events?maxResults=${max}&singleEvents=true&orderBy=startTime`;
  const res = await doFetch(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`calendar: request failed (${res.status})`);
  const data = await res.json();
  return (data.items || []).map((e) => ({
    id: `calendar:${e.id}`,
    source: 'calendar',
    time: (e.start && (e.start.dateTime || e.start.date)) || '',
    title: e.summary || '',
    body: e.description || '',
  }));
}
