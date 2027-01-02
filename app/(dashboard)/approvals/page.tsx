import type { Metadata } from 'next';
import { ApprovalCenterView } from '@/components/approvals/ApprovalCenterView';

export const metadata: Metadata = {
  title: 'Approval Center & Agent Timeline — AI Expansion Agent',
};

export default function ApprovalsPage() {
  return <ApprovalCenterView />;
}
