'use client';

import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/contribute';
import { COPY } from '@/lib/contribute-copy';
import { afterTrip, hold, tripFor } from '@/lib/contribute-held';
import { LinkAgain } from './LinkAgain';
import { Outcome, Shell } from './ui';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000/api/v1';

/**
 * The bank's page replaced ours, and the payer is back. Their own link takes
 * over from here. A browser that remembers nothing (another browser, private
 * mode) is told where to look instead: this page cannot know who they are, and
 * says nothing about the payment that it has not checked.
 */
export function CardReturn() {
  const [lost, setLost] = useState(false);
  const [lang, setLang] = useState<Lang>('sw');
  const t = COPY[lang];

  useEffect(() => {
    const { search } = window.location;
    const trip = tripFor(new URLSearchParams(search).get('order'));
    if (trip === null) {
      setLost(true);
      return;
    }
    const next = afterTrip(search, trip);
    hold(trip.code, next.wait);
    window.location.replace(next.path);
  }, []);

  return (
    <div lang={lang}>
      <Shell copy={t} onLanguage={() => setLang((l) => (l === 'sw' ? 'en' : 'sw'))}>
        {lost ? (
          <>
            <Outcome mark="link" title={t.backTitle}>
              {t.backNote}
            </Outcome>
            <LinkAgain url={`${API_BASE}/contribute/link`} label={t.linkAgain} copy={t} />
          </>
        ) : (
          <p role="status" className="py-16 text-center text-[15px] text-ink-2">
            {t.loading}
          </p>
        )}
      </Shell>
    </div>
  );
}
