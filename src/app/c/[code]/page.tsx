import type { Metadata } from 'next';
import { PersonalPage } from '@/components/contribute/PersonalPage';

/**
 * wedding.co.tz/c/<code>: one contributor's own michango page. Nothing about
 * the person is in the HTML or the preview a chat app shows, and no robot may
 * keep it: the page asks the API for itself once a person has opened it.
 */
export const metadata: Metadata = {
  title: 'Your contribution',
  description: 'Pay or pledge towards the wedding.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  referrer: 'no-referrer',
  openGraph: {
    type: 'website',
    siteName: 'Wedding by Lockwood',
    title: 'Your contribution',
    description: 'Pay or pledge towards the wedding.',
  },
};

export default function Page({ params }: { params: { code: string } }) {
  return <PersonalPage code={params.code} />;
}
