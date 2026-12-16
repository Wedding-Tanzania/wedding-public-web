'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ContributeView, Lang, Payment } from '@/lib/contribute';
import type { Copy } from '@/lib/contribute-copy';
import { tsh } from '@/lib/money';
import { canShareFile, download, paidAt, paidWith, receiptFile, receiptImage, receiptRows, receiptText, type ReceiptFacts } from '@/lib/receipt';
import { LOGIN_URL, START_URL } from '@/lib/site-links';
import { PrimaryButton, SecondButton } from './ui';

/** The receipt, and keeping or sending it as a picture. */
export function Receipt({ facts, copy, lang }: { facts: ReceiptFacts; copy: Copy; lang: Lang }) {
  const [file, setFile] = useState<File | null>(null);
  const [saved, setSaved] = useState(false);
  const { couple, firstName, payment, pledge } = facts;
  const pledged = pledge?.pledged;
  const balance = pledge?.balance;

  // Drawn ahead of the tap: a phone only opens its share sheet straight from one.
  useEffect(() => {
    let gone = false;
    setSaved(false);
    const f = { couple, firstName, payment, ...(pledged !== undefined && balance !== undefined ? { pledge: { pledged, balance } } : {}) };
    void receiptImage(f, lang)
      .then((image) => {
        if (!gone && image !== null) setFile(receiptFile(image, payment.reference));
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [couple, firstName, payment, pledged, balance, lang]);

  async function share(): Promise<void> {
    if (file !== null && canShareFile(file)) {
      await navigator.share({ files: [file] }).catch(() => undefined);
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(receiptText(facts, lang))}`, '_blank', 'noopener');
  }

  async function save(): Promise<void> {
    if (file === null) return;
    // On an iPhone or iPad a download lands in Files, where few look. Its share
    // sheet has Save Image, which puts it with the photos.
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    if (apple && canShareFile(file)) {
      await navigator.share({ files: [file] }).catch(() => undefined);
      return;
    }
    download(file);
    setSaved(true);
  }

  return (
    <section aria-label={copy.receipt} className="mt-6">
      <div className="rounded-[14px] border border-bordr px-4 pb-1 pt-4">
        <p className="text-center text-sm text-ink-2">{copy.receipt}</p>
        <p className="mb-3 mt-0.5 text-center text-[31px] font-semibold tracking-tight text-ink-1">{tsh(payment.amount)}</p>
        <dl>
          {receiptRows(facts, lang).map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-4 border-t border-bordr py-2.5 text-[15px]">
              <dt className="shrink-0 text-ink-2">{r.label}</dt>
              <dd className="min-w-0 break-words text-right font-semibold text-ink-1">{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <PrimaryButton onClick={() => void save()} disabled={file === null}>
          {saved ? copy.saved : copy.save}
        </PrimaryButton>
        <div className="pt-2.5">
          <SecondButton onClick={() => void share()}>{copy.share}</SecondButton>
        </div>
      </div>
    </section>
  );
}

export interface NextStep {
  label: string;
  note?: string;
  href?: string;
  onClick?: () => void;
}

/** Somewhere to go from here, so the end of a payment is never a dead end. */
export function NextSteps({ title, steps }: { title: string; steps: NextStep[] }) {
  const row = 'flex min-h-[56px] w-full items-center justify-between gap-3 py-2.5 text-left text-base font-semibold text-herb-700 hover:text-herb-900';
  const inside = (s: NextStep) => (
    <>
      <span>
        {s.label}
        {s.note !== undefined && <span className="block text-sm font-normal text-ink-2">{s.note}</span>}
      </span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </>
  );
  return (
    <nav aria-label={title} className="mt-8">
      <h2 className="text-lg font-semibold text-ink-1">{title}</h2>
      <ul className="mt-1">
        {steps.map((s) => (
          <li key={s.label} className="border-b border-bordr last:border-b-0">
            {s.href !== undefined ? (
              <a href={s.href} className={row}>
                {inside(s)}
              </a>
            ) : (
              <button type="button" onClick={s.onClick} className={row}>
                {inside(s)}
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** What a person can do after paying, in the order most would want it. */
export function useNextSteps(
  v: ContributeView | null,
  copy: Copy,
  go: { gift: () => void; home: () => void },
  settled: boolean,
): NextStep[] {
  return useMemo(() => {
    if (v === null) return [];
    const { pageUrl, wishesUrl } = v.wedding;
    return [
      ...(settled && v.canPay && v.balance > 0 ? [{ label: copy.nextRest(tsh(v.balance)), onClick: go.home }] : []),
      ...(wishesUrl !== undefined ? [{ label: copy.nextWish, href: wishesUrl }] : []),
      ...(pageUrl !== undefined ? [{ label: copy.nextPage, href: pageUrl }] : []),
      // With money still owed, "pay the rest" is already the way back.
      ...(settled && v.canPay && v.balance > 0 ? [] : [{ label: v.pledged > 0 ? copy.nextPledge : copy.nextHome, onClick: go.home }]),
      ...(settled && v.canPay && v.balance === 0 ? [{ label: copy.nextGift, onClick: go.gift }] : []),
      { label: copy.nextLogin, note: copy.nextLoginNote, href: LOGIN_URL },
      { label: copy.nextPlan, href: START_URL },
    ];
  }, [v, copy, go, settled]);
}

/** Everything they have given, each with its receipt. */
export function PaymentList({ payments, copy, lang, onOpen }: { payments: Payment[]; copy: Copy; lang: Lang; onOpen: (p: Payment) => void }) {
  if (payments.length === 0) return null;
  return (
    <section className="mt-6 border-t border-bordr pt-5">
      <h2 className="text-lg font-semibold text-ink-1">{copy.yourPayments}</h2>
      <ul>
        {payments.map((p) => (
          <li key={`${p.reference}-${p.at}`} className="flex items-center justify-between gap-3 border-b border-bordr py-3 last:border-b-0">
            <span className="min-w-0">
              <span className="block text-base font-semibold text-ink-1">{tsh(p.amount)}</span>
              <span className="block text-sm text-ink-2">{paidAt(p.at, lang)}</span>
              <span className="block text-sm text-ink-2">{paidWith(p, lang)}</span>
            </span>
            <button type="button" onClick={() => onOpen(p)} className="min-h-[44px] shrink-0 px-1 text-[15px] font-semibold text-herb-700 underline">
              {copy.openReceipt}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
