'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  MapPin,
  ShieldCheck,
  TrendingUp,
  Truck,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { DataTable, type DataTableColumn } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SyntheticBadge } from '@/components/shared/SyntheticBadge';
import {
  EmptyState,
  ErrorNotice,
  PageHeader,
} from '@/components/shared/StateNotice';
import { useWorkspace } from '@/frontend/workspace-context';
import {
  catalogApi,
  monitoringApi,
  scenariosApi,
} from '@/frontend/api-client';
import {
  bpsToChartPercent,
  formatBps,
  formatNumber,
  formatRupiah,
  formatScore,
  shortHash,
} from '@/frontend/format';
import type {
  ApprovalRow,
  FreightSurgeResult,
  Reseller,
  SellThroughRow,
  SellThroughSummary,
} from '@/frontend/types';

const GATE_TITLES: Record<1 | 2 | 3, { title: string; scope: string }> = {
  1: { title: 'Gerbang 1', scope: 'Harga jual, asumsi biaya & target margin per kota' },
  2: { title: 'Gerbang 2', scope: 'Klaim label, izin edar, sertifikasi & draf lokalisasi' },
  3: { title: 'Gerbang 3', scope: 'Shortlist reseller, skema komisi & alokasi stok' },
};

export function RolloutDashboardView() {
  const {
    user,
    brand,
    cities,
    products,
    plans,
    selectedPlanId,
    planDetail,
    planError,
    selectPlan,
    refreshAll,
    refreshCurrentPlan,
  } = useWorkspace();

  const [resellers, setResellers] = React.useState<Reseller[]>([]);
  const [sellThrough, setSellThrough] = React.useState<SellThroughSummary | null>(
    null,
  );
  const [sellThroughLoading, setSellThroughLoading] = React.useState(false);
  const [sellThroughError, setSellThroughError] = React.useState<unknown>(null);

  const [surgeDialogOpen, setSurgeDialogOpen] = React.useState(false);
  const [surgeRunning, setSurgeRunning] = React.useState(false);
  const [surgeResult, setSurgeResult] = React.useState<FreightSurgeResult | null>(
    null,
  );
  const [surgeError, setSurgeError] = React.useState<unknown>(null);

  const canRunSurge = user?.peran === 'owner' || user?.peran === 'admin';

  const originCity = React.useMemo(
    () => cities.find((c) => c.is_origin) ?? null,
    [cities],
  );
  const destinationCities = React.useMemo(
    () => cities.filter((c) => !c.is_origin),
    [cities],
  );
  const makassarCity = React.useMemo(
    () => destinationCities.find((c) => c.nama_kota === 'Makassar') ?? null,
    [destinationCities],
  );

  const cityById = React.useMemo(
    () => new Map(cities.map((c) => [c.id, c])),
    [cities],
  );
  const productById = React.useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );
  const resellerById = React.useMemo(
    () => new Map(resellers.map((r) => [r.id, r])),
    [resellers],
  );

  React.useEffect(() => {
    let active = true;
    void catalogApi
      .getResellers()
      .then((list) => {
        if (active) setResellers(list);
      })
      .catch(() => {
        // reseller names fallback ke potongan UUID jika gagal
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!selectedPlanId) {
      setSellThrough(null);
      setSellThroughError(null);
      return;
    }
    let active = true;
    setSellThroughLoading(true);
    setSellThroughError(null);
    void monitoringApi
      .getSellThrough(selectedPlanId)
      .then((summary) => {
        if (active) setSellThrough(summary);
      })
      .catch((err) => {
        if (active) setSellThroughError(err);
      })
      .finally(() => {
        if (active) setSellThroughLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPlanId]);

  const handleApplyFreightSurge = async () => {
    setSurgeRunning(true);
    setSurgeError(null);
    try {
      const result = await scenariosApi.applyFreightSurge({
        planId: selectedPlanId ?? undefined,
        cityId: makassarCity?.id,
        increasePct: 35,
      });
      setSurgeResult(result);
      setSurgeDialogOpen(false);
      await refreshAll(result.newPlanId);
    } catch (err) {
      setSurgeError(err);
    } finally {
      setSurgeRunning(false);
    }
  };

  // Urutan prioritas 3 kota tujuan
  const cityPriorityCards = React.useMemo(() => {
    const scoreByCity = new Map(
      (planDetail?.artifacts.city_scores ?? []).map((s) => [s.city_id, s]),
    );
    const scenarios = planDetail?.artifacts.pricing_scenarios ?? [];

    const items = destinationCities.map((city) => {
      const scoreRow = scoreByCity.get(city.id);
      const cityScenarios = scenarios.filter((sc) => sc.city_id === city.id);
      const minBrandMargin =
        cityScenarios.length > 0
          ? Math.min(...cityScenarios.map((sc) => sc.margin_brand_bps))
          : null;
      const maxBrandMargin =
        cityScenarios.length > 0
          ? Math.max(...cityScenarios.map((sc) => sc.margin_brand_bps))
          : null;
      const minResellerMargin =
        cityScenarios.length > 0
          ? Math.min(...cityScenarios.map((sc) => sc.margin_reseller_bps))
          : null;
      const maxResellerMargin =
        cityScenarios.length > 0
          ? Math.max(...cityScenarios.map((sc) => sc.margin_reseller_bps))
          : null;
      const allMeetTarget =
        cityScenarios.length > 0 && cityScenarios.every((sc) => sc.meets_target);
      const someBelowTarget =
        cityScenarios.length > 0 && cityScenarios.some((sc) => !sc.meets_target);

      const isDelayed =
        planDetail?.plan.strategi_rekomendasi?.affected_city_id === city.id &&
        planDetail?.plan.strategi_rekomendasi?.recommendation === 'delay_city';

      return {
        city,
        score: scoreRow?.skor_total ?? null,
        alasan: scoreRow?.alasan ?? city.catatan,
        scenarioCount: cityScenarios.length,
        minBrandMargin,
        maxBrandMargin,
        minResellerMargin,
        maxResellerMargin,
        status: isDelayed
          ? 'delay_city'
          : someBelowTarget
            ? 'below_target'
            : allMeetTarget
              ? 'meets_target'
              : 'pending',
      };
    });

    return items.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }, [destinationCities, planDetail]);

  // Ringkasan 3 gerbang persetujuan
  const latestApprovalsByGate = React.useMemo(() => {
    const map = new Map<1 | 2 | 3, ApprovalRow>();
    for (const row of planDetail?.approvals ?? []) {
      const existing = map.get(row.gerbang);
      if (!existing || row.versi_kejadian > existing.versi_kejadian) {
        map.set(row.gerbang, row);
      }
    }
    return map;
  }, [planDetail]);

  // Grafik Sell-through per kota × periode (minggu-1 vs minggu-2)
  const sellThroughChartData = React.useMemo(() => {
    if (!sellThrough || sellThrough.rows.length === 0) return [];
    const byCity = new Map<
      string,
      {
        kota: string;
        m1Allocated: number;
        m1Sold: number;
        m2Allocated: number;
        m2Sold: number;
      }
    >();
    for (const row of sellThrough.rows) {
      const cityName = cityById.get(row.city_id)?.nama_kota ?? row.city_id.slice(0, 6);
      const entry = byCity.get(row.city_id) ?? {
        kota: cityName,
        m1Allocated: 0,
        m1Sold: 0,
        m2Allocated: 0,
        m2Sold: 0,
      };
      if (row.periode === 'minggu-1') {
        entry.m1Allocated += row.unit_teralokasi;
        entry.m1Sold += row.unit_terjual;
      } else {
        entry.m2Allocated += row.unit_teralokasi;
        entry.m2Sold += row.unit_terjual;
      }
      byCity.set(row.city_id, entry);
    }
    return [...byCity.values()].map((item) => ({
      kota: item.kota,
      minggu1Persen:
        item.m1Allocated > 0
          ? Number(((item.m1Sold / item.m1Allocated) * 100).toFixed(1))
          : 0,
      minggu2Persen:
        item.m2Allocated > 0
          ? Number(((item.m2Sold / item.m2Allocated) * 100).toFixed(1))
          : 0,
    }));
  }, [cityById, sellThrough]);

  const passiveRows = React.useMemo(
    () => (sellThrough?.rows ?? []).filter((r) => r.rekomendasi === 'promosi'),
    [sellThrough],
  );
  const restockRows = React.useMemo(
    () => (sellThrough?.rows ?? []).filter((r) => r.rekomendasi === 'restok'),
    [sellThrough],
  );

  const sellThroughColumns = React.useMemo<DataTableColumn<SellThroughRow>[]>(
    () => [
      {
        key: 'periode',
        header: 'Periode',
        sortValue: (row) => row.periode,
        render: (row) => (
          <Badge variant="outline" className="font-data text-[11px]">
            {row.periode}
          </Badge>
        ),
      },
      {
        key: 'kota',
        header: 'Kota',
        sortValue: (row) => cityById.get(row.city_id)?.nama_kota ?? row.city_id,
        render: (row) => (
          <span className="font-medium">
            {cityById.get(row.city_id)?.nama_kota ?? row.city_id.slice(0, 8)}
          </span>
        ),
      },
      {
        key: 'reseller',
        header: 'Mitra Reseller',
        sortValue: (row) =>
          resellerById.get(row.reseller_id)?.nama_reseller ?? row.reseller_id,
        render: (row) => (
          <span className="text-xs font-medium">
            {resellerById.get(row.reseller_id)?.nama_reseller ??
              row.reseller_id.slice(0, 8)}
          </span>
        ),
      },
      {
        key: 'sku',
        header: 'SKU',
        sortValue: (row) => productById.get(row.product_id)?.sku ?? row.product_id,
        render: (row) => (
          <span className="font-data text-xs text-primary">
            {productById.get(row.product_id)?.sku ?? row.product_id.slice(0, 8)}
          </span>
        ),
      },
      {
        key: 'allocated',
        header: 'Teralokasi',
        align: 'right',
        sortValue: (row) => row.unit_teralokasi,
        render: (row) => (
          <span className="font-data">{formatNumber(row.unit_teralokasi)}</span>
        ),
      },
      {
        key: 'sold',
        header: 'Terjual',
        align: 'right',
        sortValue: (row) => row.unit_terjual,
        render: (row) => (
          <span className="font-data font-semibold">
            {formatNumber(row.unit_terjual)}
          </span>
        ),
      },
      {
        key: 'rate',
        header: 'Rate',
        align: 'right',
        sortValue: (row) => row.rate_bps,
        render: (row) => (
          <span className="font-data font-semibold text-primary">
            {formatBps(row.rate_bps)}
          </span>
        ),
      },
      {
        key: 'rekomendasi',
        header: 'Rekomendasi',
        sortValue: (row) => row.rekomendasi,
        render: (row) => <StatusBadge status={row.rekomendasi} />,
      },
    ],
    [cityById, productById, resellerById],
  );

  const newestPlan = plans[0] ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rollout Dashboard & Sell-through"
        description="Ringkasan brand, urutan prioritas 3 kota tujuan, margin brand vs reseller, status 3 gerbang persetujuan, pemantauan sell-through, dan uji skenario kenaikan ongkir Makassar +35%."
        badges={
          <>
            <SyntheticBadge />
            {planDetail ? <StatusBadge status={planDetail.plan.status} /> : null}
          </>
        }
        actions={
          <Button
            variant="destructive"
            size="sm"
            disabled={!canRunSurge || plans.length === 0}
            title={
              !canRunSurge
                ? 'Hanya Owner atau Admin yang dapat menjalankan skenario ongkir'
                : plans.length === 0
                  ? 'Membutuhkan minimal 1 rencana ekspansi aktif'
                  : 'Terapkan kenaikan ongkir Makassar +35% via POST /api/scenarios/freight-surge'
            }
            onClick={() => {
              setSurgeError(null);
              setSurgeDialogOpen(true);
            }}
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>Uji Kenaikan Ongkir Makassar +35%</span>
          </Button>
        }
      />

      {planError ? (
        <ErrorNotice
          error={planError}
          title="Gagal memuat detail rencana aktif"
          onRetry={() => void refreshCurrentPlan()}
        />
      ) : null}

      {/* Banner sukses pasca Freight Surge */}
      {surgeResult ? (
        <Alert variant="warning">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
          <div className="flex w-full flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <AlertTitle>
                  Skenario Kenaikan Ongkir Makassar +{surgeResult.increasePct}% Diterapkan
                </AlertTitle>
                <StatusBadge status={surgeResult.recommendation} />
                <Badge variant="outline" className="font-data text-[11px]">
                  Rencana v{surgeResult.newVersion} · Tarif v{surgeResult.rateVersion}
                </Badge>
              </div>
              <AlertDescription>
                Persetujuan lama dicabut ({surgeResult.revokedApprovalIds.length} gerbang{' '}
                <code className="font-data">revoked</code>), alokasi dilepas (
                {surgeResult.releasedAllocationIds.length}), kit digantikan (
                {surgeResult.supersededKitIds.length}), dan Gerbang 1 baru dibuat (
                <code className="font-data">
                  {shortHash(surgeResult.gate1.snapshotHash)}
                </code>
                ). Alternatif evaluasi: {surgeResult.alternatives.join('; ') || '—'}.
              </AlertDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild size="sm" variant="default">
                <Link href="/approvals">Tinjau Gerbang 1 Baru</Link>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSurgeResult(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </Alert>
      ) : null}

      {/* Peringatan jika sedang melihat versi rencana lama (superseded) */}
      {planDetail?.plan.status === 'superseded' ? (
        <Alert variant="info">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div>
              <AlertTitle>
                Anda sedang melihat rencana versi lama (v{planDetail.plan.versi} · superseded)
              </AlertTitle>
              <AlertDescription>
                Alasan penggantian:{' '}
                <span className="font-medium">
                  {planDetail.plan.alasan_penggantian ?? 'Digantikan versi terbaru'}
                </span>
                .
              </AlertDescription>
            </div>
            {newestPlan && newestPlan.id !== planDetail.plan.id ? (
              <Button
                size="sm"
                variant="default"
                onClick={() => selectPlan(newestPlan.id)}
              >
                Buka Rencana Terbaru (v{newestPlan.versi})
              </Button>
            ) : null}
          </div>
        </Alert>
      ) : null}

      {/* Rekomendasi Strategi Deterministik jika ada (mis. pasca Freight Surge) */}
      {planDetail?.plan.strategi_rekomendasi?.recommendation ? (
        <Alert variant="warning">
          <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <AlertTitle>Rekomendasi Adaptasi Ongkir (Deterministik)</AlertTitle>
              <StatusBadge status={planDetail.plan.strategi_rekomendasi.recommendation} />
            </div>
            <AlertDescription>
              {planDetail.plan.alasan_rekomendasi}.{' '}
              {planDetail.plan.strategi_rekomendasi.alternatives?.length
                ? `Alternatif evaluasi: ${planDetail.plan.strategi_rekomendasi.alternatives.join(' · ')}`
                : ''}
            </AlertDescription>
          </div>
        </Alert>
      ) : null}

      {/* Ringkasan Brand & Target Margin */}
      <section aria-label="Ringkasan brand" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Brand &amp; Kota Asal</span>
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-base">
              {brand?.nama_brand ?? '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Asal:{' '}
            <strong className="text-foreground">
              {originCity ? `${originCity.nama_kota}, ${originCity.provinsi}` : '—'}
            </strong>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Target Margin Brand</CardDescription>
            <CardTitle className="font-data text-2xl text-primary">
              ≥ {formatBps(brand?.target_margin_brand_bps)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Rentang margin reseller:{' '}
            <span className="font-data font-semibold text-foreground">
              {formatBps(brand?.margin_reseller_min_bps)}–
              {formatBps(brand?.margin_reseller_max_bps)}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Cakupan Ekspansi MVP</CardDescription>
            <CardTitle className="font-data text-2xl">
              {products.length} SKU · {destinationCities.length} Kota
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {destinationCities.map((c) => c.nama_kota).join(', ') || '—'} ·{' '}
            <span className="font-data">{resellers.length}</span> calon mitra
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Ringkasan Sell-through</CardDescription>
            <CardTitle className="font-data text-2xl">
              {sellThrough && sellThrough.rows.length > 0
                ? formatBps(sellThrough.totals.rate_bps)
                : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {sellThrough && sellThrough.rows.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-data">
                  {formatNumber(sellThrough.totals.unit_terjual)}/
                  {formatNumber(sellThrough.totals.unit_teralokasi)} unit
                </span>
                <StatusBadge status={sellThrough.totals.rekomendasi} />
              </div>
            ) : (
              'Tersedia setelah rencana terkunci & dieksekusi'
            )}
          </CardContent>
        </Card>
      </section>

      {/* Prioritas 3 Kota Tujuan & Margin Brand vs Reseller */}
      <section aria-label="Prioritas kota tujuan" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Prioritas 3 Kota Tujuan &amp; Margin per Kota
            </h2>
            <p className="text-xs text-muted-foreground">
              Skor prioritas kota dihitung deterministik dari faktor permintaan, kompetisi,
              kekuatan kanal, kepadatan mitra, dan keterjangkauan logistik.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/pricing">
              <span>Buka Simulator Harga</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {cityPriorityCards.map((item, idx) => (
            <Card key={item.city.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary font-data text-xs font-bold text-primary">
                      #{idx + 1}
                    </span>
                    <div>
                      <CardTitle className="flex items-center gap-1.5 text-base">
                        <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>{item.city.nama_kota}</span>
                      </CardTitle>
                      <CardDescription>
                        {item.city.provinsi} · Pulau {item.city.pulau}
                      </CardDescription>
                    </div>
                  </div>
                  <StatusBadge
                    status={item.status}
                    label={
                      item.status === 'pending' ? 'Menunggu Rencana' : undefined
                    }
                  />
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-muted/40 p-2.5 text-center">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Skor Kota</p>
                    <p className="font-data text-sm font-bold text-foreground">
                      {item.score !== null ? formatScore(item.score) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Margin Brand</p>
                    <p className="font-data text-xs font-bold text-primary">
                      {item.minBrandMargin !== null
                        ? item.minBrandMargin === item.maxBrandMargin
                          ? formatBps(item.minBrandMargin)
                          : `${formatBps(item.minBrandMargin)}–${formatBps(item.maxBrandMargin)}`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Margin Reseller</p>
                    <p className="font-data text-xs font-bold text-sky-800">
                      {item.minResellerMargin !== null
                        ? item.minResellerMargin === item.maxResellerMargin
                          ? formatBps(item.minResellerMargin)
                          : `${formatBps(item.minResellerMargin)}–${formatBps(item.maxResellerMargin)}`
                        : '—'}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
                  {[
                    ['Permintaan', item.city.skor_permintaan],
                    ['Kompetisi', item.city.skor_kompetisi],
                    ['Kanal', item.city.skor_kekuatan_kanal],
                    ['Mitra', item.city.skor_kepadatan_mitra],
                    ['Logistik', item.city.skor_keterjangkauan_logistik],
                  ].map(([label, val]) => (
                    <div
                      key={String(label)}
                      className="rounded-sm border border-border/80 bg-card px-1 py-1.5"
                    >
                      <dt className="truncate text-[10px] text-muted-foreground">
                        {label}
                      </dt>
                      <dd className="font-data font-semibold text-foreground">
                        {val}
                      </dd>
                    </div>
                  ))}
                </dl>

                {item.alasan ? (
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {item.alasan}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Ringkasan 3 Gerbang Persetujuan */}
      <section aria-label="Ringkasan tiga gerbang persetujuan" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Ringkasan 3 Gerbang Persetujuan Manusia
            </h2>
            <p className="text-xs text-muted-foreground">
              Persetujuan berurutan dengan <code className="font-data">snapshot_hash</code>{' '}
              SHA-256 berantai; eksekusi kit &amp; reservasi stok tertahan sampai 3 gerbang disetujui.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/approvals">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka Approval Center</span>
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {([1, 2, 3] as const).map((gateNum) => {
            const gate = latestApprovalsByGate.get(gateNum);
            const meta = GATE_TITLES[gateNum];
            return (
              <Card key={gateNum}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm">{meta.title}</CardTitle>
                    {gate ? (
                      <StatusBadge status={gate.status} />
                    ) : (
                      <StatusBadge status="draft" label="Belum Dibuat" />
                    )}
                  </div>
                  <CardDescription>{meta.scope}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs">
                  {gate ? (
                    <>
                      <p className="text-muted-foreground">
                        Hash:{' '}
                        <code className="font-data text-foreground">
                          {shortHash(gate.snapshot_hash)}
                        </code>
                      </p>
                      {gate.alasan_pencabutan ? (
                        <p className="font-medium text-red-700">
                          Dicabut: {gate.alasan_pencabutan}
                        </p>
                      ) : gate.komentar_keputusan ? (
                        <p className="line-clamp-2 text-muted-foreground">
                          Catatan: {gate.komentar_keputusan}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="text-muted-foreground">
                      Menunggu gerbang sebelumnya disetujui pada rencana aktif.
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Grafik Sell-through, Reseller Pasif & Rekomendasi Restok */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>Pemantauan Sell-through &amp; Rekomendasi Restok</CardTitle>
              <SyntheticBadge label="Penjualan Sintetis" />
            </div>
            <CardDescription>
              Data dari <code className="font-data">GET /api/sell-through</code>: ≥ 70%
              Restok, 40–69% Pantau, &lt; 40% Reseller Pasif / Perlu Promosi.
            </CardDescription>
          </div>
          {sellThrough && sellThrough.rows.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" className="font-data">
                Restok: {restockRows.length}
              </Badge>
              <Badge variant="danger" className="font-data">
                Pasif / Promosi: {passiveRows.length}
              </Badge>
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-5">
          {sellThroughError ? (
            <ErrorNotice
              error={sellThroughError}
              title="Gagal memuat data sell-through"
              onRetry={() => void refreshCurrentPlan()}
            />
          ) : !selectedPlanId || !sellThrough || sellThrough.rows.length === 0 ? (
            <EmptyState
              title="Belum ada data penjualan sell-through"
              description="Data sell-through minggu 1–2 di-seed deterministik setelah rencana melewati 3 gerbang persetujuan dan dieksekusi (status locked)."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link href="/approvals">Lihat Status 3 Gerbang</Link>
                </Button>
              }
            />
          ) : (
            <>
              {/* Peringatan Reseller Pasif & Rekomendasi Restok */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-red-200 bg-red-50/50 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-red-900">
                    Reseller Pasif / Perlu Promosi (&lt; 40%) · {passiveRows.length} item
                  </h3>
                  {passiveRows.length === 0 ? (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Tidak ada reseller dengan sell-through di bawah 40%.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {passiveRows.slice(0, 5).map((row) => (
                        <li
                          key={row.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200/80 bg-card px-2.5 py-1.5"
                        >
                          <span>
                            <strong>
                              {resellerById.get(row.reseller_id)?.nama_reseller ??
                                row.reseller_id.slice(0, 8)}
                            </strong>{' '}
                            ·{' '}
                            <span className="font-data text-primary">
                              {productById.get(row.product_id)?.sku ?? 'SKU'}
                            </span>{' '}
                            ({row.periode})
                          </span>
                          <span className="font-data font-semibold text-red-700">
                            {formatBps(row.rate_bps)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-900">
                    Rekomendasi Restok (≥ 70%) · {restockRows.length} item
                  </h3>
                  {restockRows.length === 0 ? (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Belum ada kombinasi reseller–SKU yang mencapai ambang restok 70%.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {restockRows.slice(0, 5).map((row) => (
                        <li
                          key={row.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200/80 bg-card px-2.5 py-1.5"
                        >
                          <span>
                            <strong>
                              {resellerById.get(row.reseller_id)?.nama_reseller ??
                                row.reseller_id.slice(0, 8)}
                            </strong>{' '}
                            ·{' '}
                            <span className="font-data text-primary">
                              {productById.get(row.product_id)?.sku ?? 'SKU'}
                            </span>{' '}
                            ({row.periode})
                          </span>
                          <span className="font-data font-semibold text-emerald-700">
                            {formatBps(row.rate_bps)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Grafik Batang Sell-through per Kota (Minggu-1 vs Minggu-2) */}
              {sellThroughChartData.length > 0 ? (
                <div
                  className="h-64 w-full"
                  role="img"
                  aria-label="Grafik tingkat sell-through minggu 1 dan minggu 2 per kota tujuan"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={sellThroughChartData}
                      margin={{ top: 12, right: 24, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#d8e2f0" />
                      <XAxis dataKey="kota" tick={{ fontSize: 12, fill: '#0f172a' }} />
                      <YAxis
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 12, fill: '#475569' }}
                      />
                      <Tooltip
                        formatter={(value, name) => [`${Number(value)}%`, String(name)]}
                        contentStyle={{
                          borderRadius: '8px',
                          borderColor: '#d8e2f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <ReferenceLine
                        y={70}
                        stroke="#059669"
                        strokeDasharray="4 4"
                        label={{
                          value: 'Restok ≥ 70%',
                          position: 'insideTopRight',
                          fill: '#047857',
                          fontSize: 11,
                        }}
                      />
                      <ReferenceLine
                        y={40}
                        stroke="#dc2626"
                        strokeDasharray="4 4"
                        label={{
                          value: 'Promosi < 40%',
                          position: 'insideBottomRight',
                          fill: '#b91c1c',
                          fontSize: 11,
                        }}
                      />
                      <Bar
                        dataKey="minggu1Persen"
                        name="Minggu 1 (%)"
                        fill="#1e40af"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={44}
                      />
                      <Bar
                        dataKey="minggu2Persen"
                        name="Minggu 2 (%)"
                        fill="#059669"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={44}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}

              <DataTable
                data={sellThrough.rows}
                columns={sellThroughColumns}
                rowKey={(row) => row.id}
                loading={sellThroughLoading}
                defaultSortKey="rate"
                defaultSortDir="desc"
                caption="Rincian sell-through per periode, kota, mitra reseller, dan SKU."
              />
            </>
          )}
        </CardContent>
        {sellThrough && sellThrough.rows.length > 0 ? (
          <CardFooter className="text-xs text-muted-foreground">
            <span>
              Total: {formatNumber(sellThrough.totals.unit_terjual)} terjual dari{' '}
              {formatNumber(sellThrough.totals.unit_teralokasi)} unit teralokasi (
              <strong className="font-data text-foreground">
                {bpsToChartPercent(sellThrough.totals.rate_bps)}%
              </strong>
              )
            </span>
            <span>{sellThrough.totals.alasan}</span>
          </CardFooter>
        ) : null}
      </Card>

      {/* Dialog Konfirmasi Skenario Kenaikan Ongkir Makassar +35% */}
      <Dialog open={surgeDialogOpen} onOpenChange={setSurgeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Uji Skenario Kenaikan Ongkir Makassar +35%?</DialogTitle>
            <DialogDescription>
              Aksi ini memanggil{' '}
              <code className="font-data">POST /api/scenarios/freight-surge</code> dengan
              target kota Makassar (+35%). Tarif logistik versi baru akan dibuat, rencana
              aktif ditandai <code className="font-data">superseded</code>, seluruh
              persetujuan terkait dicabut (<code className="font-data">revoked</code>),
              alokasi terkunci kota terdampak dilepas, dan rencana versi baru beserta
              Gerbang 1 <code className="font-data">pending</code> akan dibuat otomatis.
            </DialogDescription>
          </DialogHeader>

          {surgeError ? (
            <ErrorNotice
              error={surgeError}
              title="Skenario ongkir gagal diterapkan"
            />
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSurgeDialogOpen(false)}
              disabled={surgeRunning}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleApplyFreightSurge()}
              disabled={surgeRunning}
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span>
                {surgeRunning
                  ? 'Menerapkan Skenario…'
                  : 'Terapkan Ongkir Makassar +35%'}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
