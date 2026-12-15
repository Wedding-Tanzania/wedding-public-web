'use client';

import { useEffect, useState } from 'react';

/** The API sends one code per number every 30 seconds and ignores the rest. */
export const RESEND_WAIT_SECONDS = 30;

/**
 * What the page can honestly say after asking for a code. The API answers the
 * same whether or not the number has a pledge, so that nobody holding the link
 * can find out who has given. "We sent a code" was therefore a guess, and a
 * false one for a mistyped number or a text that failed to go out.
 */
export function LookupCodeNote({
  phone,
  busy,
  onResend,
}: {
  phone: string;
  busy: boolean;
  onResend: () => void;
}) {
  const [wait, setWait] = useState(RESEND_WAIT_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  return (
    <div className="space-y-2 text-sm text-ink-2">
      <p>
        If {phone} has an open pledge here, a six-digit code is on its way by SMS. It can take a
        minute to arrive.
      </p>
      <p>
        No code? Check that this is the number you pledged with, or{' '}
        <button
          type="button"
          onClick={onResend}
          disabled={busy || wait > 0}
          className="text-herb-700 underline disabled:text-ink-3 disabled:no-underline"
        >
          {wait > 0 ? `send it again in ${wait}s` : 'send it again'}
        </button>
        .
      </p>
    </div>
  );
}
