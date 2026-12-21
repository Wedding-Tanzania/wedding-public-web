/**
 * One contributor's own michango page (wedding.co.tz/c/<code>) and the shared
 * page it grew out of (/changia/<slug>): what the API answers, the calls, and
 * the messages Malipopay's card frame sends back.
 */
import type { PublicCollectionAccount } from './invite/types';
import type { PayMethod } from './payments';

export type Lang = 'en' | 'sw';

export interface PaymentChannel {
  type: 'changisha' | 'mchango' | 'lipa_namba' | 'bank';
  changishaNumber?: string;
  mchangoAccountId?: string;
  lipaNamba?: string;
  bank?: string;
  accountNumber?: string;
  accountName?: string;
}

export interface Place {
  name: string;
  address?: string;
  /** "HH:MM", Dar es Salaam time. */
  time?: string;
  mapUrl?: string;
}

/** One payment, as its receipt shows it. */
export interface Payment {
  amount: number;
  at: string;
  how: 'mobile_money' | 'card' | 'cash' | 'bank' | 'other';
  network?: string;
  phoneEnding?: string;
  reference: string;
  transactionId?: string;
}

export interface ContributeView {
  state: 'balance' | 'none' | 'paid';
  firstName: string;
  language: Lang;
  couple: string;
  weddingDate: string | null;
  deadline: string | null;
  pledged: number;
  paid: number;
  balance: number;
  phoneEnding: string | null;
  canPay: boolean;
  paymentsLive: boolean;
  paymentMethods: PayMethod[];
  accounts: PublicCollectionAccount[];
  paymentChannels: PaymentChannel[];
  wedding: { ceremony?: Place; reception?: Place; pageUrl?: string; wishesUrl?: string };
  payments: Payment[];
  slug: string | null;
  proofUpload: boolean;
}

export interface CardForm {
  /** Malipopay's full page for the same payment. */
  url: string;
  /** The form to frame on our page. Missing where there is none. */
  embedUrl?: string;
  origin?: string;
}

export interface StartedPayment {
  paymentId: string;
  reference: string;
  amount: number;
  status: 'waiting' | 'card';
  phoneEnding?: string;
  retryAfterSeconds?: number;
  card?: CardForm;
}

export type Failure = 'no_money' | 'cancelled' | 'wrong_pin' | 'no_answer' | 'other';

export interface PaymentProgress {
  paymentId: string;
  reference: string;
  amount: number;
  state: 'waiting' | 'paid' | 'failed' | 'no_answer';
  confirming: boolean;
  failure?: Failure;
  /** Once it is paid. */
  receipt?: Payment;
  pledged: number;
  paid: number;
  balance: number;
}

export type Reply<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code?: string; message?: string; outstanding?: number; retryAfterSeconds?: number };

/** One call. A dropped connection is status 0, never an exception. */
export async function call<T>(url: string, body?: unknown, get: typeof fetch = fetch): Promise<Reply<T>> {
  let res: Response;
  try {
    res = await get(url, {
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    return { ok: false, status: 0 };
  }
  const data = (await res.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
    details?: { outstanding?: number; retryAfterSeconds?: number };
  };
  if (res.ok) return { ok: true, data: data as T };
  return {
    ok: false,
    status: res.status,
    ...(typeof data.code === 'string' ? { code: data.code } : {}),
    ...(typeof data.message === 'string' ? { message: data.message } : {}),
    ...(typeof data.details?.outstanding === 'number' ? { outstanding: data.details.outstanding } : {}),
    ...(typeof data.details?.retryAfterSeconds === 'number' ? { retryAfterSeconds: data.details.retryAfterSeconds } : {}),
  };
}

/** What the card frame tells the page around it. */
export type FrameMessage =
  | { type: 'resize'; height: number }
  | { type: 'expand' }
  | { type: 'result'; status: string }
  | { type: 'cancel' };

/**
 * A message from the card frame, or null for anything else. Only Malipopay's
 * own origin is listened to: any page or extension can post to this window.
 */
export function readFrameMessage(event: { origin: string; data: unknown }, origin: string): FrameMessage | null {
  if (event.origin !== origin) return null;
  const d = event.data as { source?: unknown; type?: unknown; height?: unknown; status?: unknown } | null;
  if (d === null || typeof d !== 'object' || d.source !== 'malipopay-checkout') return null;
  if (d.type === 'resize') {
    const height = Number(d.height);
    return Number.isFinite(height) && height > 0 ? { type: 'resize', height: Math.min(Math.max(Math.ceil(height), 320), 2000) } : null;
  }
  if (d.type === 'expand') return { type: 'expand' };
  if (d.type === 'result') return { type: 'result', status: String(d.status ?? '') };
  if (d.type === 'cancel') return { type: 'cancel' };
  return null;
}

const SW_DAYS = ['Jumapili', 'Jumatatu', 'Jumanne', 'Jumatano', 'Alhamisi', 'Ijumaa', 'Jumamosi'];
const SW_MONTHS = ['Januari', 'Februari', 'Machi', 'Aprili', 'Mei', 'Juni', 'Julai', 'Agosti', 'Septemba', 'Oktoba', 'Novemba', 'Desemba'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * "Saturday 6 February 2027" or "Jumamosi 6 Februari 2027", in Dar es Salaam.
 * Written from our own lists: a phone without Kiswahili data prints English.
 */
export function longDate(iso: string | null, lang: Lang): string {
  if (iso === null) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() + 3 * 3_600_000);
  const sw = lang === 'sw';
  return `${(sw ? SW_DAYS : EN_DAYS)[local.getUTCDay()]} ${local.getUTCDate()} ${(sw ? SW_MONTHS : EN_MONTHS)[local.getUTCMonth()]} ${local.getUTCFullYear()}`;
}

/** "15:00", or "saa 9:00 mchana" on the Swahili clock, which counts from sunrise. */
export function clock(time: string | undefined, lang: Lang): string {
  const m = /^(\d{1,2}):(\d{2})/.exec((time ?? '').trim());
  if (m === null) return '';
  const h = Number(m[1]);
  if (h > 23) return '';
  if (lang === 'en') return `${String(h).padStart(2, '0')}:${m[2]}`;
  const part = h >= 6 && h < 12 ? 'asubuhi' : h >= 12 && h < 16 ? 'mchana' : h >= 16 && h < 19 ? 'jioni' : 'usiku';
  return `saa ${(h + 6) % 12 || 12}:${m[2]} ${part}`;
}

/** The couple in the page's language: "Juma & Amina" or "Juma na Amina". */
export function coupleIn(couple: string, lang: Lang): string {
  return lang === 'sw' ? couple.replace(' & ', ' na ') : couple;
}

export const MIN_AMOUNT = 1_000;
export const MAX_AMOUNT = 10_000_000;

/** Seconds as "0:42". */
export function countdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

