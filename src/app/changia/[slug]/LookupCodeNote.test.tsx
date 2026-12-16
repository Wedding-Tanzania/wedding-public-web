import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LookupCodeNote } from './LookupCodeNote';

const html = renderToStaticMarkup(
  <LookupCodeNote phone="0713 445 566" busy={false} onResend={() => undefined} />,
);

describe('LookupCodeNote', () => {
  it('does not claim a code was sent, because the API never says', () => {
    expect(html).not.toContain('We sent');
    expect(html).toContain('If 0713 445 566 has an open pledge here');
  });

  it('offers another code, held back while the API would ignore it', () => {
    expect(html).toContain('send it again in 30s');
    expect(html).toContain('disabled=""');
  });
});
