'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MAX_AMOUNT,
  MIN_AMOUNT,
  call,
  countdown,
  coupleIn,
  longDate,
  type ContributeView,
  type Lang,
  type Payment,
  type PaymentProgress,
  type Reply,
  type StartedPayment,
} from '@/lib/contribute';
import { COPY } from '@/lib/contribute-copy';
import { formatAmountInput, parseAmountInput, tsh } from '@/lib/money';
import type { PayMethod } from '@/lib/payments';
import { normalizeTzPhone } from '@/lib/phone';
import { AboutWedding } from './AboutWedding';
import { CardFrame } from './CardFrame';
import { NextSteps, PaymentList, Receipt, useNextSteps } from './Finish';
import { LinkAgain } from './LinkAgain';
import { OtherWays } from './OtherWays';
import {
  Choices,
  ErrorText,
  Label,
  Lead,
  MoneyField,
  Note,
  Outcome,
  PhoneField,
  PrimaryButton,
  Rows,
  SecondButton,
  Shell,
  TextButton,
  Title,
} from './ui';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000/api/v1';

type Screen = 'loading' | 'bad' | 'error' | 'home' | 'card' | 'waiting' | 'paid' | 'failed' | 'receipt';

/** What was asked for, kept so it can be asked again. */
interface Ask {
  amount: number;
  method: PayMethod;
  phone?: string;
  gift: boolean;
}
interface Active extends StartedPayment {
  ask: Ask;
}

const POLL_MS = 3_000;
const POLL_SLOW_MS = 6_000;
/** Confirming takes seconds. Past this the payer is told so, and shown the way on. */
const SLOW_AFTER_MS = 25_000;
const SUGGESTED = ['50,000', '100,000', '200,000'] as const;

/** A reload while the prompt is out comes back to the same payment. */
const heldKey = (code: string) => `contribute:v1:${code}`;
function hold(code: string, p: Active | null): void {
  try {
    if (p === null) window.sessionStorage.removeItem(heldKey(code));
    else window.sessionStorage.setItem(heldKey(code), JSON.stringify(p));
  } catch {
    // Private mode. The page still works, it only forgets on a reload.
  }
}
function held(code: string): Active | null {
  try {
    const raw = window.sessionStorage.getItem(heldKey(code));
    return raw === null ? null : (JSON.parse(raw) as Active);
  } catch {
    return null;
  }
}

export function PersonalPage({ code }: { code: string }) {
  const base = `${API_BASE}/contribute/${encodeURIComponent(code)}`;
  const [screen, setScreen] = useState<Screen>('loading');
  const [view, setView] = useState<ContributeView | null>(null);
  const [lang, setLang] = useState<Lang>('sw');
  const [gift, setGift] = useState(false);
  const [part, setPart] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PayMethod>('mobile_money');
  const [otherNumber, setOtherNumber] = useState(false);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState<'pay' | 'pledge' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const [progress, setProgress] = useState<PaymentProgress | null>(null);
  const [wait, setWait] = useState(0);
  const [opened, setOpened] = useState<Payment | null>(null);
  // Set once a payment has sat at "confirming" longer than it should.
  const [slow, setSlow] = useState(false);
  const t = COPY[lang];

  const show = useCallback((next: Screen) => {
    setScreen(next);
    setError(null);
    window.scrollTo({ top: 0 });
  }, []);

  const load = useCallback(async (): Promise<ContributeView | null> => {
    const res = await call<ContributeView>(base);
    if (!res.ok) {
      show(res.status === 404 ? 'bad' : 'error');
      return null;
    }
    setView(res.data);
    return res.data;
  }, [base, show]);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const v = await load();
      if (gone || v === null) return;
      setLang(v.language);
      setMethod(v.paymentMethods[0] ?? 'mobile_money');
      setOtherNumber(v.phoneEnding === null);
      // Coming from the shared page with an amount already typed there.
      const brought = new URLSearchParams(window.location.search).get('amount');
      if (brought !== null && v.state === 'none') setAmount(formatAmountInput(brought.slice(0, 9)));
      const last = held(code);
      if (last !== null) {
        setActive(last);
        show(last.status === 'card' ? 'home' : 'waiting');
        return;
      }
      show('home');
    })();
    return () => {
      gone = true;
    };
  }, [code, load, show]);

  // Where the payment stands, asked until it is settled one way or the other.
  useEffect(() => {
    if (active === null || (screen !== 'waiting' && screen !== 'card')) return undefined;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const began = Date.now();
    async function ask() {
      const res = await call<PaymentProgress>(`${base}/payments/${active?.paymentId ?? ''}`);
      if (stop) return;
      if (res.ok) {
        setProgress(res.data);
        const { state } = res.data;
        // A card payer may still be typing, or trying a second card in the frame.
        if (state === 'paid' || (screen === 'waiting' && state !== 'waiting')) {
          hold(code, null);
          void load();
          show(state === 'paid' ? 'paid' : 'failed');
          return;
        }
      } else if (res.status === 404) {
        hold(code, null);
        show('home');
        return;
      }
      timer = setTimeout(() => void ask(), Date.now() - began > 60_000 ? POLL_SLOW_MS : POLL_MS);
    }
    timer = setTimeout(() => void ask(), 1_500);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [active, base, code, load, screen, show]);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1_000);
    return () => clearTimeout(timer);
  }, [wait]);

  const refuse = useCallback(
    (res: Extract<Reply<unknown>, { ok: false }>) => {
      if (res.code === 'AMOUNT_ABOVE_OUTSTANDING' && res.outstanding !== undefined) {
        setPart(true);
        setAmount(formatAmountInput(String(res.outstanding)));
        void load();
        return setError(t.onlyOwed(tsh(res.outstanding)));
      }
      if (res.code === 'PLEDGE_SETTLED') return void load();
      if (res.code === 'PROMPT_WAITING') return setError(t.stillOut(countdown(res.retryAfterSeconds ?? 60)));
      if (res.code === 'PAYMENT_CONFIRMING') return setError(t.beingConfirmed);
      if (res.code === 'PAYMENT_STARTING') return setError(t.alreadyStarting);
      if (res.status === 0) return setError(t.offline);
      if (res.status === 429) return setError(t.tooMany);
      if (res.code === 'INVALID_PHONE') return setError(t.badPhone);
      return setError(t.wrong);
    },
    [load, t],
  );

  async function start(ask: Ask): Promise<void> {
    setBusy('pay');
    setError(null);
    const res = await call<StartedPayment>(`${base}/pay`, {
      amount: ask.amount,
      method: ask.method,
      ...(ask.phone !== undefined ? { phone: ask.phone } : {}),
      ...(ask.gift ? { gift: true } : {}),
    });
    setBusy(null);
    if (!res.ok) {
      refuse(res);
      return;
    }
    const next: Active = { ...res.data, ask };
    setActive(next);
    setProgress(null);
    setWait(res.data.retryAfterSeconds ?? 0);
    if (res.data.status === 'card') {
      show('card');
      return;
    }
    hold(code, next);
    show('waiting');
  }

  /** The amount and number as they stand, or null with the reason on screen. */
  function askFrom(v: ContributeView, value: number): Ask | null {
    if (value < MIN_AMOUNT) {
      setError(t.smallest(tsh(MIN_AMOUNT)));
      return null;
    }
    if (value > MAX_AMOUNT) {
      setError(t.largest(tsh(MAX_AMOUNT)));
      return null;
    }
    const pledging = v.state === 'balance' && !gift;
    if (pledging && value > v.balance) {
      setError(t.onlyOwed(tsh(v.balance)));
      return null;
    }
    if (method === 'mobile_money' && otherNumber) {
      const number = normalizeTzPhone(phone);
      if (number === null) {
        setError(t.badPhone);
        return null;
      }
      return { amount: value, method, phone: number, gift: !pledging };
    }
    return { amount: value, method, gift: !pledging };
  }

  async function pledge(value: number): Promise<void> {
    if (value < MIN_AMOUNT) return setError(t.smallest(tsh(MIN_AMOUNT)));
    if (value > MAX_AMOUNT) return setError(t.largest(tsh(MAX_AMOUNT)));
    setBusy('pledge');
    setError(null);
    const res = await call<ContributeView>(`${base}/pledge`, { amount: value });
    setBusy(null);
    if (!res.ok) return refuse(res);
    setView(res.data);
    setAmount('');
    return show('home');
  }

  const confirming = screen === 'waiting' && (progress?.confirming === true || active?.ask.method === 'card');
  useEffect(() => {
    setSlow(false);
    if (!confirming) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [confirming]);

  const go = useMemo(() => {
    const home = (): void => {
      hold(code, null);
      setGift(false);
      setPart(false);
      setAmount('');
      show('home');
    };
    return {
      home,
      gift: () => {
        home();
        setGift(true);
      },
    };
  }, [code, show]);
  const steps = useNextSteps(view, t, go, !confirming);

  const finishCard = useCallback(() => show('waiting'), [show]);
  const leaveCard = useCallback(() => show('home'), [show]);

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
    if (screen === 'error' || view === null) {
      return (
        <>
          <Outcome mark="alert" title={t.wrong} />
          <PrimaryButton onClick={() => window.location.reload()}>{t.retry}</PrimaryButton>
        </>
      );
    }

    const v = view;
    const couple = coupleIn(v.couple, lang);
    const date = longDate(v.weddingDate, lang);
    const giving = gift || v.state !== 'balance';
    const others = (
      <OtherWays
        accounts={v.accounts}
        channels={v.paymentChannels}
        copy={t}
        payHere={v.canPay}
        slipBase={v.proofUpload ? base : undefined}
      />
    );
    const about = (
      <>
        <PaymentList
          payments={v.payments}
          copy={t}
          lang={lang}
          onOpen={(p) => {
            setOpened(p);
            show('receipt');
          }}
        />
        <AboutWedding view={v} copy={t} lang={lang} />
      </>
    );
    const problem = error !== null && <ErrorText>{error}</ErrorText>;

    if (screen === 'waiting' && active !== null) {
      return (
        <>
          <Outcome mark={confirming ? 'done' : 'phone'} title={confirming ? t.confirming : t.checkPhone}>
            {!confirming && (
              <>
                {t.enterPin(tsh(active.amount))} {active.phoneEnding !== undefined && t.onNumber(active.phoneEnding)}
              </>
            )}
          </Outcome>
          <Rows
            rows={[
              { label: t.to, value: couple },
              { label: t.amount, value: tsh(active.amount) },
              { label: t.reference, value: active.reference },
            ]}
          />
          {confirming && (
            <>
              {slow && (
                <p role="status" className="mt-5 text-[15.5px] leading-relaxed text-ink-1">
                  {t.slow}
                </p>
              )}
              <NextSteps title={t.next} steps={steps} />
            </>
          )}
          {!confirming && (
            <>
              <p role="status" className="mt-5 text-[15.5px] text-ink-2">
                {t.waiting}
              </p>
              {problem}
              <p className="mt-8 text-center text-[15px] text-ink-2">{t.noPrompt}</p>
              <SecondButton onClick={() => void start(active.ask)} disabled={wait > 0 || busy !== null}>
                {wait > 0 ? t.againIn(countdown(wait)) : t.again}
              </SecondButton>
              <div className="mt-2 text-center">
                <TextButton
                  onClick={() => {
                    hold(code, null);
                    show('home');
                  }}
                >
                  {t.anotherWay}
                </TextButton>
              </div>
            </>
          )}
        </>
      );
    }

    if (screen === 'card' && active?.card !== undefined) {
      return (
        <>
          <Title>{active.ask.gift ? t.giftFor(couple) : t.cardNext(tsh(active.amount))}</Title>
          <Lead>{active.ask.gift ? tsh(active.amount) : t.yourPledge(couple, date)}</Lead>
          <CardFrame form={active.card} copy={t} onDone={finishCard} onCancel={leaveCard} />
          <div className="mt-3 text-center">
            <TextButton onClick={leaveCard}>{t.change}</TextButton>
          </div>
        </>
      );
    }

    if (screen === 'paid' && progress !== null) {
      const forPledge = active?.ask.gift !== true && progress.pledged > 0;
      return (
        <>
          <Outcome mark="done" title={t.thanks(v.firstName)}>
            {t.haveReceived(couple, tsh(progress.amount))} {t.receiptSent}
          </Outcome>
          {progress.receipt !== undefined && (
            <Receipt
              facts={{
                couple: v.couple,
                firstName: v.firstName,
                payment: progress.receipt,
                ...(forPledge ? { pledge: { pledged: progress.pledged, balance: progress.balance } } : {}),
              }}
              copy={t}
              lang={lang}
            />
          )}
          <NextSteps title={t.next} steps={steps} />
        </>
      );
    }

    if (screen === 'receipt' && opened !== null) {
      return (
        <>
          <Receipt facts={{ couple: v.couple, firstName: v.firstName, payment: opened }} copy={t} lang={lang} />
          <NextSteps title={t.next} steps={steps} />
        </>
      );
    }

    if (screen === 'failed' && active !== null) {
      const more = v.paymentMethods.includes('card');
      return (
        <>
          <Outcome mark="alert" title={t.failure[progress?.failure ?? 'other']}>
            {active.ask.gift ? t.nothingTakenGift : t.nothingTaken}
          </Outcome>
          <Rows
            rows={[
              { label: t.amount, value: tsh(active.amount) },
              ...(active.phoneEnding !== undefined ? [{ label: t.number, value: t.endingIn(active.phoneEnding) }] : []),
            ]}
          />
          {problem}
          <PrimaryButton onClick={() => void start(active.ask)} disabled={busy !== null}>
            {busy === 'pay' ? t.starting : t.tryAgain}
          </PrimaryButton>
          <SecondButton
            onClick={() => {
              setPart(true);
              setAmount('');
              show('home');
            }}
          >
            {t.smaller}
          </SecondButton>
          <SecondButton
            onClick={() => {
              setOtherNumber(true);
              setPhone('');
              show('home');
            }}
          >
            {more ? t.numberOrCard : t.useAnother}
          </SecondButton>
          {others}
        </>
      );
    }

    // ===== Home: what this person is here to do =====
    const methods = v.paymentMethods;
    const payWith = methods.length > 1 && (
      <>
        <Label>{t.payWith}</Label>
        <Choices
          label={t.payWith}
          value={method}
          options={methods.map((m) => ({ value: m, label: m === 'card' ? t.card : t.mobile }))}
          onChange={(m) => {
            setMethod(m);
            setError(null);
          }}
        />
      </>
    );
    const number =
      method === 'mobile_money' &&
      (otherNumber ? (
        <>
          <Label htmlFor="pay-phone">{t.numberLabel}</Label>
          <PhoneField id="pay-phone" value={phone} onChange={setPhone} />
          {v.phoneEnding !== null && <TextButton onClick={() => setOtherNumber(false)}>{t.useMine}</TextButton>}
        </>
      ) : (
        <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
          {t.promptTo} <b className="font-semibold text-ink-1">{v.phoneEnding}</b>.{' '}
          <button type="button" onClick={() => setOtherNumber(true)} className="font-semibold text-herb-700 underline">
            {t.useAnother}
          </button>
        </p>
      ));
    const test = v.canPay && !v.paymentsLive && <Note>{t.testMode}</Note>;
    const typed = parseAmountInput(amount);
    const deadline = longDate(v.deadline, lang);

    if (v.state === 'paid' && !gift) {
      return (
        <>
          <Outcome mark="done" title={v.pledged > 0 ? t.complete(v.firstName) : t.thanks(v.firstName)}>
            {v.pledged > 0 ? t.allReceived(couple, tsh(v.paid)) : t.thankGiver(couple, tsh(v.paid))}
          </Outcome>
          {v.canPay && (
            <div className="mt-8 text-center">
              <p className="text-[15.5px] text-ink-2">{t.addGift}</p>
              <SecondButton
                onClick={() => {
                  setGift(true);
                  setAmount('');
                  show('home');
                }}
              >
                {t.giveGift}
              </SecondButton>
            </div>
          )}
          {about}
        </>
      );
    }

    if (giving) {
      const first = v.state === 'none' && !gift;
      return (
        <>
          <Title>{first ? t.hello(v.firstName) : t.giftFor(couple)}</Title>
          <Lead>{first ? t.getting(couple, date) : t.giftFrom(v.firstName)}</Lead>
          {test}
          <Label htmlFor="give-amount">{first ? t.whatGive : t.amount}</Label>
          <MoneyField id="give-amount" value={amount} onChange={setAmount} big />
          <div className="mt-2.5">
            <Choices
              label={t.amount}
              value={SUGGESTED.find((s) => s === amount) ?? null}
              options={SUGGESTED.map((s) => ({ value: s, label: s }))}
              onChange={(s) => setAmount(s)}
            />
          </div>
          {v.canPay && payWith}
          {v.canPay && number}
          {problem}
          {v.canPay && (
            <PrimaryButton
              onClick={() => {
                const ask = askFrom(v, typed);
                if (ask !== null) void start(ask);
              }}
              disabled={busy !== null}
            >
              {busy === 'pay' ? t.starting : typed > 0 ? (first ? t.pay(tsh(typed)) : t.give(tsh(typed))) : t.payNow}
            </PrimaryButton>
          )}
          {first && (
            <>
              <SecondButton onClick={() => void pledge(typed)} disabled={busy !== null}>
                {busy === 'pledge' ? t.saving : t.pledgeNow}
              </SecondButton>
              <Note>
                {t.pledgeNote(couple)} {deadline !== '' && t.closes(deadline)}
              </Note>
            </>
          )}
          {gift && (
            <div className="mt-2 text-center">
              <TextButton
                onClick={() => {
                  setGift(false);
                  show('home');
                }}
              >
                {t.back}
              </TextButton>
            </div>
          )}
          {others}
          {about}
        </>
      );
    }

    const value = part ? typed : v.balance;
    return (
      <>
        <Title>{t.hello(v.firstName)}</Title>
        <Lead>{t.yourPledge(couple, date)}</Lead>
        <div className="mt-5 border-y border-bordr py-4">
          <p className="text-sm text-ink-2">{t.stillToPay}</p>
          <p className="mt-0.5 text-[33px] font-semibold leading-tight tracking-tight text-ink-1">{tsh(v.balance)}</p>
          <div className="my-2.5 h-1.5 overflow-hidden rounded-full bg-herb-100" aria-hidden>
            <div className="h-full bg-brand" style={{ width: `${Math.min(100, Math.round((v.paid / v.pledged) * 100))}%` }} />
          </div>
          <p className="flex justify-between text-sm text-ink-2">
            <span>
              {t.pledged} <b className="font-semibold text-ink-1">{v.pledged.toLocaleString('en-GB')}</b>
            </span>
            <span>
              {t.received} <b className="font-semibold text-ink-1">{v.paid.toLocaleString('en-GB')}</b>
            </span>
          </p>
        </div>
        {deadline !== '' && <Note>{t.closes(deadline)}</Note>}
        {test}
        {v.canPay && (
          <>
            <Label htmlFor={part ? 'part-amount' : undefined}>{t.howMuch}</Label>
            {part ? (
              <MoneyField
                id="part-amount"
                value={amount}
                onChange={setAmount}
                autoFocus
                aside={
                  <button
                    type="button"
                    onClick={() => {
                      setPart(false);
                      setError(null);
                    }}
                    className="min-h-[48px] shrink-0 px-3.5 text-[15px] font-semibold text-herb-700 underline"
                  >
                    {t.payAll}
                  </button>
                }
              />
            ) : (
              <Choices
                label={t.howMuch}
                value="all"
                options={[
                  { value: 'all', label: t.all(v.balance.toLocaleString('en-GB')) },
                  { value: 'part', label: t.another },
                ]}
                onChange={(c) => {
                  setPart(c === 'part');
                  setAmount('');
                }}
              />
            )}
            {payWith}
            {number}
            {problem}
            <PrimaryButton
              onClick={() => {
                const ask = askFrom(v, value);
                if (ask !== null) void start(ask);
              }}
              disabled={busy !== null}
            >
              {busy === 'pay'
                ? t.starting
                : value > 0
                  ? method === 'card'
                    ? t.cardNext(tsh(value))
                    : t.pay(tsh(value))
                  : t.payNow}
            </PrimaryButton>
          </>
        )}
        {others}
        {about}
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
