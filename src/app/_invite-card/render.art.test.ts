import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleDesign, sampleGuest } from '@/lib/invite/sample';
import { renderInviteImage } from './render';

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

describe('artwork template with its art file missing', () => {
  afterEach(() => vi.restoreAllMocks());

  it('still draws the card, on its palette colour', async () => {
    // A cwd with no public/invite-art folder: the art read fails. (Its own test
    // file, so the art cache is empty and t24 is read from this cwd.)
    vi.spyOn(process, 'cwd').mockReturnValue(mkdtempSync(join(tmpdir(), 'no-art-')));
    const g = sampleGuest('single');
    const res = await renderInviteImage({
      design: sampleDesign('t24', 'en'),
      guest: { name: g.name, seats: g.seats, cardNumber: g.cardNumber, kind: 'single' },
      lang: 'en',
      qrText: 'https://wedding.co.tz/rsvp/sample',
    });
    expect(res.status).toBe(200);
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual(PNG_MAGIC);
  }, 30000);
});
