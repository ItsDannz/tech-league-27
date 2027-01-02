'use client';

import * as React from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Edit3,
  FileJson,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SyntheticBadge } from '@/components/shared/SyntheticBadge';
import { AgentStep } from '@/components/shared/AgentStep';
import {
  EmptyState,
  ErrorNotice,
  PageHeader,
} from '@/components/shared/StateNotice';
import { useWorkspace } from '@/frontend/workspace-context';
import { monitoringApi, plansApi } from '@/frontend/api-client';
import {
  buildAgentTimelineAdapter,
  clearLocalGateDecisions,
  loadLocalGateDecisions,
  recordLocalGateDecision,
} from '@/frontend/agent-adapter';
import { formatDateTimeId, shortHash } from '@/frontend/format';
import type {
  ApprovalRow,
  AuditLog,
  GateDecisionAction,
  LocalGateDecision,
} from '@/frontend/types';

const GATE_META: Record<
  1 | 2 | 3,
  { title: string; subtitle: string; consequence: string }
> = {
  1: {
    title: 'Gerbang 1 — Harga, Margin & Prioritas Kota',
    subtitle: 'Verifikasi harga landed, asumsi tarif logistik, target margin brand & reseller, serta urutan kota.',
    consequence: 'Publikasi harga dan pembuatan kit ditahan sebelum Gerbang 1 disetujui.',
  },
  2: {
    title: 'Gerbang 2 — Klaim, Izin, Sertifikasi & Draf Lokalisasi',
    subtitle: 'Verifikasi dokumen BPOM, Halal, label, bukti klaim, serta draf konten lokalisasi per kota.',
    consequence: 'Konten promosi dan penilaian reseller ditahan sebelum Gerbang 2 disetujui.',
  },
  3: {
    title: 'Gerbang 3 — Reseller Terpilih, Komisi & Alokasi Stok',
    subtitle: 'Persetujuan shortlist reseller, skema komisi/konsinyasi (reseller_terms), alokasi stok & kebutuhan kas.',
    consequence: 'Reservasi stok, kit PDF, dan onboarding outbox tidak berjalan sebelum Gerbang 3 disetujui.',
  },
};

function summarizePayload(payload: Record<string, unknown>): Array<{ label: string; value: string }> {
  const summary: Array<{ label: string; value: string }> = [];
  if (Array.isArray(payload.pricing_scenarios)) {
    summary.push({
      label: 'Skenario Harga',
      value: `${payload.pricing_scenarios.length} item`,
    });
  }
  if (Array.isArray(payload.city_scores)) {
    summary.push({
      label: 'Skor Kota',
      value: `${payload.city_scores.length} kota`,
    });
  }
  if (Array.isArray(payload.readiness_audits)) {
    summary.push({
      label: 'Audit Kesiapan',
      value: `${payload.readiness_audits.length} kombinasi`,
    });
  }
  if (Array.isArray(payload.documents)) {
    summary.push({
      label: 'Dokumen Kepatuhan',
      value: `${payload.documents.length} dokumen`,
    });
  }
  if (Array.isArray(payload.localizations)) {
    summary.push({
      label: 'Draf Lokalisasi',
      value: `${payload.localizations.length} draf`,
    });
  }
  if (Array.isArray(payload.reseller_terms)) {
    summary.push({
      label: 'Skema Reseller',
      value: `${payload.reseller_terms.length} mitra`,
    });
  }
  if (Array.isArray(payload.stock_allocations)) {
    summary.push({
      label: 'Alokasi Stok',
      value: `${payload.stock_allocations.length} baris`,
    });
  }
  if (
    payload.recommendation &&
    typeof payload.recommendation === 'object' &&
    'recommendation' in payload.recommendation
  ) {
    summary.push({
      label: 'Rekomendasi Ongkir',
      value: String(
        (payload.recommendation as { recommendation?: string }).recommendation ?? '—',
      ),
    });
  }
  return summary;
}

function compactJsonPreview(value: unknown): string {
  if (value === null || value === undefined) return '—';
  try {
    const str = JSON.stringify(value);
    return str.length > 120 ? `${str.slice(0, 120)}…` : str;
  } catch {
    return String(value);
  }
}

export function ApprovalCenterView() {
  const {
    user,
    cities,
    products,
    selectedPlanId,
    planDetail,
    refreshCurrentPlan,
  } = useWorkspace();

  const [approvals, setApprovals] = React.useState<ApprovalRow[]>([]);
  const [approvalsLoading, setApprovalsLoading] = React.useState(false);
  const [approvalsError, setApprovalsError] = React.useState<unknown>(null);

  const [auditLogs, setAuditLogs] = React.useState<AuditLog[]>([]);
  const [auditScope, setAuditScope] = React.useState<'plan' | 'all'>('plan');
  const [auditLoading, setAuditLoading] = React.useState(false);
  const [auditError, setAuditError] = React.useState<unknown>(null);

  const [comments, setComments] = React.useState<Record<string, string>>({});
  const [localDecisions, setLocalDecisions] = React.useState<
    Record<string, LocalGateDecision>
  >({});
  const [decisionFeedback, setDecisionFeedback] = React.useState<{
    type: 'success' | 'error';
    code?: string;
    message: string;
  } | null>(null);
  const [copiedHashId, setCopiedHashId] = React.useState<string | null>(null);

  const isOwner = user?.peran === 'owner';

  const loadApprovals = React.useCallback(async () => {
    if (!selectedPlanId) {
      setApprovals([]);
      setApprovalsError(null);
      return;
    }
    setApprovalsLoading(true);
    setApprovalsError(null);
    try {
      const list = await plansApi.getApprovals(selectedPlanId);
      setApprovals(list);
    } catch (err) {
      setApprovalsError(err);
    } finally {
      setApprovalsLoading(false);
    }
  }, [selectedPlanId]);

  const loadAuditLogs = React.useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const planFilter = auditScope === 'plan' ? selectedPlanId ?? undefined : undefined;
      const list = await monitoringApi.getAuditLogs(planFilter);
      setAuditLogs(list);
    } catch (err) {
      setAuditError(err);
    } finally {
      setAuditLoading(false);
    }
  }, [auditScope, selectedPlanId]);

  React.useEffect(() => {
    void loadApprovals();
    if (selectedPlanId) {
      setLocalDecisions(loadLocalGateDecisions(selectedPlanId));
    } else {
      setLocalDecisions({});
    }
    setDecisionFeedback(null);
  }, [loadApprovals, selectedPlanId]);

  React.useEffect(() => {
    void loadAuditLogs();
  }, [loadAuditLogs]);

  const latestByGate = React.useMemo(() => {
    const map = new Map<1 | 2 | 3, ApprovalRow>();
    for (const row of approvals) {
      const existing = map.get(row.gerbang);
      if (!existing || row.versi_kejadian > existing.versi_kejadian) {
        map.set(row.gerbang, row);
      }
    }
    return map;
  }, [approvals]);

  const historyByGate = React.useMemo(() => {
    const map = new Map<1 | 2 | 3, ApprovalRow[]>();
    for (const row of approvals) {
      const list = map.get(row.gerbang) ?? [];
      list.push(row);
      map.set(row.gerbang, list);
    }
    return map;
  }, [approvals]);

  const agentRun = React.useMemo(
    () =>
      buildAgentTimelineAdapter({
        planDetail,
        products,
        cities,
        localDecisions,
      }),
    [cities, localDecisions, planDetail, products],
  );

  const handleCopyHash = async (gateId: string, hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHashId(gateId);
      setTimeout(() => setCopiedHashId(null), 1500);
    } catch {
      // abaikan jika clipboard diblokir browser
    }
  };

  const handleDecide = (gate: ApprovalRow, action: GateDecisionAction) => {
    if (!user) return;
    setDecisionFeedback(null);

    const res = recordLocalGateDecision({
      gate,
      allGates: approvals,
      action,
      comment: comments[gate.id] ?? '',
      actor: user,
    });

    if (!res.ok) {
      setDecisionFeedback({
        type: 'error',
        code: res.code,
        message: res.message,
      });
      return;
    }

    setLocalDecisions((prev) => ({
      ...prev,
      [gate.id]: res.decision,
    }));
    setDecisionFeedback({
      type: 'success',
      message: `Keputusan "${action === 'approve' ? 'Setujui' : action === 'reject' ? 'Tolak' : 'Minta Ubah'}" untuk Gerbang ${gate.gerbang} dicatat pada sesi adapter sementara (menunggu endpoint mutasi app/api/agent/** untuk persistensi DB).`,
    });
  };

  const handleClearLocalSimulation = () => {
    if (!selectedPlanId) return;
    clearLocalGateDecisions(selectedPlanId);
    setLocalDecisions({});
    setDecisionFeedback(null);
  };

  const auditColumns = React.useMemo<DataTableColumn<AuditLog>[]>(
    () => [
      {
        key: 'waktu',
        header: 'Waktu',
        sortValue: (row) => row.waktu,
        render: (row) => (
          <span className="font-data text-xs text-muted-foreground whitespace-nowrap">
            {formatDateTimeId(row.waktu)}
          </span>
        ),
      },
      {
        key: 'aksi',
        header: 'Aksi',
        sortValue: (row) => row.aksi,
        render: (row) => (
          <Badge variant="secondary" className="font-data text-[11px]">
            {row.aksi}
          </Badge>
        ),
      },
      {
        key: 'entity',
        header: 'Entitas & ID',
        sortValue: (row) => row.entity,
        render: (row) => (
          <div>
            <p className="font-data text-xs font-semibold text-foreground">
              {row.entity}
            </p>
            <p className="font-data text-[11px] text-muted-foreground">
              {row.entity_id.slice(0, 12)}…
            </p>
          </div>
        ),
      },
      {
        key: 'aktor',
        header: 'Aktor ID',
        render: (row) => (
          <span className="font-data text-xs text-muted-foreground">
            {row.aktor_id ? `${row.aktor_id.slice(0, 12)}…` : 'sistem'}
          </span>
        ),
      },
      {
        key: 'before_after',
        header: 'Perubahan (Sebelum → Sesudah)',
        render: (row) => (
          <div className="max-w-md space-y-1 font-data text-[11px]">
            {row.nilai_sebelum !== null ? (
              <p className="text-muted-foreground">
                Sebelum: {compactJsonPreview(row.nilai_sebelum)}
              </p>
            ) : null}
            <p className="text-foreground">
              Sesudah: {compactJsonPreview(row.nilai_sesudah)}
            </p>
            {row.bukti !== null ? (
              <p className="text-primary">Bukti: {compactJsonPreview(row.bukti)}</p>
            ) : null}
          </div>
        ),
      },
    ],
    [],
  );

  const hasLocalDecisions = Object.keys(localDecisions).length > 0;
  const planIsSuperseded = planDetail?.plan.status === 'superseded';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Center & Agent Timeline"
        description="Tiga gerbang persetujuan berurutan dengan snapshot_hash SHA-256 berantai, aksi Owner (Setujui/Ubah/Tolak), status revoked/superseded saat ongkir berubah, Agent Activity Timeline, dan Audit Log."
        badges={
          <>
            <SyntheticBadge />
            {user ? <StatusBadge status={user.peran} /> : null}
            {planDetail ? <StatusBadge status={planDetail.plan.status} /> : null}
          </>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refreshCurrentPlan();
              void loadApprovals();
              void loadAuditLogs();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sinkronkan Status</span>
          </Button>
        }
      />

      {/* Info RBAC jika bukan Owner */}
      {user && !isOwner ? (
        <Alert variant="info">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
          <div>
            <AlertTitle>Mode Tinjau (Bukan Owner)</AlertTitle>
            <AlertDescription>
              Anda masuk sebagai peran <strong className="font-data">{user.peran}</strong>.
              Sesuai kontrak RBAC (<code className="font-data">docs/contracts.md</code> §4),
              hanya peran <strong className="font-data">owner</strong> yang dapat
              menyetujui, meminta revisi, atau menolak gerbang persetujuan.
            </AlertDescription>
          </div>
        </Alert>
      ) : null}

      <Tabs defaultValue="gates">
        <TabsList>
          <TabsTrigger value="gates">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>3 Gerbang Persetujuan ({approvals.length})</span>
          </TabsTrigger>
          <TabsTrigger value="timeline">
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span>Agent Activity Timeline ({agentRun.langkah.length})</span>
          </TabsTrigger>
          <TabsTrigger value="audit">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Audit Log ({auditLogs.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: 3 GERBANG PERSETUJUAN */}
        <TabsContent value="gates" className="space-y-4">
          <Alert variant="warning">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
              aria-hidden="true"
            />
            <div className="flex w-full flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTitle>Status Koneksi Endpoint Mutasi Gerbang</AlertTitle>
                  <SyntheticBadge label="Read: Live Backend · Aksi: Adapter Sementara AI" />
                </div>
                <AlertDescription>
                  Daftar gerbang, status <code className="font-data">revoked</code>/
                  <code className="font-data">superseded</code>, bukti payload, dan{' '}
                  <code className="font-data">snapshot_hash</code> dibaca langsung dari{' '}
                  <code className="font-data">GET /api/plans/:id/approvals</code>. Tombol{' '}
                  <strong>Setujui / Ubah / Tolak</strong> sementara tercatat di sesi
                  adapter frontend sampai endpoint mutasi{' '}
                  <code className="font-data">app/api/agent/**</code> tersedia.
                </AlertDescription>
              </div>
              {hasLocalDecisions ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleClearLocalSimulation}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Simulasi Lokal</span>
                </Button>
              ) : null}
            </div>
          </Alert>

          {decisionFeedback ? (
            <Alert
              variant={decisionFeedback.type === 'success' ? 'success' : 'destructive'}
            >
              {decisionFeedback.type === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
              )}
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTitle>
                    {decisionFeedback.type === 'success'
                      ? 'Keputusan Gerbang Tercatat (Sesi Adapter)'
                      : 'Aksi Gerbang Ditolak'}
                  </AlertTitle>
                  {decisionFeedback.code ? (
                    <Badge variant="danger" className="font-data text-[11px]">
                      {decisionFeedback.code}
                    </Badge>
                  ) : null}
                </div>
                <AlertDescription>{decisionFeedback.message}</AlertDescription>
              </div>
            </Alert>
          ) : null}

          {approvalsError ? (
            <ErrorNotice
              error={approvalsError}
              title="Gagal memuat daftar gerbang persetujuan"
              onRetry={() => void loadApprovals()}
            />
          ) : !selectedPlanId ? (
            <EmptyState
              title="Belum ada rencana ekspansi aktif"
              description="Gerbang persetujuan (1 → 2 → 3) akan muncul otomatis begitu rencana ekspansi dibuat pada backend."
            />
          ) : approvalsLoading ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Memuat 3 gerbang persetujuan…
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {([1, 2, 3] as const).map((gateNum) => {
                const gate = latestByGate.get(gateNum) ?? null;
                const history = historyByGate.get(gateNum) ?? [];
                const meta = GATE_META[gateNum];
                const localDecision = gate ? localDecisions[gate.id] : undefined;
                const effectiveStatus =
                  localDecision && gate?.status === 'pending'
                    ? localDecision.status_hasil
                    : gate?.status ?? 'draft';
                const payloadSummary = gate
                  ? summarizePayload(gate.isi_persetujuan)
                  : [];
                const canDecideGate =
                  isOwner &&
                  Boolean(gate) &&
                  gate?.status === 'pending' &&
                  !planIsSuperseded &&
                  !localDecision;

                return (
                  <Card
                    key={gateNum}
                    className={
                      effectiveStatus === 'revoked' || effectiveStatus === 'rejected'
                        ? 'border-red-300'
                        : effectiveStatus === 'approved'
                          ? 'border-emerald-300'
                          : undefined
                    }
                  >
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary font-data text-xs font-bold text-primary-foreground">
                              {gateNum}
                            </span>
                            <CardTitle className="text-base">{meta.title}</CardTitle>
                            {gate ? (
                              <Badge variant="outline" className="font-data text-[11px]">
                                Kejadian #{gate.versi_kejadian}
                              </Badge>
                            ) : null}
                            {localDecision ? (
                              <SyntheticBadge label="Disimpan di Adapter Sesi" />
                            ) : null}
                          </div>
                          <CardDescription>{meta.subtitle}</CardDescription>
                        </div>
                        <StatusBadge
                          status={effectiveStatus}
                          label={!gate ? 'Belum Dibuat' : undefined}
                        />
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {!gate ? (
                        <div className="rounded-md border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                          <p className="font-medium text-foreground">
                            Gerbang {gateNum} belum dibuat pada rencana ini.
                          </p>
                          <p className="mt-1">{meta.consequence}</p>
                        </div>
                      ) : (
                        <>
                          {/* Peringatan jika dicabut (revoked) atau superseded akibat freight surge */}
                          {gate.status === 'revoked' || gate.status === 'superseded' ? (
                            <Alert variant="destructive">
                              <ShieldAlert
                                className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                                aria-hidden="true"
                              />
                              <div>
                                <AlertTitle>
                                  Persetujuan {gate.status === 'revoked' ? 'Dicabut (Revoked)' : 'Digantikan (Superseded)'}
                                </AlertTitle>
                                <AlertDescription>
                                  Alasan pencabutan:{' '}
                                  <strong className="font-data">
                                    {gate.alasan_pencabutan ??
                                      'Perubahan kondisi / versi rencana baru'}
                                  </strong>
                                  . Persetujuan lama tidak lagi berlaku untuk eksekusi.
                                </AlertDescription>
                              </div>
                            </Alert>
                          ) : null}

                          {/* Snapshot Hash & Metadata */}
                          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/40 p-3.5 text-xs md:grid-cols-3">
                            <div className="md:col-span-2">
                              <p className="font-medium text-muted-foreground">
                                Snapshot Hash (SHA-256 Berantai)
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <code className="break-all font-data text-xs text-foreground">
                                  {gate.snapshot_hash}
                                </code>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2"
                                  onClick={() =>
                                    void handleCopyHash(gate.id, gate.snapshot_hash)
                                  }
                                  aria-label={`Salin snapshot hash Gerbang ${gateNum}`}
                                >
                                  {copiedHashId === gate.id ? (
                                    <Check
                                      className="h-3.5 w-3.5 text-emerald-700"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  <span>
                                    {copiedHashId === gate.id ? 'Tersalin' : 'Salin'}
                                  </span>
                                </Button>
                              </div>
                            </div>
                            <div>
                              <p className="font-medium text-muted-foreground">
                                Waktu Dibuat / Diputuskan
                              </p>
                              <p className="mt-1 font-data text-foreground">
                                {formatDateTimeId(gate.dibuat_pada)}
                              </p>
                              {gate.diputuskan_pada || localDecision ? (
                                <p className="mt-0.5 font-data text-muted-foreground">
                                  Diputuskan:{' '}
                                  {formatDateTimeId(
                                    localDecision?.diputuskan_pada ??
                                      gate.diputuskan_pada,
                                  )}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          {/* Ringkasan Bukti Pendukung & Payload JSON */}
                          <div className="space-y-2">
                            {payloadSummary.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {payloadSummary.map((item) => (
                                  <Badge
                                    key={item.label}
                                    variant="outline"
                                    className="gap-1.5 py-1 text-xs"
                                  >
                                    <span className="text-muted-foreground">
                                      {item.label}:
                                    </span>
                                    <span className="font-data font-semibold text-foreground">
                                      {item.value}
                                    </span>
                                  </Badge>
                                ))}
                              </div>
                            ) : null}

                            <details className="rounded-md border border-border bg-card">
                              <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs font-medium text-primary hover:bg-secondary/40">
                                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  Lihat Bukti Payload Kanonik (isi_persetujuan ·{' '}
                                  {shortHash(gate.snapshot_hash, 10)})
                                </span>
                              </summary>
                              <pre className="max-h-64 overflow-auto border-t border-border bg-slate-50 p-3 font-data text-[11px] leading-relaxed text-slate-800">
                                {JSON.stringify(gate.isi_persetujuan, null, 2)}
                              </pre>
                            </details>
                          </div>

                          {/* Catatan keputusan yang sudah tercatat */}
                          {localDecision ? (
                            <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                              <p className="font-semibold text-emerald-950">
                                Keputusan Sesi Lokal oleh {localDecision.diputuskan_oleh}
                              </p>
                              <p className="mt-0.5 text-emerald-900">
                                Catatan: {localDecision.komentar}
                              </p>
                            </div>
                          ) : gate.komentar_keputusan ? (
                            <div className="rounded-md border border-border bg-muted/40 p-3 text-xs">
                              <p className="font-semibold text-foreground">
                                Catatan Keputusan Backend
                              </p>
                              <p className="mt-0.5 text-muted-foreground">
                                {gate.komentar_keputusan}
                              </p>
                            </div>
                          ) : null}

                          {/* Form Keputusan Owner: Setujui / Ubah / Tolak */}
                          {gate.status === 'pending' && !localDecision ? (
                            <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
                              <div className="space-y-1.5">
                                <Label htmlFor={`gate-comment-${gate.id}`}>
                                  Catatan Keputusan Gerbang {gateNum} (wajib untuk Ubah /
                                  Tolak)
                                </Label>
                                <Textarea
                                  id={`gate-comment-${gate.id}`}
                                  placeholder="Contoh: Margin 3 kota di atas 20% telah diverifikasi, lanjutkan ke Gerbang 2."
                                  disabled={!canDecideGate}
                                  value={comments[gate.id] ?? ''}
                                  onChange={(e) =>
                                    setComments((prev) => ({
                                      ...prev,
                                      [gate.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  size="sm"
                                  disabled={!canDecideGate}
                                  onClick={() => handleDecide(gate, 'approve')}
                                >
                                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                  <span>Setujui Gerbang {gateNum}</span>
                                </Button>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!canDecideGate}
                                  onClick={() => handleDecide(gate, 'request_changes')}
                                >
                                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                                  <span>Ubah / Minta Revisi</span>
                                </Button>

                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={!canDecideGate}
                                  onClick={() => handleDecide(gate, 'reject')}
                                >
                                  <XCircle className="h-4 w-4" aria-hidden="true" />
                                  <span>Tolak Gerbang</span>
                                </Button>
                              </div>
                            </div>
                          ) : null}

                          {/* Riwayat versi kejadian gerbang jika lebih dari 1 */}
                          {history.length > 1 ? (
                            <p className="text-[11px] text-muted-foreground">
                              Riwayat kejadian pada gerbang ini:{' '}
                              {history
                                .map((h) => `#${h.versi_kejadian} (${h.status})`)
                                .join(' · ')}
                            </p>
                          ) : null}
                        </>
                      )}
                    </CardContent>
                    <CardFooter className="text-xs text-muted-foreground">
                      <span>{meta.consequence}</span>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: AGENT ACTIVITY TIMELINE */}
        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>Agent Activity Timeline</CardTitle>
                    <SyntheticBadge label="Adapter Sementara · Menunggu app/api/agent/**" />
                  </div>
                  <CardDescription>
                    Jejak urutan tool agen (<code className="font-data">{agentRun.run_id}</code>)
                    disinkronkan dengan artefak &amp; status 3 gerbang aktual dari backend.
                  </CardDescription>
                </div>
                <StatusBadge
                  status={
                    agentRun.status === 'completed'
                      ? 'completed'
                      : agentRun.status === 'replan_needed'
                        ? 'revoked'
                        : agentRun.status === 'awaiting_approval'
                          ? 'awaiting_approval'
                          : 'draft'
                  }
                  label={
                    agentRun.status === 'replan_needed'
                      ? 'Perlu Re-plan'
                      : agentRun.status === 'idle'
                        ? 'Menunggu Rencana'
                        : undefined
                  }
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-lg border border-border bg-secondary/40 p-3.5 text-xs">
                <p className="font-semibold uppercase tracking-wide text-primary">
                  Instruksi Tingkat Tinggi Pemilik Brand
                </p>
                <p className="mt-1 leading-relaxed text-foreground">
                  “{agentRun.tujuan}”
                </p>
              </div>

              <ol aria-label="Urutan langkah agen" className="list-none p-0">
                {agentRun.langkah.map((step, index) => (
                  <AgentStep
                    key={step.id}
                    step={step}
                    isLast={index === agentRun.langkah.length - 1}
                  />
                ))}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: AUDIT LOG */}
        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Audit Log Keputusan &amp; Eksekusi</CardTitle>
                <CardDescription>
                  Rekaman imutabel dari <code className="font-data">GET /api/audit-logs</code>{' '}
                  mencatat aktor, waktu, perubahan nilai sebelum/sesudah, dan bukti.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={auditScope === 'plan' ? 'default' : 'outline'}
                  disabled={!selectedPlanId}
                  onClick={() => setAuditScope('plan')}
                >
                  Rencana Aktif
                </Button>
                <Button
                  size="sm"
                  variant={auditScope === 'all' ? 'default' : 'outline'}
                  onClick={() => setAuditScope('all')}
                >
                  Semua Log
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={auditLoading}
                  onClick={() => void loadAuditLogs()}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Muat Ulang</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {auditError ? (
                <ErrorNotice
                  error={auditError}
                  title="Gagal memuat audit log"
                  onRetry={() => void loadAuditLogs()}
                />
              ) : null}

              <DataTable
                data={auditLogs}
                columns={auditColumns}
                rowKey={(row) => row.id}
                loading={auditLoading}
                emptyTitle="Belum ada catatan audit log"
                emptyDescription="Setiap pembuatan rencana, keputusan gerbang, eksekusi, skenario ongkir, dan reset demo akan tercatat di sini."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
