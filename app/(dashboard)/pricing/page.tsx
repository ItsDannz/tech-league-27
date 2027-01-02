import type { Metadata } from 'next';
import { PricingLocalizationView } from '@/components/pricing/PricingLocalizationView';

export const metadata: Metadata = {
  title: 'Pricing & Localization — AI Expansion Agent',
};

export default function PricingPage() {
  return <PricingLocalizationView />;
}
