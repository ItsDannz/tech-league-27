'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Calculator,
  Compass,
  LayoutDashboard,
  LogOut,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SyntheticBadge } from '@/components/shared/SyntheticBadge';
import { ErrorNotice, PageSkeleton } from '@/components/shared/StateNotice';
import { useWorkspace } from '@/frontend/workspace-context';
import { cn } from '@/frontend/utils';
import { normalizeApiError } from '@/frontend/api-client';

const NAV_ITEMS = [
  {
    href: '/dashboard',
    label: 'Rollout Dashboard',
    subtitle: 'Prioritas kota & sell-through',
    icon: LayoutDashboard,
  },
  {
    href: '/products',
    label: 'Product & Readiness',
    subtitle: '3 SKU, dokumen & audit',
    icon: PackageCheck,
  },
  {
    href: '/pricing',
    label: 'Pricing & Localization',
    subtitle: 'Simulator landed & draf lokal',
    icon: Calculator,
  },
  {
    href: '/resellers',
    label: 'Reseller & Stock',
    subtitle: '12 mitra, alokasi, PDF & outbox',
    icon: Store,
  },
  {
    href: '/approvals',
    label: 'Approval & Timeline',
    subtitle: '3 gerbang, trace agen & audit',
    icon: ShieldCheck,
  },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    brand,
    plans,
    selectedPlanId,
    selectPlan,
    loading,
    error,
    refreshAll,
    resetDemo,
    logout,
  } = useWorkspace();

  const [resetDialogOpen, setResetDialogOpen] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [resetFeedback, setResetFeedback] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [loggingOut, setLoggingOut] = React.useState(false);

  const canResetDemo = user?.peran === 'owner' || user?.peran === 'admin';

  const handleConfirmReset = async () => {
    setResetting(true);
    setResetFeedback(null);
    try {
      const res = await resetDemo();
      setResetFeedback({
        type: 'success',
        text: `Data demo berhasil dikembalikan ke baseline (${res.seeded.brand} brand, ${res.seeded.products} SKU, ${res.seeded.cities} kota, ${res.seeded.resellers} reseller).`,
      });
      setResetDialogOpen(false);
    } catch (err) {
      const norm = normalizeApiError(err);
      setResetFeedback({
        type: 'error',
        text: `[${norm.code}] ${norm.message}`,
      });
    } finally {
      setResetting(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar tetap untuk desktop ≥1280px */}
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-border bg-card">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground">
              AI Expansion Agent
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              Ekspansi Brand Lokal · MVP
            </p>
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-2">
            <SyntheticBadge label="Data Sintetis (Mock)" />
            <span className="text-[11px] text-amber-900/90">
              Tanpa PII & transaksi nyata
            </span>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group flex items-start gap-2.5 rounded-md px-3 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-foreground hover:bg-secondary hover:text-secondary-foreground',
                )}
              >
                <Icon
                  className={cn(
                    'mt-0.5 h-4 w-4 shrink-0',
                    isActive
                      ? 'text-primary-foreground'
                      : 'text-muted-foreground group-hover:text-primary',
                  )}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium leading-tight">
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 block truncate text-[11px]',
                      isActive ? 'text-blue-100' : 'text-muted-foreground',
                    )}
                  >
                    {item.subtitle}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        <Separator />

        {/* Info user & peran aktif */}
        <div className="space-y-3 p-4">
          {user ? (
            <div className="space-y-1.5 rounded-md border border-border bg-background/70 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-foreground">
                  {user.nama}
                </p>
                <StatusBadge status={user.peran} />
              </div>
              <p className="truncate font-data text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Memuat profil sesi…</p>
          )}

          <div className="flex flex-col gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start"
              disabled={!canResetDemo || loading}
              title={
                canResetDemo
                  ? 'Kembalikan seluruh data demo ke baseline seed'
                  : 'Hanya peran Owner atau Admin yang dapat mereset data demo'
              }
              onClick={() => setResetDialogOpen(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Data Demo</span>
            </Button>
            {!canResetDemo && user ? (
              <p className="text-[11px] text-muted-foreground">
                Mode Viewer: Reset Demo & mutasi dinonaktifkan.
              </p>
            ) : null}

            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground hover:text-destructive"
              disabled={loggingOut}
              onClick={handleLogout}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loggingOut ? 'Keluar…' : 'Keluar Sesi'}</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Konten utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card/95 px-6 py-3 backdrop-blur-xs">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Brand Aktif
            </span>
            <span className="truncate text-sm font-semibold text-foreground">
              {brand ? brand.nama_brand : 'Memuat brand…'}
            </span>
            <SyntheticBadge label="Demo Sintetis" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Versi Rencana:
              </span>
              {plans.length > 0 ? (
                <Select
                  value={selectedPlanId ?? undefined}
                  onValueChange={selectPlan}
                >
                  <SelectTrigger
                    aria-label="Pilih versi rencana ekspansi"
                    className="h-8 w-64 text-xs"
                  >
                    <SelectValue placeholder="Pilih rencana" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className="font-data">v{p.versi}</span> · {p.status} ·{' '}
                        {p.id.slice(0, 8)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className="rounded-md border border-dashed border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
                  Belum ada rencana tersimpan
                </span>
              )}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => void refreshAll()}
              disabled={loading}
              aria-label="Muat ulang seluruh data"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 p-6">
          {resetFeedback ? (
            <Alert variant={resetFeedback.type === 'success' ? 'success' : 'destructive'}>
              <div className="flex w-full items-start justify-between gap-3">
                <div>
                  <AlertTitle>
                    {resetFeedback.type === 'success'
                      ? 'Reset Data Demo Berhasil'
                      : 'Reset Data Demo Gagal'}
                  </AlertTitle>
                  <AlertDescription>{resetFeedback.text}</AlertDescription>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setResetFeedback(null)}
                >
                  Tutup
                </Button>
              </div>
            </Alert>
          ) : null}

          {loading ? (
            <PageSkeleton />
          ) : error ? (
            <ErrorNotice error={error} onRetry={() => void refreshAll()} />
          ) : (
            children
          )}
        </main>
      </div>

      {/* Dialog konfirmasi Reset Demo */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Data Demo ke Baseline?</DialogTitle>
            <DialogDescription>
              Aksi ini memanggil <code className="font-data">POST /api/demo/reset</code>{' '}
              untuk mengembalikan seluruh data sintetis (1 brand, 3 SKU, 4 kota, 12
              reseller, tarif logistik versi 1) ke kondisi awal. Seluruh rencana,
              simulasi ongkir, dan keputusan sementara akan dibersihkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setResetDialogOpen(false)}
              disabled={resetting}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleConfirmReset()}
              disabled={resetting}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{resetting ? 'Mereset…' : 'Ya, Reset Baseline'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
