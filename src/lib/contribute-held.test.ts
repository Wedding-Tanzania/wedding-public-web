import { describe, expect, it } from 'vitest';
import { TRIP_KEPT_MS, afterTrip, rememberTrip, tripFor, type Active } from './contribute-held';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
};
const active = (reference: string): Active => ({
  paymentId: 'p1',
  reference,
  amount: 1000,
  status: 'card',
  ask: { amount: 1000, method: 'card', gift: false },
});
const NOW = 1_800_000_000_000;

describe('a card payment that went to the bank', () => {
  it('finds the link it came from by our reference, and no other', () => {
    const s = memory();
    rememberTrip('AbCdEfGh', active('W1-A'), NOW, s);
    expect(tripFor(null, NOW, s)?.code).toBe('AbCdEfGh');
    rememberTrip('ZyXwVuTs', active('W1-B'), NOW, s);
    expect(tripFor('W1-A', NOW, s)?.code).toBe('AbCdEfGh');
    expect(tripFor('W1-B', NOW, s)?.code).toBe('ZyXwVuTs');
    expect(tripFor('W1-C', NOW, s)).toBeNull();
    expect(tripFor(null, NOW, s)).toBeNull();
  });
  it('is dropped after a day, and cleared out by the next one', () => {
    const s = memory();
    rememberTrip('AbCdEfGh', active('W1-A'), NOW, s);
    const later = NOW + TRIP_KEPT_MS + 1;
    expect(tripFor('W1-A', later, s)).toBeNull();
    rememberTrip('AbCdEfGh', active('W1-B'), later, s);
    expect(s.length).toBe(1);
  });
  it('survives a browser that keeps nothing, or keeps rubbish', () => {
    const s = memory();
    s.setItem('contribute:card:W1-A', '{');
    expect(tripFor('W1-A', NOW, s)).toBeNull();
    expect(() => rememberTrip('AbCdEfGh', active('W1-B'), NOW, s)).not.toThrow();
    const broken = { ...memory(), setItem: () => { throw new Error('full'); } };
    expect(() => rememberTrip('AbCdEfGh', active('W1-B'), NOW, broken)).not.toThrow();
  });
  it('waits for our server unless the payer gave up', () => {
    const trip = { code: 'AbCdEfGh', active: active('W1-A'), at: NOW };
    expect(afterTrip('?ref=ML1&status=successful&order=W1-A', trip)).toEqual({
      path: '/c/AbCdEfGh',
      wait: { ...trip.active, status: 'waiting', unsure: false },
    });
    expect(afterTrip('?status=pending&order=W1-A', trip).wait?.unsure).toBe(true);
    expect(afterTrip('?order=W1-A', trip).wait?.unsure).toBe(true);
    expect(afterTrip('?status=cancelled&order=W1-A', trip)).toEqual({ path: '/c/AbCdEfGh', wait: null });
  });
});
