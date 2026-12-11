import { describe, expect, it, vi } from 'vitest';
import { calendarFeedResponse, feedToken } from './calendar-feed';
import * as route from '../app/calendar/[file]/route';

const API = 'https://api.test/api/v1';
// The API mints 24 random bytes as base64url: 32 characters.
const TOKEN = 'q3Zr-8bK1tYw_0LmN5xQeVc2Hd7JfGpA';
const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Wedding by Lockwood//Calendar//EN',
  'X-WR-CALNAME:Wedding: Amina & Juma',
  'BEGIN:VEVENT',
  'UID:wedding-6ad84aa8982b6f3e0ee049cb@wedding.co.tz',
  'DTSTART;VALUE=DATE:20261220',
  'DTEND;VALUE=DATE:20261221',
  'SUMMARY:Wedding of Amina & Juma',
  'END:VEVENT',
  'END:VCALENDAR',
  '',
].join('\r\n');

type Answer = { status: number; body?: string } | 'throw';

/** A stand-in API: `answer` for the one feed it knows, 404 for any other. */
function api(answer: Answer = { status: 200, body: ICS }) {
  return vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    if (answer === 'throw') throw new Error('connect ECONNREFUSED');
    if (String(input) !== `${API}/calendar/${TOKEN}.ics`) return new Response('Not found', { status: 404 });
    return new Response(answer.body ?? '', {
      status: answer.status,
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=300' },
    });
  });
}

describe('feedToken', () => {
  it('reads the token out of <token>.ics', () => {
    expect(feedToken(`${TOKEN}.ics`)).toBe(TOKEN);
  });

  it('refuses anything that is not a token and .ics', () => {
    for (const file of [TOKEN, `${TOKEN}.txt`, '.ics', 'short.ics', `${TOKEN}/x.ics`, `../${TOKEN}.ics`, `${TOKEN}?.ics`, `${'a'.repeat(200)}.ics`]) {
      expect(feedToken(file)).toBeNull();
    }
  });
});

describe('/calendar/<token>.ics', () => {
  it('serves the feed from this site as a calendar file, the API address nowhere in it', async () => {
    const fetchImpl = api();
    const res = await calendarFeedResponse(`${TOKEN}.ics`, API, fetchImpl);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('private, max-age=300');
    expect(res.headers.get('location')).toBeNull();
    expect(await res.text()).toBe(ICS);
    // Asked of the API afresh each time, so a reset link stops at once.
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(`${API}/calendar/${TOKEN}.ics`);
    expect(fetchImpl.mock.calls[0]?.[1]).toMatchObject({ cache: 'no-store' });
  });

  it('is a plain 404 for a wrong or reset token', async () => {
    const other = 'Zz9Zz9Zz9Zz9Zz9Zz9Zz9Zz9Zz9Zz9Zz';
    const res = await calendarFeedResponse(`${other}.ics`, API, api());
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.text()).not.toContain('BEGIN:VCALENDAR');
  });

  it('is a 404 without asking the API when the path is not a feed address', async () => {
    const fetchImpl = api();
    for (const file of ['nope', 'nope.ics', `${TOKEN}.txt`, `..%2F${TOKEN}.ics`]) {
      expect((await calendarFeedResponse(file, API, fetchImpl)).status).toBe(404);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('says try again later, and never redirects to the API, when the API cannot answer', async () => {
    for (const answer of [{ status: 500 }, { status: 429 }, { status: 502 }, 'throw'] as const) {
      const res = await calendarFeedResponse(`${TOKEN}.ics`, API, api(answer));
      expect(res.status).toBe(503);
      expect(res.headers.get('retry-after')).toBe('300');
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('location')).toBeNull();
      expect(await res.text()).not.toContain('api.test');
    }
  });

  it('does not pass on an answer that is not a calendar', async () => {
    const res = await calendarFeedResponse(`${TOKEN}.ics`, API, api({ status: 200, body: '<html>maintenance</html>' }));
    expect(res.status).toBe(503);
  });

  it('is a route that runs on every request', () => {
    expect(typeof route.GET).toBe('function');
    expect(route.dynamic).toBe('force-dynamic');
    expect(route.runtime).toBe('nodejs');
  });
});
