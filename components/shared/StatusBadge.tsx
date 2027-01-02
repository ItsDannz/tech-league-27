import * as React from 'react';
import {
  AlertTriangle,
  Archive,
  Ban,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  Send,
  Shield,
  ShieldAlert,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn } from '@/frontend/utils';

type BadgeVariant = NonNullable<BadgeProps['variant']>;

interface StatusMeta {
  label: string;
  variant: BadgeVariant;
  icon: React.ComponentType<{ className?: string }>;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  // Dokumen & Readiness
  valid: { label: 'Valid', variant: 'success', icon: CheckCircle2 },
  expired: { label: 'Kedaluwarsa', variant: 'danger', icon: XCircle },
  missing: { label: 'Belum Ada', variant: 'danger', icon: Ban },
  pending: { label: 'Menunggu', variant: 'warning', icon: Clock },
  lolos: { label: 'Siap', variant: 'success', icon: CheckCircle2 },
  blocked: { label: 'Diblokir', variant: 'danger', icon: ShieldAlert },
  warning: { label: 'Perlu Perbaikan', variant: 'warning', icon: AlertTriangle },

  // Rencana & Gerbang
  draft: { label: 'Draf', variant: 'neutral', icon: FileCheck2 },
  awaiting_approval: {
    label: 'Menunggu Persetujuan',
    variant: 'warning',
    icon: Clock,
  },
  locked: { label: 'Terkunci & Dieksekusi', variant: 'success', icon: Lock },
  approved: { label: 'Disetujui', variant: 'success', icon: CheckCircle2 },
  rejected: { label: 'Ditolak', variant: 'danger', icon: XCircle },
  revoked: { label: 'Dicabut', variant: 'danger', icon: ShieldAlert },
  superseded: { label: 'Digantikan (Versi Lama)', variant: 'neutral', icon: Archive },
  changes_requested: {
    label: 'Perlu Revisi',
    variant: 'warning',
    icon: AlertTriangle,
  },

  // Target margin & rekomendasi
  meets_target: { label: 'Layak (Sesuai Target)', variant: 'success', icon: CheckCircle2 },
  below_target: { label: 'Di Bawah Target', variant: 'danger', icon: AlertTriangle },
  price_adjust: { label: 'Sesuaikan Harga', variant: 'warning', icon: TrendingUp },
  delay_city: { label: 'Tunda Kota', variant: 'danger', icon: Ban },

  // Alokasi, Kit & Outbox
  preview: { label: 'Preview', variant: 'warning', icon: Clock },
  reserved: { label: 'Direservasi', variant: 'success', icon: Lock },
  released: { label: 'Dilepas', variant: 'neutral', icon: Archive },
  generated: { label: 'PDF Siap', variant: 'success', icon: FileCheck2 },
  failed: { label: 'Gagal', variant: 'danger', icon: XCircle },
  queued: { label: 'Antrean Mock', variant: 'neutral', icon: Clock },
  sent_mock: { label: 'Terkirim (Mock)', variant: 'success', icon: Send },

  // Reseller & Skema
  recommended: { label: 'Shortlist', variant: 'success', icon: CheckCircle2 },
  backup: { label: 'Cadangan', variant: 'neutral', icon: Archive },
  calon: { label: 'Calon Mitra', variant: 'neutral', icon: Clock },
  komisi: { label: 'Komisi', variant: 'secondary', icon: FileCheck2 },
  konsinyasi: { label: 'Konsinyasi', variant: 'outline', icon: FileCheck2 },

  // Sell-through
  restok: { label: 'Restok (≥70%)', variant: 'success', icon: TrendingUp },
  pantau: { label: 'Pantau (40–69%)', variant: 'warning', icon: Clock },
  promosi: { label: 'Perlu Promosi (<40%)', variant: 'danger', icon: AlertTriangle },

  // Klaim lokalisasi
  terverifikasi: { label: 'Klaim Terverifikasi', variant: 'success', icon: CheckCircle2 },
  perlu_bukti: { label: 'Klaim Tanpa Bukti', variant: 'danger', icon: ShieldAlert },

  // Agent step
  completed: { label: 'Selesai', variant: 'success', icon: CheckCircle2 },
  fallback: { label: 'Fallback Deterministik', variant: 'warning', icon: AlertTriangle },

  // Peran RBAC
  owner: { label: 'Owner', variant: 'default', icon: Shield },
  admin: { label: 'Admin Ekspansi', variant: 'secondary', icon: Shield },
  viewer: { label: 'Viewer (Baca Saja)', variant: 'neutral', icon: Shield },
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const meta = STATUS_MAP[status] ?? {
    label: status,
    variant: 'neutral' as BadgeVariant,
    icon: Clock,
  };
  const Icon = meta.icon;

  return (
    <Badge variant={meta.variant} className={cn('gap-1', className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? meta.label}</span>
    </Badge>
  );
}
