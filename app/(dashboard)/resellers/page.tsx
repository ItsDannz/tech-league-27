import type { Metadata } from 'next';
import { ResellerStockView } from '@/components/resellers/ResellerStockView';

export const metadata: Metadata = {
  title: 'Reseller & Stock — AI Expansion Agent',
};

export default function ResellersPage() {
  return <ResellerStockView />;
}
