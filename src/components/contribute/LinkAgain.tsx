'use client';

import { useState } from 'react';
import { call } from '@/lib/contribute';
import type { Copy } from '@/lib/contribute-copy';
import { normalizeTzPhone } from '@/lib/phone';
import { ErrorText, Label, Note, PhoneField, PrimaryButton } from './ui';

/** "Send my link" by SMS. What it says never depends on whether the number is known. */
export function LinkAgain({ url, label, copy }: { url: string; label: string; copy: Copy }) {
  const [phone, setPhone] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const number = normalizeTzPhone(phone);
    if (number === null) return setError(copy.badPhone);
    setError(null);
    setState('sending');
    const res = await call<{ sent: boolean }>(url, { phone: number });
    if (res.ok) return setState('sent');
    setState('idle');
    return setError(res.status === 0 ? copy.offline : res.status === 429 ? copy.tooMany : copy.wrong);
  }

  if (state === 'sent') {
    return (
      <p role="status" className="mt-6 text-[15.5px] leading-relaxed text-ink-1">
        {copy.linkSent}
      </p>
    );
  }
  return (
    <div>
      <Label htmlFor="link-phone">{label}</Label>
      <PhoneField id="link-phone" value={phone} onChange={setPhone} />
      {error !== null && <ErrorText>{error}</ErrorText>}
      <PrimaryButton onClick={() => void send()} disabled={state === 'sending'}>
        {state === 'sending' ? copy.sending : copy.sendLink}
      </PrimaryButton>
      <Note>{copy.linkNote}</Note>
    </div>
  );
}
