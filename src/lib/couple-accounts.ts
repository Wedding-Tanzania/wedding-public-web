/**
 * The couple's own accounts on the michango page.
 *
 * A wedding that has not switched online payment on takes no money on the
 * page: a guest pledges there, then pays the couple directly on one of these
 * accounts. A wedding that has switched it on shows them beside its push and
 * card options.
 */
import type { PublicCollectionAccount } from './invite/types';
import { payOptions } from './payments';

export type AccountRail = 'mpesa' | 'tigo' | 'bank' | 'other';

const KIND: Record<PublicCollectionAccount['kind'], { title: string; rail: AccountRail; number: string; name: string }> = {
  mpesa: { title: 'M-PESA', rail: 'mpesa', number: 'Number', name: 'Name' },
  mixx_yas: { title: 'MIXX BY YAS', rail: 'tigo', number: 'Number', name: 'Name' },
  airtel: { title: 'AIRTEL MONEY', rail: 'other', number: 'Number', name: 'Name' },
  halopesa: { title: 'HALOPESA', rail: 'other', number: 'Number', name: 'Name' },
  lipa_namba: { title: 'LIPA NAMBA', rail: 'other', number: 'Lipa Namba', name: 'Name' },
  bank: { title: 'BANK', rail: 'bank', number: 'Account number', name: 'Account name' },
  other: { title: 'ACCOUNT', rail: 'other', number: 'Account number', name: 'Account name' },
};

export interface AccountCard {
  title: string;
  rail: AccountRail;
  rows: { label: string; value: string }[];
}

/** One account as the page shows it: a heading and the rows a guest copies. */
export function accountCard(a: PublicCollectionAccount): AccountCard {
  const k = KIND[a.kind] ?? KIND.other;
  // The couple's own name for it first ("Selcom Lipa Namba"), as their SMS
  // says it, so two accounts of one kind can be told apart.
  const own = a.label.trim() !== '' ? a.label : a.kind === 'bank' ? (a.bankName ?? '') : '';
  const rows: { label: string; value: string }[] = [];
  if (a.accountName.trim() !== '') rows.push({ label: k.name, value: a.accountName.trim() });
  rows.push({ label: k.number, value: a.number });
  return { title: own.trim() !== '' ? own.trim().toUpperCase() : k.title, rail: k.rail, rows };
}

/**
 * Whether a guest can pay on the page itself (a push to their phone, or a
 * card). False for a wedding that has not switched online payment on: the
 * page then only records the pledge and shows the couple's accounts.
 */
export function takesPaymentHere(ctx: { stkAvailable: boolean; paymentMethods?: readonly string[] | null }): boolean {
  return payOptions(ctx.paymentMethods, ctx.stkAvailable).length > 0;
}
