import type { Metadata } from 'next';
import { SharedPage } from '@/components/contribute/SharedPage';

/** wedding.co.tz/changia/<slug>: the michango link a couple posts in a group. */
export const metadata: Metadata = {
  title: 'Contribute to the wedding',
  description: 'Pledge or pay your michango for the wedding.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function Page({ params }: { params: { slug: string } }) {
  return <SharedPage slug={params.slug} />;
}
