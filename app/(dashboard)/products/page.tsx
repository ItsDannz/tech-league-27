import type { Metadata } from 'next';
import { ProductsReadinessView } from '@/components/products/ProductsReadinessView';

export const metadata: Metadata = {
  title: 'Product & Readiness — AI Expansion Agent',
};

export default function ProductsPage() {
  return <ProductsReadinessView />;
}
