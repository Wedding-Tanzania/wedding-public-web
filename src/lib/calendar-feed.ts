/**
 * wedding.co.tz/calendar/<token>.ics: a couple's calendar subscription (the
 * wedding day, committee meetings, milestones and tasks with a due date).
 * This is the address Settings > Calendar shows, copies and hands to Google
 * Calendar, so it is on the site's own name and the API's never shows.
 *
 * Proxied, never redirected: a calendar that follows a redirect remembers
 * where it landed, and the API's address would be back in front of people.
 * The token is the whole secret and the API is the only one who knows it, so
 * every request asks the API afresh: a link the couple resets stops here at
 * once, exactly as it does on the API's own address.
 *
 * robots.ts must keep allowing /calendar/: Google Calendar's fetcher obeys
 * robots.txt, and a disallow there would stop every Google subscription.
 */
import { apiBase } from './short-links';

type Fetch = typeof fetch;

/**
 * The API mints 24 random bytes as base64url (32 characters). Anything that
 * is not base64url of a believable length is not asked of the API at all, so
 * a path can never be steered to another API route.
 */
const FEED_TOKEN = /^[A-Za-z0-9_-]{16,128}$/;

/** The token in `<token>.ics`, or null when the path is not a feed address. */
export function feedToken(file: string): string | null {
  if (!file.endsWith('.ics')) return null;
  const token = file.slice(0, -'.ics'.length);
  return FEED_TOKEN.test(token) ? token : null;
}

/**
 * Longer than a short link waits: a calendar server fetching in the
 * background is in no hurry, and a busy plan takes a few reads to build.
 */
export const FEED_TIMEOUT_MS = 10_000;

/** How long a calendar may reuse its copy; the same as the API says. */
const FEED_CACHE = 'private, max-age=300';
const RETRY_AFTER_SECONDS = '300';

function plain(status: 404 | 503, text: string, extra: Record<string, string> = {}): Response {
  return new Response(text, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

/**
 * The feed for `<token>.ics`:
 * - 200 text/calendar with the API's body, cacheable privately for 5 minutes;
 * - 404 for a wrong or reset token (calendars then stop asking);
 * - 503 with Retry-After when the API cannot answer, so a calendar keeps the
 *   copy it has and asks again, rather than dropping the subscription.
 */
export async function calendarFeedResponse(file: string, base: string = apiBase(), fetchImpl: Fetch = fetch): Promise<Response> {
  const token = feedToken(file);
  if (token === null) return plain(404, 'Not found');
  const unavailable = () => plain(503, 'The calendar is not available just now. Try again shortly.', { 'Retry-After': RETRY_AFTER_SECONDS });
  let res: Response;
  try {
    res = await fetchImpl(`${base}/calendar/${token}.ics`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
  } catch {
    return unavailable();
  }
  if (res.status === 404) return plain(404, 'Not found');
  if (!res.ok) return unavailable();
  const body = await res.text().catch(() => '');
  // A 200 that is not a calendar (a maintenance page in front of the API)
  // would wipe every event from a subscribed calendar if passed on.
  if (!body.startsWith('BEGIN:VCALENDAR')) return unavailable();
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': FEED_CACHE,
    },
  });
}
