'use client';

import { useState } from 'react';
import { accountCard } from '@/lib/couple-accounts';
import { call, type PaymentChannel } from '@/lib/contribute';
import type { Copy } from '@/lib/contribute-copy';
import type { PublicCollectionAccount } from '@/lib/invite/types';

const BANK: Record<string, string> = { crdb: 'CRDB', nmb: 'NMB' };

/** The couple's own accounts, or their payout account when they listed none. */
export function accountRows(
  accounts: PublicCollectionAccount[],
  channels: PaymentChannel[],
): { title: string; name: string; number: string }[] {
  if (accounts.length > 0) {
    return accounts.map((a) => ({ title: accountCard(a).title, name: a.accountName.trim(), number: a.number }));
  }
  return channels.flatMap((c) => {
    const number = c.accountNumber ?? c.lipaNamba ?? c.changishaNumber ?? c.mchangoAccountId;
    if (number === undefined) return [];
    const title =
      c.type === 'bank'
        ? (BANK[c.bank ?? ''] ?? (c.bank ?? 'Bank').toUpperCase())
        : { lipa_namba: 'LIPA NAMBA', changisha: 'M-PESA CHANGISHA', mchango: 'MIXX MCHANGO' }[c.type];
    return [{ title, name: c.accountName ?? '', number }];
  });
}

function Account({ row, copy }: { row: { title: string; name: string; number: string }; copy: Copy }) {
  const [copied, setCopied] = useState(false);
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(row.number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard refused. The number is on screen and can be selected.
    }
  }
  return (
    <li className="flex items-center justify-between gap-3 border-b border-bordr py-3 last:border-b-0">
      <span className="min-w-0">
        <span className="block text-xs font-semibold tracking-wide text-ink-2">{row.title}</span>
        <span className="block break-all font-mono text-base font-medium text-ink-1">{row.number}</span>
        {row.name !== '' && <span className="block text-sm text-ink-2">{row.name}</span>}
      </span>
      <button
        type="button"
        onClick={() => void onCopy()}
        className="min-h-[44px] shrink-0 px-2 text-[15px] font-semibold text-herb-700 underline"
      >
        {copied ? copy.copied : copy.copy}
      </button>
    </li>
  );
}

function Slip({ base, copy }: { base: string; copy: Copy }) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle');
  async function send(file: File) {
    setState('sending');
    const signed = await call<{ objectKey: string; uploadUrl: string }>(`${base}/proof-presign`, {
      filename: file.name,
      contentType: file.type,
      size: file.size,
    });
    if (!signed.ok) return setState('failed');
    const put = await fetch(signed.data.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': file.type },
      body: file,
    }).catch(() => null);
    if (put === null || !put.ok) return setState('failed');
    const kept = await call(`${base}/proof`, { objectKey: signed.data.objectKey });
    return setState(kept.ok ? 'done' : 'failed');
  }
  return (
    <div className="mt-4 border-t border-bordr pt-4">
      <p className="text-[15px] font-semibold text-ink-1">{copy.slip}</p>
      <p className="mt-1 text-sm text-ink-2">{copy.slipNote}</p>
      {state === 'done' ? (
        <p className="mt-3 text-[15px] font-medium text-herb-700">{copy.slipDone}</p>
      ) : (
        <label className="mt-3 flex min-h-[48px] cursor-pointer items-center justify-center border border-herb-700 text-[15px] font-semibold text-herb-700">
          {state === 'sending' ? copy.slipSending : copy.slipPick}
          <input
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={state === 'sending'}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file !== undefined) void send(file);
            }}
          />
        </label>
      )}
      {state === 'failed' && <p className="mt-2 text-sm text-[#7A4520]">{copy.slipFailed}</p>}
    </div>
  );
}

/** Paying the couple directly. Folded away while the page itself takes money. */
export function OtherWays({
  accounts,
  channels,
  copy,
  payHere,
  slipBase,
}: {
  accounts: PublicCollectionAccount[];
  channels: PaymentChannel[];
  copy: Copy;
  payHere: boolean;
  slipBase?: string;
}) {
  const rows = accountRows(accounts, channels);
  if (rows.length === 0) return null;
  const list = (
    <>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{payHere ? copy.otherWaysNote : copy.payDirect}</p>
      <ul className="mt-2">
        {rows.map((r) => (
          <Account key={`${r.title}-${r.number}`} row={r} copy={copy} />
        ))}
      </ul>
      {slipBase !== undefined && <Slip base={slipBase} copy={copy} />}
    </>
  );
  if (!payHere) return <section className="mt-6 border-t border-bordr pt-4">{list}</section>;
  return (
    <details className="group mt-6 border-t border-bordr">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-[15px] font-semibold text-herb-700 [&::-webkit-details-marker]:hidden">
        {copy.otherWays}
        <span aria-hidden className="text-xl font-normal group-open:hidden">+</span>
        <span aria-hidden className="hidden text-xl font-normal group-open:inline">&minus;</span>
      </summary>
      <div className="pb-2">{list}</div>
    </details>
  );
}
