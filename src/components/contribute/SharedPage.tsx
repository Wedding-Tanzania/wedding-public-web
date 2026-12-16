'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MAX_AMOUNT, MIN_AMOUNT, call, coupleIn, longDate, type Lang, type PaymentChannel } from '@/lib/contribute';
import { COPY } from '@/lib/contribute-copy';
import type { PublicCollectionAccount } from '@/lib/invite/types';
import { parseAmountInput, tsh } from '@/lib/money';
import { normalizeTzPhone } from '@/lib/phone';
import { LinkAgain } from './LinkAgain';
import { OtherWays } from './OtherWays';
import {
  ErrorText,
  Label,
  Lead,
  MoneyField,
  Note,
  Outcome,
  PhoneField,
  PrimaryButton,
  SecondButton,
  Shell,
  TextButton,
  TextField,
  Title,
} from './ui';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000/api/v1';

interface SharedContext {
  coupleNames: string;
  weddingDate: string;
  language?: Lang;
  stkAvailable: boolean;
  paymentsLive: boolean;
  accounts?: PublicCollectionAccount[];
  paymentChannels: PaymentChannel[];
}

/**
 * The link a couple posts in a group: /changia/<slug>. Somebody new gives a
 * name, a number and an amount and lands on a page of their own. A number the
 * couple already has is never opened here, whoever types it: its own link goes
 * to that phone instead.
 */
export function SharedPage({ slug }: { slug: string }) {
  const router = useRouter();
  const [ctx, setCtx] = useState<SharedContext | null>(null);
  const [screen, setScreen] = useState<'loading' | 'bad' | 'error' | 'form' | 'again' | 'sent'>('loading');
  const [lang, setLang] = useState<Lang>('sw');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState<'pay' | 'pledge' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = COPY[lang];
  const base = `${API_BASE}/changia/${encodeURIComponent(slug)}`;

  const go = useCallback((next: typeof screen) => {
    setScreen(next);
    setError(null);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    let gone = false;
    void call<SharedContext>(base).then((res) => {
      if (gone) return;
      if (!res.ok) return go(res.status === 404 ? 'bad' : 'error');
      setCtx(res.data);
      setLang(res.data.language ?? 'en');
      return go('form');
    });
    return () => {
      gone = true;
    };
  }, [base, go]);

  async function join(pledge: boolean): Promise<void> {
    const value = parseAmountInput(amount);
    const number = normalizeTzPhone(phone);
    if (name.trim() === '') return setError(t.needName);
    if (number === null) return setError(t.badPhone);
    if (value < MIN_AMOUNT) return setError(t.smallest(tsh(MIN_AMOUNT)));
    if (value > MAX_AMOUNT) return setError(t.largest(tsh(MAX_AMOUNT)));
    setBusy(pledge ? 'pledge' : 'pay');
    setError(null);
    const res = await call<{ status: 'ready'; code: string } | { status: 'sent' }>(`${base}/join`, {
      fullName: name.trim(),
      phone: number,
      amount: value,
      pledge,
    });
    if (res.ok && res.data.status === 'ready') {
      // Busy stays on: the page is being left.
      router.push(`/c/${res.data.code}${pledge ? '' : `?amount=${value}`}`);
      return undefined;
    }
    setBusy(null);
    if (res.ok) return go('sent');
    return setError(
      res.status === 0 ? t.offline : res.status === 429 ? t.tooMany : res.code === 'INVALID_PHONE' ? t.badPhone : t.wrong,
    );
  }

  function body() {
    if (screen === 'loading') {
      return (
        <p role="status" className="py-16 text-center text-[15px] text-ink-2">
          {t.loading}
        </p>
      );
    }
    if (screen === 'bad') {
      return (
        <>
          <Outcome mark="link" title={t.badLink}>
            {t.badLinkNote}
          </Outcome>
          <LinkAgain url={`${API_BASE}/contribute/link`} label={t.linkAgain} copy={t} />
        </>
      );
    }
    if (screen === 'error' || ctx === null) {
      return (
        <>
          <Outcome mark="alert" title={t.wrong} />
          <PrimaryButton onClick={() => window.location.reload()}>{t.retry}</PrimaryButton>
        </>
      );
    }
    const couple = coupleIn(ctx.coupleNames, lang);
    const date = longDate(ctx.weddingDate, lang);
    const others = (
      <OtherWays accounts={ctx.accounts ?? []} channels={ctx.paymentChannels} copy={t} payHere={ctx.stkAvailable} />
    );
    if (screen === 'sent') {
      return (
        <>
          <Outcome mark="phone" title={t.onList}>
            {t.onListNote}
          </Outcome>
          {others}
        </>
      );
    }
    if (screen === 'again') {
      return (
        <>
          <Title>{t.support(couple)}</Title>
          <LinkAgain url={`${base}/link`} label={t.yourPhone} copy={t} />
          <div className="mt-2 text-center">
            <TextButton onClick={() => go('form')}>{t.back}</TextButton>
          </div>
        </>
      );
    }
    return (
      <>
        <Title>{t.support(couple)}</Title>
        {date !== '' && <Lead>{t.weddingOn(date)}</Lead>}
        {ctx.stkAvailable && !ctx.paymentsLive && <Note>{t.testMode}</Note>}
        <Label htmlFor="join-name">{t.yourName}</Label>
        <TextField id="join-name" value={name} onChange={setName} placeholder={t.fullName} autoComplete="name" />
        <Label htmlFor="join-phone">{t.yourPhone}</Label>
        <PhoneField id="join-phone" value={phone} onChange={setPhone} />
        <Label htmlFor="join-amount">{t.amount}</Label>
        <MoneyField id="join-amount" value={amount} onChange={setAmount} />
        {error !== null && <ErrorText>{error}</ErrorText>}
        {ctx.stkAvailable && (
          <PrimaryButton onClick={() => void join(false)} disabled={busy !== null}>
            {busy === 'pay' ? t.starting : t.payNow}
          </PrimaryButton>
        )}
        <SecondButton onClick={() => void join(true)} disabled={busy !== null}>
          {busy === 'pledge' ? t.saving : t.pledgeNow}
        </SecondButton>
        <p className="mt-3 text-center text-[15px] text-ink-2">
          {t.lost} <TextButton onClick={() => go('again')}>{t.sendAgain}</TextButton>
        </p>
        {others}
      </>
    );
  }

  return (
    <div lang={lang}>
      <Shell copy={t} onLanguage={() => setLang((l) => (l === 'sw' ? 'en' : 'sw'))}>
        {body()}
      </Shell>
    </div>
  );
}
