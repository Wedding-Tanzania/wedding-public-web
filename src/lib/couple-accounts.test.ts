import { describe, expect, it } from 'vitest';
import { accountCard, takesPaymentHere } from './couple-accounts';

const base = { label: '', accountName: '', bankName: null, showToGuests: true };

describe('accountCard', () => {
  it('names a bank account by its bank, with the name and number to copy', () => {
    expect(accountCard({ ...base, kind: 'bank', number: '0150 2233 4455', accountName: 'Juma Lockwood', bankName: 'CRDB' })).toEqual({
      title: 'CRDB',
      rail: 'bank',
      rows: [
        { label: 'Account name', value: 'Juma Lockwood' },
        { label: 'Account number', value: '0150 2233 4455' },
      ],
    });
  });

  it('names a mobile money number by its network', () => {
    const card = accountCard({ ...base, kind: 'mixx_yas', number: '0655 000 111', accountName: 'Juma Lockwood' });
    expect(card.title).toBe('MIXX BY YAS');
    expect(card.rows).toEqual([
      { label: 'Name', value: 'Juma Lockwood' },
      { label: 'Number', value: '0655 000 111' },
    ]);
  });

  it("uses the couple's own label for an account of another kind", () => {
    const card = accountCard({ ...base, kind: 'other', label: 'CRDB Bank', number: '0150', accountName: '' });
    expect(card.title).toBe('CRDB BANK');
    expect(card.rows).toEqual([{ label: 'Account number', value: '0150' }]);
  });

  it("tells two accounts of one kind apart by the couple's own label", () => {
    expect(accountCard({ ...base, kind: 'lipa_namba', label: 'Selcom Lipa Namba', number: '556677' }).title).toBe('SELCOM LIPA NAMBA');
    expect(accountCard({ ...base, kind: 'lipa_namba', label: 'Mixx by Yas Lipa Namba', number: '778899' }).title).toBe('MIXX BY YAS LIPA NAMBA');
    expect(accountCard({ ...base, kind: 'bank', label: 'CRDB ya Bwana harusi', number: '0150', bankName: 'CRDB' }).title).toBe('CRDB YA BWANA HARUSI');
  });

  it('calls a Lipa Namba what it is', () => {
    expect(accountCard({ ...base, kind: 'lipa_namba', number: '556677' }).rows).toEqual([{ label: 'Lipa Namba', value: '556677' }]);
  });
});

describe('takesPaymentHere', () => {
  it('is false for a wedding that has not switched online payment on', () => {
    expect(takesPaymentHere({ stkAvailable: false, paymentMethods: ['mobile_money'] })).toBe(false);
    expect(takesPaymentHere({ stkAvailable: false })).toBe(false);
  });
  it('is true when a push or a card payment can be started', () => {
    expect(takesPaymentHere({ stkAvailable: true, paymentMethods: ['mobile_money'] })).toBe(true);
    expect(takesPaymentHere({ stkAvailable: false, paymentMethods: ['mobile_money', 'card'] })).toBe(true);
  });
});
