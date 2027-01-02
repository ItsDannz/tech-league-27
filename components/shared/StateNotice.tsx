'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { normalizeApiError } from '@/frontend/api-client';

export interface PageHeaderProps {
  title: string;
  description: string;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  badges,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
          {badges}
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface ErrorNoticeProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}

export function ErrorNotice({
  error,
  title = 'Gagal memuat atau memproses data',
  onRetry,
}: ErrorNoticeProps) {
  const normalized = normalizeApiError(error);
  const isAuthError = normalized.code === 'UNAUTHENTICATED' || normalized.status === 401;

  return (
    <Alert variant="destructive" tabIndex={-1}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
      <div className="flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <AlertTitle>{title}</AlertTitle>
          <Badge variant="danger" className="font-data text-[11px]">
            {normalized.code}
          </Badge>
        </div>
        <AlertDescription>
          <p className="font-medium text-red-950">{normalized.message}</p>
          <p className="mt-0.5 text-red-900/90">{normalized.hint}</p>
        </AlertDescription>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isAuthError ? (
            <Button asChild size="sm" variant="destructive">
              <Link href="/login">Masuk Kembali</Link>
            </Button>
          ) : null}
          {onRetry ? (
            <Button size="sm" variant="outline" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coba Lagi</span>
            </Button>
          ) : null}
        </div>
      </div>
    </Alert>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat halaman">
      <div className="space-y-2 border-b border-border pb-4">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}
