import { describe, expect, it } from 'vitest';
import type { Payment } from './contribute';
import { paidAt, paidWith, receiptRows, receiptText } from './receipt';

const payment: Payment = {
  amount: 1000,
  at: '2026-12-16T18:27:08.294Z',
  how: 'mobile_money',
  network: 'airtel',
  phoneEnding: '011',
  reference: 'W43E960-0A71A6',
  transactionId: 'BP261216.2126.159003',
};
const facts = { couple: 'Juma & Amina', firstName: 'Neema', payment, pledge: { pledged: 1000, balance: 0 } };
const row = (lang: 'en' | 'sw', label: string, f = facts) => receiptRows(f, lang).find((r) => r.label === label)?.value;

describe('receipt', () => {
  it('says how and when it was paid, in Dar es Salaam', () => {
    expect(paidWith(payment, 'en')).toBe('Airtel Money, ending 011');
    expect(paidWith({ ...payment, network: undefined }, 'sw')).toBe('Pesa ya simu, inayoishia 011');
    expect(paidWith({ amount: 1, at: payment.at, how: 'card', reference: 'x' }, 'en')).toBe('Card');
    expect(paidAt(payment.at, 'en')).toBe('Wednesday 16 December 2026, 21:27');
    expect(paidAt(payment.at, 'sw')).toBe('Jumatano 16 Desemba 2026, 21:27');
  });

  it('carries both numbers somebody might ask for, and where the pledge stands', () => {
    expect(row('en', 'Reference')).toBe('W43E960-0A71A6');
    expect(row('en', 'Transaction number')).toBe('BP261216.2126.159003');
    expect(row('en', 'Your pledge')).toBe('Complete');
    expect(row('en', 'Your pledge', { ...facts, pledge: { pledged: 5000, balance: 4000 } })).toBe('TSh 4,000 still to pay');
    expect(row('sw', 'Kwa')).toBe('Juma na Amina');
  });

  it('leaves the pledge out of a gift', () => {
    const { pledge: _pledge, ...gift } = facts;
    expect(receiptRows(gift, 'en').some((r) => r.label === 'Your pledge')).toBe(false);
  });

  it('never sends the personal link with it', () => {
    for (const lang of ['en', 'sw'] as const) expect(receiptText(facts, lang)).not.toMatch(/\/c\/|https?:/);
  });
});
