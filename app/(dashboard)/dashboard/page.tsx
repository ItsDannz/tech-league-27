import type { Metadata } from 'next';
import { RolloutDashboardView } from '@/components/dashboard/RolloutDashboardView';

export const metadata: Metadata = {
  title: 'Rollout Dashboard — AI Expansion Agent',
};

export default function DashboardPage() {
  return <RolloutDashboardView />;
}
