'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Package,
  ShieldAlert,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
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
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  formatDateId,
  formatDays,
  formatDocumentKind,
  formatGram,
  formatNumber,
  formatRupiah,
} from '@/frontend/format';
import type {
  JenisDokumen,
  ProductDocument,
  ProductWithDocuments,
  ReadinessAuditRow,
} from '@/frontend/types';

const REQUIRED_DOCS: JenisDokumen[] = [
  'bpom',
  'halal',
  'label',
  'uji_kedaluwarsa',
  'bukti_klaim',
];

interface DocumentMatrixRow {
  id: string;
  sku: string;
  nama_produk: string;
  jenis_dokumen: JenisDokumen;
  status: ProductDocument['status'];
  nomor_dokumen_mock: string | null;
  berlaku_sampai: string | null;
  catatan: string | null;
}

export function ProductsReadinessView() {
  const { products, cities, planDetail, planError, refreshCurrentPlan } =
    useWorkspace();

  const [selectedSkuId, setSelectedSkuId] = React.useState<string>('all');
  const [selectedCityId, setSelectedCityId] = React.useState<string>('all');
  const [auditFilter, setAuditFilter] = React.useState<'all' | 'lolos' | 'blocked'>(
    'all',
  );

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

  const totalDocuments = React.useMemo(
    () => products.reduce((sum, p) => sum + p.documents.length, 0),
    [products],
  );

  const validDocuments = React.useMemo(
    () =>
      products.reduce(
        (sum, p) => sum + p.documents.filter((d) => d.status === 'valid').length,
        0,
      ),
    [products],
  );

  const totalStock = React.useMemo(
    () => products.reduce((sum, p) => sum + p.stok, 0),
    [products],
  );

  const audits = React.useMemo(
    () => planDetail?.artifacts.readiness_audits ?? [],
    [planDetail],
  );

  const passedAudits = React.useMemo(
    () => audits.filter((a) => a.lolos).length,
    [audits],
  );

  const blockedAudits = audits.length - passedAudits;

  const docRows = React.useMemo<DocumentMatrixRow[]>(() => {
    const filteredProducts =
      selectedSkuId === 'all'
        ? products
        : products.filter((p) => p.id === selectedSkuId);

    const rows: DocumentMatrixRow[] = [];
    for (const product of filteredProducts) {
      const docMap = new Map(product.documents.map((d) => [d.jenis_dokumen, d]));
      for (const kind of REQUIRED_DOCS) {
        const doc = docMap.get(kind);
        rows.push({
          id: doc?.id ?? `${product.id}-${kind}`,
          sku: product.sku,
          nama_produk: product.nama_produk,
          jenis_dokumen: kind,
          status: doc?.status ?? 'missing',
          nomor_dokumen_mock: doc?.nomor_dokumen_mock ?? null,
          berlaku_sampai: doc?.berlaku_sampai ?? null,
          catatan: doc?.catatan ?? null,
        });
      }
    }
    return rows;
  }, [products, selectedSkuId]);

  const filteredAudits = React.useMemo(() => {
    return audits.filter((row) => {
      if (selectedCityId !== 'all' && row.city_id !== selectedCityId) return false;
      if (auditFilter === 'lolos' && !row.lolos) return false;
      if (auditFilter === 'blocked' && row.lolos) return false;
      return true;
    });
  }, [audits, auditFilter, selectedCityId]);

  const productColumns = React.useMemo<DataTableColumn<ProductWithDocuments>[]>(
    () => [
      {
        key: 'sku',
        header: 'SKU',
        sortValue: (row) => row.sku,
        render: (row) => (
          <div>
            <p className="font-data text-xs font-semibold text-primary">{row.sku}</p>
            <p className="text-[11px] text-muted-foreground">{row.kategori}</p>
          </div>
        ),
      },
      {
        key: 'nama_produk',
        header: 'Nama Produk & Klaim',
        sortValue: (row) => row.nama_produk,
        render: (row) => (
          <div className="max-w-xs">
            <p className="font-medium text-foreground">{row.nama_produk}</p>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              {row.teks_klaim ?? 'Tidak ada klaim khusus'}
            </p>
          </div>
        ),
      },
      {
        key: 'hpp',
        header: 'HPP',
        align: 'right',
        sortValue: (row) => row.hpp,
        render: (row) => <span className="font-data">{formatRupiah(row.hpp)}</span>,
      },
      {
        key: 'packaging_cost',
        header: 'Kemasan',
        align: 'right',
        sortValue: (row) => row.packaging_cost,
        render: (row) => (
          <span className="font-data">{formatRupiah(row.packaging_cost)}</span>
        ),
      },
      {
        key: 'berat_gram',
        header: 'Berat',
        align: 'right',
        sortValue: (row) => row.berat_gram,
        render: (row) => <span className="font-data">{formatGram(row.berat_gram)}</span>,
      },
      {
        key: 'masa_simpan_hari',
        header: 'Masa Simpan',
        align: 'right',
        sortValue: (row) => row.masa_simpan_hari,
        render: (row) => (
          <span className="font-data">{formatDays(row.masa_simpan_hari)}</span>
        ),
      },
      {
        key: 'stok',
        header: 'Stok Gudang',
        align: 'right',
        sortValue: (row) => row.stok,
        render: (row) => (
          <span className="font-data font-semibold">
            {formatNumber(row.stok)} unit
          </span>
        ),
      },
      {
        key: 'docs',
        header: 'Kelengkapan Dokumen',
        render: (row) => {
          const validCount = row.documents.filter((d) => d.status === 'valid').length;
          const allValid = validCount >= REQUIRED_DOCS.length;
          return (
            <div className="flex items-center gap-2">
              <StatusBadge
                status={allValid ? 'valid' : 'warning'}
                label={`${validCount}/${REQUIRED_DOCS.length} Valid`}
              />
            </div>
          );
        },
      },
    ],
    [],
  );

  const docColumns = React.useMemo<DataTableColumn<DocumentMatrixRow>[]>(
    () => [
      {
        key: 'sku',
        header: 'SKU',
        sortValue: (row) => row.sku,
        render: (row) => (
          <div>
            <p className="font-data text-xs font-semibold text-primary">{row.sku}</p>
            <p className="text-xs text-muted-foreground">{row.nama_produk}</p>
          </div>
        ),
      },
      {
        key: 'jenis_dokumen',
        header: 'Jenis Dokumen',
        sortValue: (row) => row.jenis_dokumen,
        render: (row) => (
          <div>
            <p className="font-medium text-foreground">
              {formatDocumentKind(row.jenis_dokumen)}
            </p>
            <p className="font-data text-[11px] text-muted-foreground">
              {row.jenis_dokumen}
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortValue: (row) => row.status,
        render: (row) => <StatusBadge status={row.status} />,
      },
      {
        key: 'nomor',
        header: 'Nomor Dokumen (Mock)',
        render: (row) => (
          <span className="font-data text-xs text-foreground">
            {row.nomor_dokumen_mock ?? '—'}
          </span>
        ),
      },
      {
        key: 'berlaku_sampai',
        header: 'Berlaku Sampai',
        render: (row) => (
          <span className="font-data text-xs">
            {formatDateId(row.berlaku_sampai)}
          </span>
        ),
      },
      {
        key: 'catatan',
        header: 'Bukti & Catatan',
        render: (row) => (
          <span className="text-xs text-muted-foreground">
            {row.catatan ?? 'Terverifikasi pada seed sintetis.'}
          </span>
        ),
      },
    ],
    [],
  );

  const auditColumns = React.useMemo<DataTableColumn<ReadinessAuditRow>[]>(
    () => [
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
              <p className="text-xs text-muted-foreground">{p?.nama_produk ?? '—'}</p>
            </div>
          );
        },
      },
      {
        key: 'city',
        header: 'Kota Tujuan',
        sortValue: (row) => cityById.get(row.city_id)?.nama_kota ?? row.city_id,
        render: (row) => {
          const c = cityById.get(row.city_id);
          return (
            <div>
              <p className="font-medium text-foreground">
                {c?.nama_kota ?? row.city_id.slice(0, 8)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {c ? `${c.provinsi} · ${c.pulau}` : ''}
              </p>
            </div>
          );
        },
      },
      {
        key: 'status',
        header: 'Status Kesiapan',
        sortValue: (row) => (row.lolos ? 1 : 0),
        render: (row) => {
          const hasWarning = row.temuan.some((t) => t.level === 'warning');
          const status = !row.lolos ? 'blocked' : hasWarning ? 'warning' : 'lolos';
          return <StatusBadge status={status} />;
        },
      },
      {
        key: 'ringkasan',
        header: 'Ringkasan & Bukti Temuan',
        render: (row) => (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">
              {row.ringkasan ??
                (row.lolos
                  ? 'Semua syarat izin, label, halal, dan masa simpan terpenuhi.'
                  : 'Ditemukan syarat yang memblokir peluncuran.')}
            </p>
            {row.temuan.length > 0 ? (
              <ul className="space-y-1">
                {row.temuan.map((t, idx) => (
                  <li
                    key={`${row.id}-finding-${idx}`}
                    className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    <StatusBadge status={t.level} />
                    <Badge variant="outline" className="font-data text-[11px]">
                      {t.jenis}
                    </Badge>
                    <span>{t.alasan}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-emerald-700">
                Tidak ada temuan blocked maupun warning.
              </p>
            )}
          </div>
        ),
      },
    ],
    [cityById, productById],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product & Readiness"
        description="Katalog 3 SKU, verifikasi 5 dokumen wajib (BPOM, Halal, Label, Uji Kedaluwarsa, Bukti Klaim), dan hasil audit kesiapan ekspansi per kota tujuan."
        badges={
          <>
            <SyntheticBadge />
            {planDetail ? (
              <Badge variant="secondary" className="font-data">
                Rencana v{planDetail.plan.versi}
              </Badge>
            ) : null}
          </>
        }
      />

      {planError ? (
        <ErrorNotice
          error={planError}
          title="Gagal memuat detail audit kesiapan rencana"
          onRetry={() => void refreshCurrentPlan()}
        />
      ) : null}

      {/* Ringkasan KPI */}
      <section aria-label="Ringkasan produk dan kesiapan" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Total SKU Katalog</span>
              <Package className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">{products.length} SKU</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Total stok gudang:{' '}
            <span className="font-data font-semibold text-foreground">
              {formatNumber(totalStock)} unit
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Dokumen Wajib Valid</span>
              <FileCheck2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">
              {validDocuments}/{totalDocuments}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Mencakup BPOM, Halal, Label, Uji Kedaluwarsa &amp; Bukti Klaim
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Audit SKU × Kota Lolos</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">
              {audits.length > 0 ? `${passedAudits}/${audits.length}` : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {audits.length > 0
              ? `Hasil rule engine pada rencana v${planDetail?.plan.versi}`
              : 'Belum ada rencana aktif di backend'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Kombinasi Diblokir</span>
              <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="font-data text-2xl">
              {audits.length > 0 ? blockedAudits : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            SKU diblokir otomatis tidak masuk katalog ekspansi kota terkait
          </CardContent>
        </Card>
      </section>

      {/* Bagian 1: Katalog 3 SKU */}
      <Card>
        <CardHeader>
          <CardTitle>Katalog 3 SKU</CardTitle>
          <CardDescription>
            Data master dari <code className="font-data">GET /api/products</code>{' '}
            (seluruh angka HPP, kemasan, berat, stok, dan masa simpan bersumber dari backend).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            data={products}
            columns={productColumns}
            rowKey={(row) => row.id}
            defaultSortKey="sku"
            emptyTitle="Katalog SKU belum tersedia"
            emptyDescription="Pastikan seed data sintetis telah dijalankan pada database backend."
          />
        </CardContent>
      </Card>

      {/* Bagian 2: Matriks 5 Dokumen */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Status 5 Dokumen Kepatuhan per SKU</CardTitle>
            <CardDescription>
              Memeriksa kelengkapan <code className="font-data">bpom</code>,{' '}
              <code className="font-data">halal</code>,{' '}
              <code className="font-data">label</code>,{' '}
              <code className="font-data">uji_kedaluwarsa</code>, dan{' '}
              <code className="font-data">bukti_klaim</code>.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Filter SKU:</span>
            <Select value={selectedSkuId} onValueChange={setSelectedSkuId}>
              <SelectTrigger aria-label="Filter dokumen berdasarkan SKU" className="w-56">
                <SelectValue placeholder="Semua SKU" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua SKU ({products.length})</SelectItem>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.sku} — {p.nama_produk}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            data={docRows}
            columns={docColumns}
            rowKey={(row) => row.id}
            defaultSortKey="sku"
            emptyTitle="Dokumen produk tidak ditemukan"
            emptyDescription="Tidak ada dokumen yang cocok dengan filter SKU saat ini."
          />
        </CardContent>
      </Card>

      {/* Bagian 3: Hasil Audit Kesiapan per SKU × Kota */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Hasil Audit Kesiapan per SKU &amp; Kota Tujuan</CardTitle>
            <CardDescription>
              Output deterministik rule engine backend (
              <code className="font-data">readiness_audits</code>) beserta alasan &amp;
              bukti temuan. Aturan kesiapan tidak dapat ditimpa oleh UI maupun LLM.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedCityId} onValueChange={setSelectedCityId}>
              <SelectTrigger aria-label="Filter audit berdasarkan kota" className="w-44">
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

            <Select
              value={auditFilter}
              onValueChange={(v) => setAuditFilter(v as 'all' | 'lolos' | 'blocked')}
            >
              <SelectTrigger aria-label="Filter status audit" className="w-40">
                <SelectValue placeholder="Semua Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="lolos">Siap (Lolos)</SelectItem>
                <SelectItem value="blocked">Diblokir</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {blockedAudits > 0 ? (
            <Alert variant="destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <div>
                <AlertTitle>
                  Terdapat {blockedAudits} kombinasi SKU–kota yang diblokir
                </AlertTitle>
                <AlertDescription>
                  SKU berstatus diblokir otomatis dikecualikan dari katalog harga dan
                  alokasi stok kota terkait sampai temuan diperbaiki.
                </AlertDescription>
              </div>
            </Alert>
          ) : null}

          {audits.length === 0 ? (
            <EmptyState
              title="Belum ada hasil audit rencana ekspansi"
              description="Data master 3 SKU dan 15 dokumen sudah tersedia di atas. Hasil audit kesiapan per kombinasi SKU × kota akan tampil otomatis setelah rencana ekspansi (launch_plans) dibuat."
            />
          ) : (
            <DataTable
              data={filteredAudits}
              columns={auditColumns}
              rowKey={(row) => row.id}
              emptyTitle="Tidak ada audit yang cocok dengan filter"
              emptyDescription="Ubah filter kota atau status untuk melihat seluruh hasil audit."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
