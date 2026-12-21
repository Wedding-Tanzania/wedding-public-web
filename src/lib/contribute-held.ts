import type { PayMethod } from './payments';
import type { StartedPayment } from './contribute';

/** What was asked for, kept so it can be asked again. */
export interface Ask {
  amount: number;
  method: PayMethod;
  phone?: string;
  gift: boolean;
}
export interface Active extends StartedPayment {
  ask: Ask;
  /** Back from the bank with no clear answer: nothing may say it went through. */
  unsure?: boolean;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** A browser that keeps nothing (private mode) must never stop a payment. */
function quietly<T>(run: () => T, otherwise: T): T {
  try {
    return run();
  } catch {
    return otherwise;
  }
}

// ----- The payment this tab is waiting on -----

const heldKey = (code: string) => `contribute:v1:${code}`;

/** A reload while the prompt is out comes back to the same payment. */
export function hold(code: string, p: Active | null): void {
  quietly(() => {
    if (p === null) window.sessionStorage.removeItem(heldKey(code));
    else window.sessionStorage.setItem(heldKey(code), JSON.stringify(p));
  }, undefined);
}

export function held(code: string): Active | null {
  return quietly(() => {
    const raw = window.sessionStorage.getItem(heldKey(code));
    return raw === null ? null : (JSON.parse(raw) as Active);
  }, null);
}

// ----- A card payment that has gone to the bank -----

/**
 * The bank's page takes over the whole tab, and Malipopay sends the payer back
 * to /c/return knowing only our payment reference. This is how that page finds
 * whose link it was: the personal code stays on the payer's own phone and is
 * never given to Malipopay.
 */
export interface CardTrip {
  code: string;
  active: Active;
  at: number;
}
const TRIP = 'contribute:card:';
/** A bank step takes minutes. A day covers a payer who comes back to the tab later. */
export const TRIP_KEPT_MS = 24 * 60 * 60 * 1000;

const local = (): Store => window.localStorage;

export function rememberTrip(code: string, active: Active, now = Date.now(), store?: Store): void {
  quietly(() => {
    const s = store ?? local();
    for (let i = s.length - 1; i >= 0; i -= 1) {
      const key = s.key(i);
      if (key === null || !key.startsWith(TRIP)) continue;
      const old = quietly(() => (JSON.parse(s.getItem(key) ?? '') as CardTrip).at, 0);
      if (now - old > TRIP_KEPT_MS) s.removeItem(key);
    }
    s.setItem(TRIP + active.reference, JSON.stringify({ code, active, at: now } satisfies CardTrip));
  }, undefined);
}

function readTrip(s: Store, key: string, now: number): CardTrip | null {
  return quietly(() => {
    const raw = s.getItem(key);
    if (raw === null) return null;
    const trip = JSON.parse(raw) as CardTrip;
    return typeof trip.code === 'string' && now - trip.at <= TRIP_KEPT_MS ? trip : null;
  }, null);
}

/**
 * The trip with this reference. Malipopay leaves the reference out when it
 * could not look the payment up, so a phone with one trip only is that one.
 */
export function tripFor(reference: string | null, now = Date.now(), store?: Store): CardTrip | null {
  return quietly(() => {
    const s = store ?? local();
    if (reference !== null && reference !== '') return readTrip(s, TRIP + reference, now);
    const all: CardTrip[] = [];
    for (let i = 0; i < s.length; i += 1) {
      const key = s.key(i);
      const trip = key !== null && key.startsWith(TRIP) ? readTrip(s, key, now) : null;
      if (trip !== null) all.push(trip);
    }
    return all.length === 1 ? (all[0] ?? null) : null;
  }, null);
}

/**
 * What to open for a payer Malipopay has sent back. Unless they gave up, the
 * payment is held as one being confirmed, so their page asks our own server:
 * the word in the address is never taken as proof of payment. It is kept after
 * use: Back, or the other tab of two, must find the way home as well.
 */
export function afterTrip(search: string, trip: CardTrip): { path: string; wait: Active | null } {
  const status = new URLSearchParams(search).get('status');
  return {
    path: `/c/${encodeURIComponent(trip.code)}`,
    wait: status === 'cancelled' ? null : { ...trip.active, status: 'waiting', unsure: status !== 'successful' },
  };
}
