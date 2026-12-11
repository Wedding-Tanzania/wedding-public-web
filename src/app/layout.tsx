import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { SiteNav } from '@/components/SiteNav';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteBeacon } from '@/components/SiteBeacon';

// Fonts are committed in src/fonts (see LICENSE.md there), never fetched from
// Google Fonts at build time: that fetch failed deploys on 6 and 7 Dec 2026.
// Each file is the variable latin subset Google served before; one face per
// weight keeps the same weights the Google loader declared.
const manrope = localFont({
  src: [
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '200', style: 'normal' },
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '300', style: 'normal' },
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '700', style: 'normal' },
    { path: '../fonts/manrope-latin-wght-normal.woff2', weight: '800', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-manrope',
  // The latin range Google declared for these files: they hold no other glyphs.
  declarations: [{ prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' }],
});

// CLAUDE.md notes JetBrains Mono has no SemiBold; we substitute Bold where 600 was used.
const jetbrains = localFont({
  src: [
    { path: '../fonts/jetbrains-mono-latin-wght-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/jetbrains-mono-latin-wght-normal.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/jetbrains-mono-latin-wght-normal.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-jetbrains',
  // The latin range Google declared for these files: they hold no other glyphs.
  declarations: [{ prop: 'unicode-range', value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' }],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'https://wedding.co.tz';

const SITE_DESCRIPTION =
  "East Africa's dedicated wedding planning platform. Verified vendors, bookings, budget, guest list, and a personalised wedding website. One place, every stage.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Wedding by Lockwood · Plan your perfect day',
    template: '%s | Wedding by Lockwood',
  },
  description: SITE_DESCRIPTION,
  applicationName: 'Wedding by Lockwood',
  authors: [{ name: 'Lockwood Technology Tanzania', url: SITE_URL }],
  keywords: [
    'wedding tanzania',
    'wedding planning',
    'east africa wedding',
    'wedding vendors',
    'wedding budget',
    'changisha',
    'mchango',
    'lipa namba',
    'malipopay',
  ],
  openGraph: {
    type: 'website',
    locale: 'en_TZ',
    siteName: 'Wedding by Lockwood',
    url: '/',
    title: 'Wedding by Lockwood · Plan your perfect day',
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Wedding by Lockwood',
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
};

export const viewport: Viewport = {
  themeColor: '#4F6A42',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${jetbrains.variable}`}>
      <body className="bg-linen text-ink-1 min-h-screen antialiased font-sans">
        <SiteNav />
        {children}
        <SiteFooter />
        <SiteBeacon />
      </body>
    </html>
  );
}
