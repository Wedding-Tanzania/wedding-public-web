import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import WebPagePreview from './page';

const story = (published: boolean) => ({
  story: {
    id: 's1',
    tenantId: 't1',
    slug: 'amina-na-juma',
    galleryImageUrls: [],
    schedule: [],
    weddingParty: [],
    faqs: [],
    rsvpOpen: true,
    published,
  },
  couple: { partnerA: 'Amina Hassan', partnerB: 'Juma Ali', weddingDate: '2026-12-12T00:00:00.000Z' },
  design: { tpl: 't24', lang: 'en', names: { a: 'Amina', b: 'Juma' }, date: '2026-12-12', code: '0468' },
  designSaved: true,
  accounts: [],
  preview: true,
});

function answer(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function html(id = 'link-id'): Promise<string> {
  return renderToStaticMarkup(await WebPagePreview({ params: { id } }));
}

afterEach(() => vi.unstubAllGlobals());

describe('the web page preview before it is published', () => {
  it('draws the guest page from the preview link, never cached, with a preview note', async () => {
    const fetchMock = answer(200, story(false));
    const out = await html('abc_123');
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/story-preview\/abc_123$/), { cache: 'no-store' });
    expect(out).toContain('data-preview-note');
    expect(out).toContain('Guests see this page once you publish it');
    expect(out).toContain('Amina');
  });

  it('drops the note once the page is published', async () => {
    answer(200, story(true));
    expect(await html()).not.toContain('data-preview-note');
  });

  it('says the link has expired when the API no longer knows it', async () => {
    answer(404, { code: 'PREVIEW_EXPIRED' });
    expect(await html()).toContain('This preview has expired');
  });
});
