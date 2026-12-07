import type { Metadata } from 'next';
import { InvitePage } from '@/components/invite/InvitePage';
import { LegacyStoryPage, type StoryResponse } from '@/components/story/LegacyStoryPage';
import type { DesignFields, PublicStoryExtras } from '@/lib/invite/types';
import { normalise } from '@/lib/invite/wcz';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000/api/v1';

export const metadata: Metadata = {
  title: 'Web page preview',
  robots: { index: false, follow: false },
};

// The couple's own preview: built on every load, never cached, so an edit
// shows as soon as it is saved.
export const dynamic = 'force-dynamic';

type PreviewStory = StoryResponse & DesignFields & { extras?: PublicStoryExtras };

const NOTE = {
  sw: 'Onyesho la awali. Wageni wataona ukurasa huu mtakapouweka hewani kwenye Ukurasa wa Hadithi.',
  en: 'Preview. Guests see this page once you publish it on the Story page.',
} as const;

/**
 * The guest web page as it will look, before it is published: the same page
 * the slug serves, read through the couple's half-hour preview link.
 */
export default async function WebPagePreview({ params }: { params: { id: string } }) {
  const res = await fetch(`${API_BASE}/story-preview/${encodeURIComponent(params.id)}`, { cache: 'no-store' });
  const data = res.ok ? ((await res.json()) as PreviewStory) : null;

  if (data === null) {
    return (
      <main className="grid min-h-[70vh] place-items-center bg-linen px-6 py-16">
        <div className="w-full max-w-md rounded-lg border border-bordr bg-paper p-10 text-center shadow-soft">
          <h1 className="font-sans text-2xl font-bold text-ink-1">This preview has expired</h1>
          <p className="mt-3 text-sm text-ink-2">Previews last half an hour. Open a new one from your card page.</p>
        </div>
      </main>
    );
  }

  const design = data.designSaved === true && data.design != null ? normalise(data.design) : null;
  const note = data.story.published ? null : NOTE[design?.lang === 'en' ? 'en' : 'sw'];
  return (
    <>
      {note !== null && (
        <p data-preview-note className="sticky top-0 z-50 bg-herb-900 px-4 py-2 text-center font-sans text-xs text-paper">
          {note}
        </p>
      )}
      {design === null ? (
        <LegacyStoryPage data={data} guestbook={{ items: [] }} />
      ) : (
        <InvitePage
          design={design}
          token={null}
          guest={null}
          status="invited"
          reply={null}
          rsvpOpen={data.story.rsvpOpen}
          calendar={null}
          rsvpUrl={null}
          accounts={data.accounts ?? []}
          extras={data.extras ?? null}
          slug={data.story.slug}
          guestbook={[]}
          cardPngUrl={null}
        />
      )}
    </>
  );
}
