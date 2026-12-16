'use client';

import type { ReactNode } from 'react';
import { formatLocal, localDigits } from '@/lib/phone';
import type { Copy } from '@/lib/contribute-copy';

/**
 * The parts every contribution screen is built from. Text in a field is 16px
 * on purpose: iPhone zooms the whole page in on anything smaller, which is
 * what cut the old page off at both edges.
 */
const HIDE_SITE_CHROME =
  'body:has([data-contribute]) > header, body:has([data-contribute]) > footer { display: none; }';

export function Shell({ copy, onLanguage, children }: { copy: Copy; onLanguage: () => void; children: ReactNode }) {
  return (
    <main data-contribute className="flex min-h-[100dvh] flex-col bg-linen">
      <style dangerouslySetInnerHTML={{ __html: HIDE_SITE_CHROME }} />
      <div className="mx-auto flex w-full max-w-md items-center justify-between px-5 py-3">
        <span className="flex items-center gap-2.5 text-base text-herb-800">
          <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-brand">
            <svg width="19" height="19" viewBox="0 0 32 32" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden>
              <circle cx="13" cy="16" r="8" />
              <circle cx="19" cy="16" r="8" />
            </svg>
          </span>
          Wedding
        </span>
        <button type="button" onClick={onLanguage} className="min-h-[44px] px-1 text-sm font-medium text-herb-700 underline">
          {copy.other}
        </button>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col rounded-t-[18px] border border-b-0 border-bordr bg-paper px-5 pb-8 pt-6 sm:mb-10 sm:flex-none sm:rounded-b-[18px] sm:border-b sm:px-7">
        {children}
      </div>
    </main>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="text-[25px] font-medium leading-[1.22] tracking-tight text-ink-1">{children}</h1>;
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-2">{children}</p>;
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return htmlFor === undefined ? (
    <p className="mb-2 mt-5 text-sm font-semibold text-ink-1">{children}</p>
  ) : (
    <label htmlFor={htmlFor} className="mb-2 mt-5 block text-sm font-semibold text-ink-1">
      {children}
    </label>
  );
}

const FIELD = 'w-full rounded-[8px] border border-ink-4 bg-paper px-3.5 py-3 text-base text-ink-1 outline-none focus:border-brand';

export function TextField({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  return (
    <input
      id={id}
      className={FIELD}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoComplete={autoComplete}
    />
  );
}

export function MoneyField({
  id,
  value,
  onChange,
  big = false,
  autoFocus = false,
  aside,
}: {
  id: string;
  /** Digits with separators, as typed. */
  value: string;
  onChange: (next: string) => void;
  big?: boolean;
  autoFocus?: boolean;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-center rounded-[8px] border border-ink-4 bg-paper pl-3.5 focus-within:border-brand">
      <span className={big ? 'text-2xl font-semibold text-ink-1' : 'text-base text-ink-1'}>TSh</span>
      <input
        id={id}
        className={`min-w-0 flex-1 bg-transparent py-3 pl-2 pr-3 text-ink-1 outline-none ${big ? 'text-2xl font-semibold' : 'text-base'}`}
        value={value}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
          onChange(digits === '' ? '' : Number(digits).toLocaleString('en-GB'));
        }}
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
      />
      {aside}
    </div>
  );
}

/** Flag, code and the nine digits, kept apart so +255 cannot be deleted by accident. */
export function PhoneField({ id, value, onChange }: { id: string; value: string; onChange: (digits: string) => void }) {
  return (
    <div className="flex gap-2">
      <span className="flex shrink-0 items-center gap-1.5 rounded-[8px] border border-ink-4 bg-herb-50 px-3 text-base text-ink-1">
        <span aria-hidden>🇹🇿</span>+255
      </span>
      <input
        id={id}
        className={FIELD}
        value={formatLocal(localDigits(value))}
        onChange={(e) => onChange(localDigits(e.target.value))}
        placeholder="755 123 456"
        inputMode="tel"
        autoComplete="tel-national"
      />
    </div>
  );
}

export function PrimaryButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-5 min-h-[54px] w-full bg-herb-700 px-4 text-base font-semibold text-paper hover:bg-herb-800 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function SecondButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-2.5 min-h-[54px] w-full border border-herb-700 bg-paper px-4 text-base font-semibold text-herb-700 hover:bg-herb-50 disabled:border-ink-4 disabled:text-ink-3"
    >
      {children}
    </button>
  );
}

export function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="py-2 text-[15px] font-semibold text-herb-700 underline">
      {children}
    </button>
  );
}

export function Choices<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : options.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-[50px] px-2 text-[15px] font-semibold text-ink-1 ${
              on ? 'border-2 border-brand bg-herb-100' : 'border border-herb-200 bg-paper hover:bg-herb-50'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Rows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="mt-6">
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-bordr py-3 text-[15.5px]">
          <dt className="text-ink-2">{r.label}</dt>
          <dd className="text-right font-semibold text-ink-1">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const MARK = {
  done: { bg: 'bg-herb-100', ink: '#3A4F32', path: <path d="M5 12.5l4.5 4.5L19 7.5" /> },
  phone: {
    bg: 'bg-herb-100',
    ink: '#3A4F32',
    path: (
      <>
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <path d="M11 18h2" />
      </>
    ),
  },
  clock: {
    bg: 'bg-linen',
    ink: '#4A5840',
    path: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
  },
  alert: { bg: 'bg-due-bg', ink: '#8E5429', path: <path d="M12 7v6M12 17v.01" /> },
  link: {
    bg: 'bg-linen',
    ink: '#4A5840',
    path: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  },
} as const;

/** The centred mark, heading and line that open a result screen. */
export function Outcome({ mark, title, children }: { mark: keyof typeof MARK; title: string; children?: ReactNode }) {
  const m = MARK[mark];
  return (
    <div className="pt-4 text-center">
      <span className={`mx-auto mb-5 grid h-[66px] w-[66px] place-items-center rounded-full ${m.bg}`}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={m.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {m.path}
        </svg>
      </span>
      <Title>{title}</Title>
      {children !== undefined && <Lead>{children}</Lead>}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-sm leading-relaxed text-ink-2">{children}</p>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-4 rounded-[8px] bg-due-bg px-3.5 py-3 text-[15px] text-[#7A4520]">
      {children}
    </p>
  );
}
