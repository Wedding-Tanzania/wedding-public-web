'use client';

import { clock, longDate, type ContributeView, type Lang, type Place } from '@/lib/contribute';
import type { Copy } from '@/lib/contribute-copy';

function PlaceRow({ label, place, copy, lang }: { label: string; place: Place; copy: Copy; lang: Lang }) {
  const time = clock(place.time, lang);
  return (
    <div className="border-b border-bordr py-3">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-0.5 text-[15.5px] font-semibold text-ink-1">{place.name}</p>
      {place.address !== undefined && <p className="text-[15px] text-ink-2">{place.address}</p>}
      <p className="mt-1 flex items-center justify-between gap-3 text-[15px] text-ink-2">
        <span>{time}</span>
        {place.mapUrl !== undefined && (
          <a href={place.mapUrl} target="_blank" rel="noopener" className="py-1.5 font-semibold text-herb-700 underline">
            {copy.map}
          </a>
        )}
      </p>
    </div>
  );
}

/** The wedding itself, under the payment, so one link in the SMS answers both questions. */
export function AboutWedding({ view, copy, lang }: { view: ContributeView; copy: Copy; lang: Lang }) {
  const { ceremony, reception, pageUrl } = view.wedding;
  const date = longDate(view.weddingDate, lang);
  if (date === '' && ceremony === undefined && reception === undefined) return null;
  return (
    <section className="mt-6 border-t border-bordr pt-5">
      <h2 className="text-lg font-semibold text-ink-1">{copy.about}</h2>
      {date !== '' && (
        <div className="border-b border-bordr py-3">
          <p className="text-sm text-ink-2">{copy.when}</p>
          <p className="mt-0.5 text-[15.5px] font-semibold text-ink-1">{date}</p>
        </div>
      )}
      {ceremony !== undefined && <PlaceRow label={reception === undefined ? copy.place : copy.ceremony} place={ceremony} copy={copy} lang={lang} />}
      {reception !== undefined && <PlaceRow label={copy.reception} place={reception} copy={copy} lang={lang} />}
      {pageUrl !== undefined && (
        <a
          href={pageUrl}
          className="mt-4 flex min-h-[52px] items-center justify-center border border-herb-700 text-base font-semibold text-herb-700"
        >
          {copy.page}
        </a>
      )}
    </section>
  );
}
