import { calendarFeedResponse } from '@/lib/calendar-feed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * wedding.co.tz/calendar/<token>.ics: the couple's calendar subscription,
 * the address Settings > Calendar hands out (see lib/calendar-feed).
 */
export async function GET(_req: Request, { params }: { params: { file: string } }) {
  return calendarFeedResponse(params.file);
}
