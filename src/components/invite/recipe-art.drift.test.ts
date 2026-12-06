import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * recipe-art.tsx is one file kept byte for byte in two repos: here and in
 * wedding-couple-app (src/components/invite-card/recipe-art.tsx), where it is
 * edited. Copy it here after a change and update RECIPE_ART_SHA256 in both
 * repos' tests.
 */
const RECIPE_ART_SHA256 = '7725f3cc14ca1ffcd53d17f83e1ebc6f82679261f49cb6b4847af5090c9d6fc6';
const SELF = resolve(process.cwd(), 'src/components/invite/recipe-art.tsx');

describe('recipe-art.tsx stays the same file in both repos', () => {
  it('matches the pinned hash (update it in both repos with the copy)', () => {
    const sha = createHash('sha256').update(readFileSync(SELF)).digest('hex');
    expect(sha).toBe(RECIPE_ART_SHA256);
  });

  // Locally the couple-app checkout sits next to this one; CI has only this repo, so it skips.
  const twin = join(resolve(process.cwd(), '..'), basename(process.cwd()).replace('public-web', 'couple-app'), 'src/components/invite-card/recipe-art.tsx');
  it.skipIf(!existsSync(twin))('is identical to the couple-app copy next to this checkout', () => {
    expect(readFileSync(twin, 'utf8')).toBe(readFileSync(SELF, 'utf8'));
  });
});
