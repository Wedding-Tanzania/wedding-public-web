Manrope, JetBrains Mono and Cormorant Garamond are licensed under the SIL Open
Font License 1.1 (https://openfontlicense.org).

The three woff2 files here are the variable-weight latin subsets that the
Google Fonts API served to `next/font/google` on 7 Dec 2026 (unchanged bytes,
renamed). They are loaded with `next/font/local` in `src/app/layout.tsx`
(Manrope, JetBrains Mono) and `src/components/card/InvitationCard.tsx`
(Cormorant Garamond), so the build never fetches from Google Fonts.

| File | Family | Weights used |
| --- | --- | --- |
| manrope-latin-wght-normal.woff2 | Manrope | 200 to 800 |
| jetbrains-mono-latin-wght-normal.woff2 | JetBrains Mono | 400, 500, 700 |
| cormorant-garamond-latin-wght-normal.woff2 | Cormorant Garamond | 500 to 700 |

Only the latin subset is kept (it covers English, Swahili and Western European
names). Characters outside it, such as Polish or Turkish letters, fall back to
the system font. Each face declares the same latin `unicode-range` Google did.

The card image renderer keeps its own WOFF copies in
`src/app/rsvp/_card-image/fonts/`.
