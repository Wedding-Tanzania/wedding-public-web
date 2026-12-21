'use client';

import { useEffect, useRef, useState } from 'react';
import { readFrameMessage, type CardForm } from '@/lib/contribute';
import type { Copy } from '@/lib/contribute-copy';

/** How long the frame may stay silent before the payer is offered the full page. */
export const FRAME_PATIENCE_MS = 12_000;

/**
 * Malipopay's card form inside our page. The card number is typed into their
 * frame, so it never reaches us. The frame says when it is ready, when the
 * bank's 3-D Secure step needs the whole screen, and when it is finished; the
 * money itself is only believed from our own server.
 *
 * Their site answers "who may frame me" from a lookup that sometimes times
 * out, and the browser then shows an empty box with no error. So silence is
 * treated as a failure and the same payment is offered on their full page.
 */
export function CardFrame({
  form,
  copy,
  onDone,
  onCancel,
}: {
  form: CardForm;
  copy: Copy;
  onDone: () => void;
  onCancel: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(420);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [full, setFull] = useState(false);
  const { embedUrl, origin } = form;

  useEffect(() => {
    if (embedUrl === undefined || origin === undefined) return undefined;
    const timer = setTimeout(() => setSlow(true), FRAME_PATIENCE_MS);
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow) return;
      const m = readFrameMessage(e, origin as string);
      if (m === null) return;
      clearTimeout(timer);
      setReady(true);
      setSlow(false);
      if (m.type === 'resize') setHeight(m.height);
      else if (m.type === 'expand') setFull(true);
      else {
        setFull(false);
        if (m.type === 'cancel') onCancel();
        else onDone();
      }
    }
    window.addEventListener('message', onMessage);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
    };
  }, [embedUrl, origin, onDone, onCancel]);

  return (
    <div className="mt-4">
      {embedUrl !== undefined && (
        <div className={slow && !ready ? 'h-0 overflow-hidden' : 'relative rounded-[8px] border border-herb-200'}>
          {!ready && !slow && (
            <p className="absolute inset-x-0 top-6 text-center text-sm text-ink-2">{copy.cardLoading}</p>
          )}
          <iframe
            ref={frame}
            src={embedUrl}
            title={copy.card}
            allow="payment"
            className={full ? 'fixed inset-0 z-50 h-[100dvh] w-screen bg-paper' : 'relative block w-full rounded-[8px]'}
            style={full ? undefined : { height }}
          />
        </div>
      )}
      {(slow && !ready) || embedUrl === undefined ? (
        <div className="mt-3">
          {embedUrl !== undefined && <p className="text-[15px] text-ink-2">{copy.cardSlow}</p>}
          <a
            href={form.url}
            target="_blank"
            rel="noopener"
            className="mt-3 flex min-h-[54px] w-full items-center justify-center bg-herb-700 px-4 text-base font-semibold text-paper"
          >
            {copy.cardFull}
          </a>
        </div>
      ) : null}
      <p className="mt-3 text-center text-sm text-ink-2">{copy.cardAt}</p>
      {embedUrl !== undefined && (ready || !slow) && (
        <p className="mt-1 text-center text-sm text-ink-2">
          {copy.cardTrouble}{' '}
          <a href={form.url} target="_blank" rel="noopener" className="inline-block py-2 font-semibold text-herb-700 underline">
            {copy.cardFull}
          </a>
        </p>
      )}
    </div>
  );
}
