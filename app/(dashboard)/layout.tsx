import type { ReactNode } from 'react';
import { WorkspaceProvider } from '@/frontend/workspace-context';
import { AppShell } from '@/components/shared/AppShell';

export default function DashboardGroupLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
