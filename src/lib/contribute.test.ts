import { describe, expect, it, vi } from 'vitest';
import { call, clock, countdown, coupleIn, longDate, readFrameMessage } from './contribute';
import { COPY } from './contribute-copy';

const ORIGIN = 'https://app.malipopay.co.tz';
const from = (data: unknown, origin = ORIGIN) => readFrameMessage({ origin, data: { source: 'malipopay-checkout', ...(data as object) } }, ORIGIN);

describe('messages from the card frame', () => {
  it('believes only Malipopay', () => {
    expect(from({ type: 'result', status: 'successful' }, 'https://evil.example')).toBeNull();
    expect(readFrameMessage({ origin: ORIGIN, data: { type: 'result', status: 'successful' } }, ORIGIN)).toBeNull();
    expect(readFrameMessage({ origin: ORIGIN, data: 'result' }, ORIGIN)).toBeNull();
  });
  it('reads a size within reason, a full screen step, a result and a cancel', () => {
    expect(from({ type: 'resize', height: 501.2 })).toEqual({ type: 'resize', height: 502 });
    expect(from({ type: 'resize', height: 99999 })).toEqual({ type: 'resize', height: 2000 });
    expect(from({ type: 'resize', height: 'x' })).toBeNull();
    expect(from({ type: 'expand' })).toEqual({ type: 'expand' });
    expect(from({ type: 'result', status: 'successful' })).toEqual({ type: 'result', status: 'successful' });
    expect(from({ type: 'cancel' })).toEqual({ type: 'cancel' });
  });
});

describe('dates and times', () => {
  it('reads a Dar midnight as that day, in both languages', () => {
    expect(longDate('2027-02-05T21:00:00.000Z', 'en')).toBe('Saturday 6 February 2027');
    expect(longDate('2027-02-05T21:00:00.000Z', 'sw')).toBe('Jumamosi 6 Februari 2027');
    expect(longDate(null, 'en')).toBe('');
  });
  it('tells the time on the Swahili clock', () => {
    expect(clock('15:00', 'en')).toBe('15:00');
    expect(clock('15:00', 'sw')).toBe('saa 9:00 mchana');
    expect(clock('18:30', 'sw')).toBe('saa 12:30 jioni');
    expect(clock('', 'sw')).toBe('');
  });
  it('joins the couple in the page language, groom first as given', () => {
    expect(coupleIn('Juma & Amina', 'sw')).toBe('Juma na Amina');
    expect(countdown(62)).toBe('1:02');
  });
});

describe('call', () => {
  it('turns a dropped connection and a refusal into answers', async () => {
    expect(await call('x', undefined, vi.fn().mockRejectedValue(new Error('down')))).toEqual({ ok: false, status: 0 });
    const refused = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 'AMOUNT_ABOVE_OUTSTANDING', message: 'no', details: { outstanding: 5000 } }), { status: 409 }),
    );
    expect(await call('x', { a: 1 }, refused)).toEqual({
      ok: false,
      status: 409,
      code: 'AMOUNT_ABOVE_OUTSTANDING',
      message: 'no',
      outstanding: 5000,
    });
  });
});

describe('copy', () => {
  it('says everything in both languages, with no long dashes', () => {
    expect(Object.keys(COPY.sw).sort()).toEqual(Object.keys(COPY.en).sort());
    for (const c of [COPY.en, COPY.sw]) {
      for (const v of Object.values(c)) {
        const text = typeof v === 'function' ? (v as (...a: string[]) => string)('A', 'B') : JSON.stringify(v);
        expect(text).not.toMatch(/[–—]/);
        expect(text).not.toBe('');
      }
    }
  });
});
