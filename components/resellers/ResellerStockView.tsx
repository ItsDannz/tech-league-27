'use client';

import * as React from 'react';
import {
  Boxes,
  Download,
  FileText,
  Mail,
  RefreshCw,
  Store,
  Wallet,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  kitsApi,
  monitoringApi,
} from '@/frontend/api-client';
import {
  formatBps,
  formatDateTimeId,
  formatNumber,
  formatResellerType,
  formatRupiah,
  formatScore,
  shortHash,
} from '@/frontend/format';
import type {
  OutboxMessage,
  Reseller,
  ResellerScoreRow,
  ResellerTerm,
  StockAllocationRow,
} from '@/frontend/types';

interface EnrichedResellerRow {
  reseller: Reseller;
  cityName: string;
  score: ResellerScoreRow | null;
  term: ResellerTerm | null;
}

export function ResellerStockView() {
  const { cities, products, selectedPlanId, planDetail } = useWorkspace();

  const [resellers, setResellers] = React.useState<Reseller[]>([]);
  const [resellersLoading, setResellersLoading] = React.useState(true);
  const [resellersError, setResellersError] = React.useState<unknown>(null);

  const [outbox, setOutbox] = React.useState<OutboxMessage[]>([]);
  const [outboxLoading, setOutboxLoading] = React.useState(false);
  const [outboxError, setOutboxError] = React.useState<unknown>(null);

  const [cityFilter, setCityFilter] = React.useState<string>('all');
  const [shortlistOnly, setShortlistOnly] = React.useState(false);
  const [downloadingKitId, setDownloadingKitId] = React.useState<string | null>(
    null,
  );
  const [downloadError, setDownloadError] = React.useState<unknown>(null);

  const destinationCities = React.useMemo(
    () => cities.filter((c) => !c.is_origin),
    [cities],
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

  const loadResellers = React.useCallback(async () => {
    setResellersLoading(true);
    setResellersError(null);
    try {
      const data = await catalogApi.getResellers();
      setResellers(data);
    } catch (err) {
      setResellersError(err);
    } finally {
      setResellersLoading(false);
    }
  }, []);

  const loadOutbox = React.useCallback(async () => {
    setOutboxLoading(true);
    setOutboxError(null);
    try {
      const data = await monitoringApi.getOutbox(selectedPlanId ?? undefined);
      setOutbox(data);
    } catch (err) {
      setOutboxError(err);
    } finally {
      setOutboxLoading(false);
    }
  }, [selectedPlanId]);

  React.useEffect(() => {
    void loadResellers();
  }, [loadResellers]);

  React.useEffect(() => {
    void loadOutbox();
  }, [loadOutbox]);

  const enrichedResellers = React.useMemo<EnrichedResellerRow[]>(() => {
    const scoreById = new Map(
      (planDetail?.artifacts.reseller_scores ?? []).map((s) => [s.reseller_id, s]),
    );
    const termById = new Map(
      (planDetail?.artifacts.reseller_terms ?? []).map((t) => [t.reseller_id, t]),
    );

    return resellers
      .map((reseller) => ({
        reseller,
        cityName:
          cityById.get(reseller.city_id)?.nama_kota ?? reseller.city_id.slice(0, 8),
        score: scoreById.get(reseller.id) ?? null,
        term: termById.get(reseller.id) ?? null,
      }))
      .sort((a, b) => {
        if (a.score && b.score) return a.score.peringkat - b.score.peringkat;
        if (a.score) return -1;
        if (b.score) return 1;
        return b.reseller.kapasitas_unit_per_bulan - a.reseller.kapasitas_unit_per_bulan;
      });
  }, [cityById, planDetail, resellers]);

  const filteredResellers = React.useMemo(() => {
    return enrichedResellers.filter((item) => {
      if (cityFilter !== 'all' && item.reseller.city_id !== cityFilter) return false;
      if (shortlistOnly && !item.score?.direkomendasikan) return false;
      return true;
    });
  }, [cityFilter, enrichedResellers, shortlistOnly]);

  const allocations = React.useMemo(
    () => planDetail?.artifacts.stock_allocations ?? [],
    [planDetail],
  );
  const kits = React.useMemo(
    () => planDetail?.artifacts.launch_kits ?? [],
    [planDetail],
  );

  const shortlistCount = React.useMemo(
    () => enrichedResellers.filter((r) => r.score?.direkomendasikan).length,
    [enrichedResellers],
  );
  const totalAllocatedUnits = React.useMemo(
    () =>
      allocations
        .filter((a) => a.status !== 'released')
        .reduce((sum, a) => sum + a.qty, 0),
    [allocations],
  );
  const totalCashNeeded = React.useMemo(
    () =>
      allocations
        .filter((a) => a.status !== 'released')
        .reduce((sum, a) => sum + a.qty * a.landed_cost, 0),
    [allocations],
  );
  const generatedKitCount = React.useMemo(
    () => kits.filter((k) => k.status === 'generated').length,
    [kits],
  );

  const handleDownloadKit = async (kitId: string, cityName: string) => {
    setDownloadingKitId(kitId);
    setDownloadError(null);
    try {
      await kitsApi.download(kitId, `kit-peluncuran-${cityName.toLowerCase()}.pdf`);
    } catch (err) {
      setDownloadError(err);
    } finally {
      setDownloadingKitId(null);
    }
  };

  const resellerColumns = React.useMemo<DataTableColumn<EnrichedResellerRow>[]>(
    () => [
      {
        key: 'rank',
        header: 'Peringkat',
        align: 'center',
        sortValue: (row) => row.score?.peringkat ?? 999,
        render: (row) => (
          <span className="font-data text-xs font-bold text-foreground">
            {row.score ? `#${row.score.peringkat}` : '—'}
          </span>
        ),
      },
      {
        key: 'nama',
        header: 'Mitra Reseller & Kontak Mock',
        sortValue: (row) => row.reseller.nama_reseller,
        render: (row) => (
          <div>
            <p className="font-medium text-foreground">
              {row.reseller.nama_reseller}
            </p>
            <p className="font-data text-[11px] text-muted-foreground">
              {row.reseller.kontak_mock}
            </p>
          </div>
        ),
      },
      {
        key: 'kota',
        header: 'Kota & Tipe',
        sortValue: (row) => row.cityName,
        render: (row) => (
          <div>
            <p className="text-xs font-medium">{row.cityName}</p>
            <p className="text-[11px] text-muted-foreground">
              {formatResellerType(row.reseller.tipe)}
            </p>
          </div>
        ),
      },
      {
        key: 'kapasitas',
        header: 'Kapasitas/Bln',
        align: 'right',
        sortValue: (row) => row.reseller.kapasitas_unit_per_bulan,
        render: (row) => (
          <span className="font-data">
            {formatNumber(row.reseller.kapasitas_unit_per_bulan)} unit
          </span>
        ),
      },
      {
        key: 'faktor',
        header: 'Rekam · Gudang · Termin · Respons',
        render: (row) => (
          <span className="font-data text-xs text-muted-foreground">
            {row.reseller.rekam_jejak} · {row.reseller.ketersediaan_gudang} ·{' '}
            {row.reseller.termin_pembayaran_hari}h · {row.reseller.responsivitas}
          </span>
        ),
      },
      {
        key: 'skor',
        header: 'Skor Total',
        align: 'right',
        sortValue: (row) => row.score?.skor_total ?? -1,
        render: (row) => (
          <span className="font-data font-bold text-primary">
            {row.score ? formatScore(row.score.skor_total) : '—'}
          </span>
        ),
      },
      {
        key: 'shortlist',
        header: 'Shortlist & Skema',
        sortValue: (row) => (row.score?.direkomendasikan ? 1 : 0),
        render: (row) => (
          <div className="flex flex-col gap-1">
            {row.score ? (
              <StatusBadge
                status={row.score.direkomendasikan ? 'recommended' : 'backup'}
              />
            ) : (
              <StatusBadge status={row.reseller.status} />
            )}
            {row.term ? (
              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                <StatusBadge
                  status={row.term.skema}
                  label={
                    row.term.skema === 'komisi' && row.term.komisi_bps !== null
                      ? `Komisi ${formatBps(row.term.komisi_bps)}`
                      : 'Konsinyasi'
                  }
                />
                <StatusBadge status={row.term.status} />
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: 'alasan',
        header: 'Alasan Penilaian',
        render: (row) => (
          <p className="max-w-xs text-xs text-muted-foreground">
            {row.score?.alasan ??
              'Skor & shortlist dihitung setelah Gerbang 2 disetujui.'}
          </p>
        ),
      },
    ],
    [],
  );

  const allocationColumns = React.useMemo<DataTableColumn<StockAllocationRow>[]>(
    () => [
      {
        key: 'reseller',
        header: 'Mitra Reseller',
        sortValue: (row) =>
          resellerById.get(row.reseller_id)?.nama_reseller ?? row.reseller_id,
        render: (row) => (
          <span className="font-medium">
            {resellerById.get(row.reseller_id)?.nama_reseller ??
              row.reseller_id.slice(0, 8)}
          </span>
        ),
      },
      {
        key: 'kota',
        header: 'Kota',
        sortValue: (row) => cityById.get(row.city_id)?.nama_kota ?? row.city_id,
        render: (row) => (
          <span>{cityById.get(row.city_id)?.nama_kota ?? row.city_id.slice(0, 8)}</span>
        ),
      },
      {
        key: 'sku',
        header: 'SKU',
        sortValue: (row) => productById.get(row.product_id)?.sku ?? row.product_id,
        render: (row) => {
          const p = productById.get(row.product_id);
          return (
            <div>
              <p className="font-data text-xs font-semibold text-primary">
                {p?.sku ?? row.product_id.slice(0, 8)}
              </p>
              <p className="text-[11px] text-muted-foreground">{p?.nama_produk ?? ''}</p>
            </div>
          );
        },
      },
      {
        key: 'qty',
        header: 'Alokasi (Unit)',
        align: 'right',
        sortValue: (row) => row.qty,
        render: (row) => (
          <span className="font-data font-semibold">{formatNumber(row.qty)}</span>
        ),
      },
      {
        key: 'landed',
        header: 'Landed / Unit',
        align: 'right',
        sortValue: (row) => row.landed_cost,
        render: (row) => (
          <span className="font-data">{formatRupiah(row.landed_cost)}</span>
        ),
      },
      {
        key: 'subtotal',
        header: 'Kebutuhan Kas',
        align: 'right',
        sortValue: (row) => row.qty * row.landed_cost,
        render: (row) => (
          <span className="font-data font-semibold text-primary">
            {formatRupiah(row.qty * row.landed_cost)}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortValue: (row) => row.status,
        render: (row) => <StatusBadge status={row.status} />,
      },
    ],
    [cityById, productById, resellerById],
  );

  const outboxColumns = React.useMemo<DataTableColumn<OutboxMessage>[]>(
    () => [
      {
        key: 'kanal',
        header: 'Kanal',
        sortValue: (row) => row.kanal,
        render: (row) => (
          <Badge variant="outline" className="font-data text-[11px]">
            {row.kanal}
          </Badge>
        ),
      },
      {
        key: 'penerima',
        header: 'Penerima Mock',
        sortValue: (row) => row.penerima_mock,
        render: (row) => (
          <div>
            <p className="text-xs font-medium">
              {resellerById.get(row.reseller_id)?.nama_reseller ??
                row.reseller_id.slice(0, 8)}
            </p>
            <p className="font-data text-[11px] text-muted-foreground">
              {row.penerima_mock}
            </p>
          </div>
        ),
      },
      {
        key: 'subjek',
        header: 'Subjek & Cuplikan Pesan',
        render: (row) => (
          <div className="max-w-md">
            <p className="text-xs font-semibold text-foreground">{row.subjek}</p>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              {row.isi_pesan}
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status Mock',
        sortValue: (row) => row.status,
        render: (row) => <StatusBadge status={row.status} />,
      },
      {
        key: 'waktu',
        header: 'Waktu Kirim Mock',
        sortValue: (row) => row.dikirim_pada ?? row.dibuat_pada,
        render: (row) => (
          <span className="font-data text-xs text-muted-foreground">
            {formatDateTimeId(row.dikirim_pada ?? row.dibuat_pada)}
          </span>
        ),
      },
    ],
    [resellerById],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reseller & Stock"
        description="Peringkat 12 calon reseller, shortlist & alasan, skema komisi/konsinyasi (reseller_terms), alokasi stok awal & kebutuhan kas, unduhan Kit Peluncuran PDF, serta status outbox mock."
        badges={
          <>
            <SyntheticBadge label="Kontak @example.test · Outbox Mock" />
            {planDetail ? (
              <Badge variant="secondary" className="font-data">
                Rencana v{planDetail.plan.versi}
              </Badge>
            ) : null}
          </>
        }
      />

      {resellersError ? (
        <ErrorNotice
          error={resellersError}
          title="Gagal memuat daftar 12 reseller"
          onRetry={() => void loadResellers()}
        />
      ) : null}

      {/* Ringkasan KPI */}
      <section aria-label="Ringkasan reseller dan stok" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Calon Reseller</span>
              <Store className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">
              {resellers.length} Mitra
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Shortlist terpilih:{' '}
            <strong className="font-data text-foreground">
              {shortlistCount > 0 ? `${shortlistCount} mitra (maks. 2/kota)` : 'Belum dinilai'}
            </strong>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Total Alokasi Aktif</span>
              <Boxes className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">
              {allocations.length > 0 ? `${formatNumber(totalAllocatedUnits)} unit` : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {allocations.length} baris alokasi pada rencana aktif
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Estimasi Kebutuhan Kas</span>
              <Wallet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl text-primary">
              {allocations.length > 0 ? formatRupiah(totalCashNeeded) : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Akumulasi <code className="font-data">qty × landed_cost</code> aktif
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Kit PDF &amp; Outbox Mock</span>
              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">
              {generatedKitCount} PDF · {outbox.length} Pesan
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Diunduh via <code className="font-data">/api/kits/:id/download</code>
          </CardContent>
        </Card>
      </section>

      <Tabs defaultValue="resellers">
        <TabsList>
          <TabsTrigger value="resellers">
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>12 Reseller &amp; Skema ({resellers.length})</span>
          </TabsTrigger>
          <TabsTrigger value="allocations">
            <Boxes className="h-4 w-4" aria-hidden="true" />
            <span>Alokasi Stok &amp; Kas ({allocations.length})</span>
          </TabsTrigger>
          <TabsTrigger value="kits-outbox">
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>Kit PDF ({kits.length}) &amp; Outbox Mock ({outbox.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: 12 RESELLER, SHORTLIST & RESELLER TERMS */}
        <TabsContent value="resellers" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Peringkat 12 Calon Reseller &amp; Skema Komisi/Konsinyasi</CardTitle>
                <CardDescription>
                  Ambang rekomendasi skor ≥ 60, maksimal 2 mitra per kota tujuan. Skema{' '}
                  <code className="font-data">reseller_terms</code> disetujui pada Gerbang 3.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={cityFilter} onValueChange={setCityFilter}>
                  <SelectTrigger aria-label="Filter reseller berdasarkan kota" className="w-44">
                    <SelectValue placeholder="Semua Kota" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Kota Tujuan</SelectItem>
                    {destinationCities.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nama_kota}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  variant={shortlistOnly ? 'default' : 'outline'}
                  size="sm"
                  disabled={shortlistCount === 0}
                  onClick={() => setShortlistOnly((prev) => !prev)}
                >
                  {shortlistOnly
                    ? `Shortlist Aktif (${shortlistCount})`
                    : `Tampilkan Shortlist (${shortlistCount})`}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <DataTable
                data={filteredResellers}
                columns={resellerColumns}
                rowKey={(row) => row.reseller.id}
                loading={resellersLoading}
                emptyTitle="Data reseller tidak ditemukan"
                emptyDescription="Ubah filter kota atau matikan filter shortlist untuk melihat semua 12 calon reseller."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ALOKASI STOK & KEBUTUHAN KAS */}
        <TabsContent value="allocations" className="space-y-4">
          <Alert variant="info">
            <Boxes className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
            <div>
              <AlertTitle>Aturan Reservasi Stok &amp; Safety Stock</AlertTitle>
              <AlertDescription>
                Alokasi berstatus <code className="font-data">preview</code> belum
                mengurangi stok tersedia. Reservasi transaksional (
                <code className="font-data">reserved</code>) hanya berjalan setelah
                Gerbang 3 disetujui. Bila terjadi kenaikan ongkir pada rencana terkunci,
                alokasi kota terdampak berubah menjadi{' '}
                <code className="font-data">released</code> agar stok kembali tersedia.
              </AlertDescription>
            </div>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle>Rincian Alokasi Stok &amp; Kebutuhan Kas</CardTitle>
              <CardDescription>
                Sumber: <code className="font-data">stock_allocations</code> pada rencana
                aktif.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {allocations.length === 0 ? (
                <EmptyState
                  title="Belum ada alokasi stok pada rencana ini"
                  description="Preview alokasi stok dan skema komisi/konsinyasi dibuat oleh backend setelah Gerbang 2 disetujui."
                />
              ) : (
                <DataTable
                  data={allocations}
                  columns={allocationColumns}
                  rowKey={(row) => row.id}
                  defaultSortKey="kota"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: KIT PELUNCURAN PDF & OUTBOX MOCK */}
        <TabsContent value="kits-outbox" className="space-y-6">
          {/* Kit Peluncuran PDF */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Kit Peluncuran Kota (PDF)</CardTitle>
                  <CardDescription>
                    File PDF dibuat oleh server (<code className="font-data">@react-pdf/renderer</code>)
                    setelah rencana terkunci dan diunduh secara terautentikasi lewat{' '}
                    <code className="font-data">GET /api/kits/:id/download</code>.
                  </CardDescription>
                </div>
                <SyntheticBadge label="Dokumen Demo Sintetis" />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {downloadError ? (
                <ErrorNotice
                  error={downloadError}
                  title="Gagal mengunduh Kit Peluncuran PDF"
                />
              ) : null}

              {kits.length === 0 ? (
                <EmptyState
                  title="Kit Peluncuran PDF belum tersedia"
                  description="Kit PDF per kota (Surabaya, Medan, Makassar) akan dibuat otomatis setelah Gerbang 1, 2, dan 3 disetujui lalu rencana dieksekusi."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {kits.map((kit) => {
                    const cityName =
                      cityById.get(kit.city_id)?.nama_kota ?? kit.city_id.slice(0, 8);
                    const downloadable = kit.status === 'generated';
                    return (
                      <Card key={kit.id} className="bg-background/40">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="text-sm">
                              Kit {cityName} · v{kit.versi}
                            </CardTitle>
                            <StatusBadge status={kit.status} />
                          </div>
                          <CardDescription>
                            Dibuat: {formatDateTimeId(kit.dibuat_pada)}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-1 text-xs text-muted-foreground">
                          <p>
                            Checksum:{' '}
                            <code className="font-data text-foreground">
                              {shortHash(kit.checksum)}
                            </code>
                          </p>
                          <p className="truncate">
                            Berkas:{' '}
                            <code className="font-data text-foreground">
                              {kit.lokasi_berkas}
                            </code>
                          </p>
                        </CardContent>
                        <CardFooter>
                          <Button
                            size="sm"
                            variant={downloadable ? 'default' : 'outline'}
                            className="w-full"
                            disabled={!downloadable || downloadingKitId === kit.id}
                            onClick={() => void handleDownloadKit(kit.id, cityName)}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {downloadingKitId === kit.id
                                ? 'Mengunduh PDF…'
                                : downloadable
                                  ? 'Unduh Kit PDF'
                                  : `Tidak Tersedia (${kit.status})`}
                            </span>
                          </Button>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Status Outbox Mock */}
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>Status Outbox Onboarding (Mock)</CardTitle>
                  <SyntheticBadge label="Adapter Outbox Mock · Tanpa Kirim Nyata" />
                </div>
                <CardDescription>
                  Daftar pesan onboarding ke mitra dari{' '}
                  <code className="font-data">GET /api/outbox</code>. Seluruh alamat
                  penerima memakai domain sintetis <code className="font-data">@example.test</code>.
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={outboxLoading}
                onClick={() => void loadOutbox()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Ulang Outbox</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {outboxError ? (
                <ErrorNotice
                  error={outboxError}
                  title="Gagal memuat pesan outbox"
                  onRetry={() => void loadOutbox()}
                />
              ) : null}

              <DataTable
                data={outbox}
                columns={outboxColumns}
                rowKey={(row) => row.id}
                loading={outboxLoading}
                emptyTitle="Belum ada pesan outbox onboarding"
                emptyDescription="Pesan onboarding mock dibuat otomatis saat rencana dieksekusi setelah Gerbang 3 disetujui."
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
