import type { Metadata } from 'next';
import { CardReturn } from '@/components/contribute/CardReturn';

/** Where Malipopay sends a card payer after the bank's page. */
export const metadata: Metadata = {
  title: 'Your contribution',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  referrer: 'no-referrer',
};

export default function Page() {
  return <CardReturn />;
}
