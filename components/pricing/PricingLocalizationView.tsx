'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Languages,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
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
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { pricingApi } from '@/frontend/api-client';
import { buildLocalizationDraftsAdapter } from '@/frontend/agent-adapter';
import {
  bpsToChartPercent,
  formatBps,
  formatDocumentKind,
  formatGram,
  formatRupiah,
} from '@/frontend/format';
import type { PricingResult, PricingSimulateInput } from '@/frontend/types';

interface MatrixScenarioItem {
  id: string;
  product_id: string;
  sku: string;
  nama_produk: string;
  city_id: string;
  nama_kota: string;
  source: 'plan' | 'simulated';
  result: PricingResult;
}

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return undefined;
  return Math.trunc(num);
}

export function PricingLocalizationView() {
  const { brand, cities, products, planDetail } = useWorkspace();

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

  const [selectedProductId, setSelectedProductId] = React.useState<string>('');
  const [selectedCityId, setSelectedCityId] = React.useState<string>('');

  // Form overrides (opsional — jika kosong, backend pakai nilai DB/tarif aktif)
  const [tarifPerKg, setTarifPerKg] = React.useState('');
  const [minimumCharge, setMinimumCharge] = React.useState('');
  const [handlingFee, setHandlingFee] = React.useState('');
  const [fulfillment, setFulfillment] = React.useState('');
  const [targetMarginBrandBps, setTargetMarginBrandBps] = React.useState('');
  const [resellerPriceOverride, setResellerPriceOverride] = React.useState('');
  const [srpOverride, setSrpOverride] = React.useState('');

  const [simulating, setSimulating] = React.useState(false);
  const [simResult, setSimResult] = React.useState<PricingResult | null>(null);
  const [simError, setSimError] = React.useState<unknown>(null);

  // Perbandingan semua SKU × Kota untuk grafik Recharts (dari planDetail atau panggilan API batch)
  const [chartSkuId, setChartSkuId] = React.useState<string>('');
  const [simulatedMatrix, setSimulatedMatrix] = React.useState<MatrixScenarioItem[]>(
    [],
  );
  const [loadingMatrix, setLoadingMatrix] = React.useState(false);
  const [matrixError, setMatrixError] = React.useState<unknown>(null);

  // Filter lokalisasi
  const [locCityFilter, setLocCityFilter] = React.useState<string>('all');
  const [onlyFlaggedClaims, setOnlyFlaggedClaims] = React.useState(false);

  React.useEffect(() => {
    if (!selectedProductId && products[0]) {
      setSelectedProductId(products[0].id);
      setChartSkuId(products[0].id);
    }
  }, [products, selectedProductId]);

  React.useEffect(() => {
    if (!selectedCityId && destinationCities[0]) {
      setSelectedCityId(destinationCities[0].id);
    }
  }, [destinationCities, selectedCityId]);

  const runSimulation = React.useCallback(
    async (overrideInput?: Partial<PricingSimulateInput>) => {
      const productId = overrideInput?.product_id ?? selectedProductId;
      const cityId = overrideInput?.city_id ?? selectedCityId;
      if (!productId || !cityId) return;

      const payload: PricingSimulateInput = {
        product_id: productId,
        city_id: cityId,
      };

      const tarif = overrideInput?.tarif_per_kg ?? parseOptionalInt(tarifPerKg);
      const minCharge =
        overrideInput?.minimum_charge ?? parseOptionalInt(minimumCharge);
      const handling = overrideInput?.handling_fee ?? parseOptionalInt(handlingFee);
      const fulfill = overrideInput?.fulfillment ?? parseOptionalInt(fulfillment);
      const targetBrand =
        overrideInput?.target_margin_brand_bps ??
        parseOptionalInt(targetMarginBrandBps);
      const resellerOv =
        overrideInput?.reseller_price_override ??
        parseOptionalInt(resellerPriceOverride);
      const srpOv = overrideInput?.srp_override ?? parseOptionalInt(srpOverride);

      if (tarif !== undefined) payload.tarif_per_kg = tarif;
      if (minCharge !== undefined) payload.minimum_charge = minCharge;
      if (handling !== undefined) payload.handling_fee = handling;
      if (fulfill !== undefined) payload.fulfillment = fulfill;
      if (targetBrand !== undefined) payload.target_margin_brand_bps = targetBrand;
      if (resellerOv !== undefined) payload.reseller_price_override = resellerOv;
      if (srpOv !== undefined) payload.srp_override = srpOv;

      setSimulating(true);
      setSimError(null);
      try {
        const result = await pricingApi.simulate(payload);
        setSimResult(result);
      } catch (err) {
        setSimError(err);
      } finally {
        setSimulating(false);
      }
    },
    [
      fulfillment,
      handlingFee,
      minimumCharge,
      resellerPriceOverride,
      selectedCityId,
      selectedProductId,
      srpOverride,
      targetMarginBrandBps,
      tarifPerKg,
    ],
  );

  // Jalankan simulasi awal otomatis saat SKU & kota siap
  React.useEffect(() => {
    if (selectedProductId && selectedCityId && !simResult && !simulating) {
      void runSimulation({ product_id: selectedProductId, city_id: selectedCityId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProductId, selectedCityId]);

  const handleResetOverrides = () => {
    setTarifPerKg('');
    setMinimumCharge('');
    setHandlingFee('');
    setFulfillment('');
    setTargetMarginBrandBps('');
    setResellerPriceOverride('');
    setSrpOverride('');
    if (selectedProductId && selectedCityId) {
      setSimulating(true);
      setSimError(null);
      void pricingApi
        .simulate({ product_id: selectedProductId, city_id: selectedCityId })
        .then(setSimResult)
        .catch(setSimError)
        .finally(() => setSimulating(false));
    }
  };

  const handlePrefillFreightSurge35 = () => {
    if (!simResult || !selectedProductId || !selectedCityId) return;
    // Hanya mengisi angka input kenaikan ongkir +35% lalu menyerahkan seluruh kalkulasi ke POST /api/pricing/simulate
    const bumpedTarif = Math.floor(simResult.asumsi_tarif.tarif_per_kg * 1.35 + 0.5);
    const bumpedMin = Math.floor(simResult.asumsi_tarif.minimum_charge * 1.35 + 0.5);
    setTarifPerKg(String(bumpedTarif));
    setMinimumCharge(String(bumpedMin));
    setResellerPriceOverride(String(simResult.reseller_price));
    setSrpOverride(String(simResult.srp));
    void runSimulation({
      product_id: selectedProductId,
      city_id: selectedCityId,
      tarif_per_kg: bumpedTarif,
      minimum_charge: bumpedMin,
      reseller_price_override: simResult.reseller_price,
      srp_override: simResult.srp,
    });
  };

  // Sumber skenario untuk grafik: utamakan pricing_scenarios dari plan aktif, fallback ke simulasi API batch
  const planMatrixItems = React.useMemo<MatrixScenarioItem[]>(() => {
    const scenarios = planDetail?.artifacts.pricing_scenarios ?? [];
    return scenarios.map((sc) => {
      const p = productById.get(sc.product_id);
      const c = cityById.get(sc.city_id);
      return {
        id: sc.id,
        product_id: sc.product_id,
        sku: p?.sku ?? sc.product_id.slice(0, 8),
        nama_produk: p?.nama_produk ?? '—',
        city_id: sc.city_id,
        nama_kota: c?.nama_kota ?? sc.city_id.slice(0, 8),
        source: 'plan',
        result: sc,
      };
    });
  }, [cityById, planDetail, productById]);

  const loadBaselineMatrixFromApi = React.useCallback(async () => {
    if (products.length === 0 || destinationCities.length === 0) return;
    setLoadingMatrix(true);
    setMatrixError(null);
    try {
      const tasks: Array<Promise<MatrixScenarioItem>> = [];
      for (const p of products) {
        for (const c of destinationCities) {
          tasks.push(
            pricingApi
              .simulate({ product_id: p.id, city_id: c.id })
              .then((result) => ({
                id: `${p.id}-${c.id}`,
                product_id: p.id,
                sku: p.sku,
                nama_produk: p.nama_produk,
                city_id: c.id,
                nama_kota: c.nama_kota,
                source: 'simulated' as const,
                result,
              })),
          );
        }
      }
      const rows = await Promise.all(tasks);
      setSimulatedMatrix(rows);
    } catch (err) {
      setMatrixError(err);
    } finally {
      setLoadingMatrix(false);
    }
  }, [destinationCities, products]);

  // Jika belum ada rencana aktif di backend, muat perbandingan baseline lewat API simulator secara otomatis
  React.useEffect(() => {
    if (
      planMatrixItems.length === 0 &&
      simulatedMatrix.length === 0 &&
      !loadingMatrix &&
      products.length > 0 &&
      destinationCities.length > 0
    ) {
      void loadBaselineMatrixFromApi();
    }
  }, [
    destinationCities.length,
    loadBaselineMatrixFromApi,
    loadingMatrix,
    planMatrixItems.length,
    products.length,
    simulatedMatrix.length,
  ]);

  const activeMatrix =
    planMatrixItems.length > 0 ? planMatrixItems : simulatedMatrix;

  const chartData = React.useMemo(() => {
    const skuFilter = chartSkuId || products[0]?.id;
    return activeMatrix
      .filter((item) => (!skuFilter ? true : item.product_id === skuFilter))
      .map((item) => ({
        kota: item.nama_kota,
        marginBrandPersen: bpsToChartPercent(item.result.margin_brand_bps),
        marginResellerPersen: bpsToChartPercent(item.result.margin_reseller_bps),
        landedCost: item.result.landed_cost,
        srp: item.result.srp,
        meetsTarget: item.result.meets_target,
      }));
  }, [activeMatrix, chartSkuId, products]);

  const targetBrandPercent = brand
    ? bpsToChartPercent(brand.target_margin_brand_bps)
    : 20;
  const minResellerPercent = brand
    ? bpsToChartPercent(brand.margin_reseller_min_bps)
    : 15;

  const matrixColumns = React.useMemo<DataTableColumn<MatrixScenarioItem>[]>(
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
        key: 'kota',
        header: 'Kota Tujuan',
        sortValue: (row) => row.nama_kota,
        render: (row) => <span className="font-medium">{row.nama_kota}</span>,
      },
      {
        key: 'ongkir',
        header: 'Ongkir/Unit',
        align: 'right',
        sortValue: (row) => row.result.ongkir_unit,
        render: (row) => (
          <span className="font-data">{formatRupiah(row.result.ongkir_unit)}</span>
        ),
      },
      {
        key: 'landed',
        header: 'Landed Cost',
        align: 'right',
        sortValue: (row) => row.result.landed_cost,
        render: (row) => (
          <span className="font-data font-medium">
            {formatRupiah(row.result.landed_cost)}
          </span>
        ),
      },
      {
        key: 'reseller_price',
        header: 'Harga Reseller',
        align: 'right',
        sortValue: (row) => row.result.reseller_price,
        render: (row) => (
          <span className="font-data">
            {formatRupiah(row.result.reseller_price)}
          </span>
        ),
      },
      {
        key: 'srp',
        header: 'SRP',
        align: 'right',
        sortValue: (row) => row.result.srp,
        render: (row) => (
          <span className="font-data font-semibold">
            {formatRupiah(row.result.srp)}
          </span>
        ),
      },
      {
        key: 'margin_brand',
        header: 'Margin Brand',
        align: 'right',
        sortValue: (row) => row.result.margin_brand_bps,
        render: (row) => (
          <span className="font-data font-semibold text-primary">
            {formatBps(row.result.margin_brand_bps)}
          </span>
        ),
      },
      {
        key: 'margin_reseller',
        header: 'Margin Reseller',
        align: 'right',
        sortValue: (row) => row.result.margin_reseller_bps,
        render: (row) => (
          <span className="font-data">
            {formatBps(row.result.margin_reseller_bps)}
          </span>
        ),
      },
      {
        key: 'meets_target',
        header: 'Status Target',
        sortValue: (row) => (row.result.meets_target ? 1 : 0),
        render: (row) => (
          <StatusBadge
            status={row.result.meets_target ? 'meets_target' : 'below_target'}
          />
        ),
      },
    ],
    [],
  );

  // Draf lokalisasi dari adapter sementara AI Engineering
  const localizationDrafts = React.useMemo(
    () => buildLocalizationDraftsAdapter({ products, cities, planDetail }),
    [cities, planDetail, products],
  );

  const filteredDrafts = React.useMemo(() => {
    return localizationDrafts.filter((draft) => {
      if (locCityFilter !== 'all' && draft.city_id !== locCityFilter) return false;
      if (
        onlyFlaggedClaims &&
        !draft.penanda_klaim.some((c) => c.status === 'perlu_bukti')
      ) {
        return false;
      }
      return true;
    });
  }, [locCityFilter, localizationDrafts, onlyFlaggedClaims]);

  const flaggedDraftCount = React.useMemo(
    () =>
      localizationDrafts.filter((d) =>
        d.penanda_klaim.some((c) => c.status === 'perlu_bukti'),
      ).length,
    [localizationDrafts],
  );

  const selectedProduct = productById.get(selectedProductId);
  const selectedCity = cityById.get(selectedCityId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing & Localization"
        description="Simulator harga landed deterministik ke POST /api/pricing/simulate, grafik perbandingan margin per kota, serta draf lokalisasi dengan penanda klaim tanpa bukti."
        badges={
          <>
            <SyntheticBadge label="Tarif Logistik Mock" />
            {brand ? (
              <Badge variant="secondary" className="font-data">
                Target Brand ≥ {formatBps(brand.target_margin_brand_bps)} · Reseller{' '}
                {formatBps(brand.margin_reseller_min_bps)}–
                {formatBps(brand.margin_reseller_max_bps)}
              </Badge>
            ) : null}
          </>
        }
      />

      <Tabs defaultValue="simulator">
        <TabsList>
          <TabsTrigger value="simulator">
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>Simulator Harga &amp; Grafik Margin</span>
          </TabsTrigger>
          <TabsTrigger value="localization">
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span>Draf Lokalisasi &amp; Penanda Klaim</span>
            {flaggedDraftCount > 0 ? (
              <Badge variant="danger" className="ml-1 font-data text-[11px]">
                {flaggedDraftCount} perlu bukti
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: SIMULATOR + GRAFIK MARGIN */}
        <TabsContent value="simulator" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Panel Input Simulator */}
            <Card className="xl:col-span-5">
              <CardHeader>
                <CardTitle>Parameter Simulator Landed Cost</CardTitle>
                <CardDescription>
                  Stateless via <code className="font-data">POST /api/pricing/simulate</code>.
                  Biarkan kolom opsional kosong untuk memakai tarif &amp; HPP aktif di server.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runSimulation();
                  }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="sim-sku">SKU Produk</Label>
                      <Select
                        value={selectedProductId}
                        onValueChange={(val) => {
                          setSelectedProductId(val);
                          setResellerPriceOverride('');
                          setSrpOverride('');
                          if (selectedCityId) {
                            void runSimulation({
                              product_id: val,
                              city_id: selectedCityId,
                              reseller_price_override: undefined,
                              srp_override: undefined,
                            });
                          }
                        }}
                      >
                        <SelectTrigger id="sim-sku">
                          <SelectValue placeholder="Pilih SKU" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.sku} — {p.nama_produk}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sim-city">Kota Tujuan</Label>
                      <Select
                        value={selectedCityId}
                        onValueChange={(val) => {
                          setSelectedCityId(val);
                          setTarifPerKg('');
                          setMinimumCharge('');
                          setResellerPriceOverride('');
                          setSrpOverride('');
                          if (selectedProductId) {
                            setSimulating(true);
                            void pricingApi
                              .simulate({
                                product_id: selectedProductId,
                                city_id: val,
                              })
                              .then(setSimResult)
                              .catch(setSimError)
                              .finally(() => setSimulating(false));
                          }
                        }}
                      >
                        <SelectTrigger id="sim-city">
                          <SelectValue placeholder="Pilih kota" />
                        </SelectTrigger>
                        <SelectContent>
                          {destinationCities.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nama_kota} ({c.pulau})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {selectedProduct ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                      <span>
                        HPP default:{' '}
                        <strong className="font-data text-foreground">
                          {formatRupiah(selectedProduct.hpp)}
                        </strong>
                      </span>
                      <span>
                        Kemasan:{' '}
                        <strong className="font-data text-foreground">
                          {formatRupiah(selectedProduct.packaging_cost)}
                        </strong>
                      </span>
                      <span>
                        Berat:{' '}
                        <strong className="font-data text-foreground">
                          {formatGram(selectedProduct.berat_gram)}
                        </strong>
                      </span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="sim-tarif">Override Tarif/kg (Rp)</Label>
                      <Input
                        id="sim-tarif"
                        type="number"
                        min={0}
                        step={500}
                        placeholder={
                          simResult
                            ? String(simResult.asumsi_tarif.tarif_per_kg)
                            : 'Default DB'
                        }
                        value={tarifPerKg}
                        onChange={(e) => setTarifPerKg(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sim-min-charge">Minimum Charge (Rp)</Label>
                      <Input
                        id="sim-min-charge"
                        type="number"
                        min={0}
                        step={500}
                        placeholder={
                          simResult
                            ? String(simResult.asumsi_tarif.minimum_charge)
                            : 'Default DB'
                        }
                        value={minimumCharge}
                        onChange={(e) => setMinimumCharge(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sim-handling">Handling Fee (Rp)</Label>
                      <Input
                        id="sim-handling"
                        type="number"
                        min={0}
                        step={100}
                        placeholder={
                          simResult
                            ? String(simResult.asumsi_tarif.handling_fee)
                            : 'Default DB'
                        }
                        value={handlingFee}
                        onChange={(e) => setHandlingFee(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sim-fulfillment">Fulfillment (Rp)</Label>
                      <Input
                        id="sim-fulfillment"
                        type="number"
                        min={0}
                        step={100}
                        placeholder={simResult ? String(simResult.fulfillment) : '1500'}
                        value={fulfillment}
                        onChange={(e) => setFulfillment(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sim-reseller-override">
                        Override Harga Reseller (Rp)
                      </Label>
                      <Input
                        id="sim-reseller-override"
                        type="number"
                        min={0}
                        step={100}
                        placeholder="Otomatis dari target"
                        value={resellerPriceOverride}
                        onChange={(e) => setResellerPriceOverride(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="sim-srp-override">Override SRP (Rp)</Label>
                      <Input
                        id="sim-srp-override"
                        type="number"
                        min={0}
                        step={500}
                        placeholder="Otomatis dari target"
                        value={srpOverride}
                        onChange={(e) => setSrpOverride(e.target.value)}
                      />
                    </div>

                    <div className="col-span-2 space-y-1.5">
                      <Label htmlFor="sim-target-brand">
                        Target Margin Brand (bps · 2000 = 20,00%)
                      </Label>
                      <Input
                        id="sim-target-brand"
                        type="number"
                        min={0}
                        max={9999}
                        step={50}
                        placeholder={
                          brand ? String(brand.target_margin_brand_bps) : '2000'
                        }
                        value={targetMarginBrandBps}
                        onChange={(e) => setTargetMarginBrandBps(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="submit" disabled={simulating}>
                      <Calculator className="h-4 w-4" aria-hidden="true" />
                      <span>{simulating ? 'Menghitung…' : 'Hitung via API'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={simulating || !simResult}
                      onClick={handlePrefillFreightSurge35}
                    >
                      <TrendingUp className="h-4 w-4" aria-hidden="true" />
                      <span>Uji Ongkir +35% (Harga Tetap)</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={simulating}
                      onClick={handleResetOverrides}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Panel Output Simulator */}
            <Card className="xl:col-span-7">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>
                    Hasil Kalkulasi Deterministik
                    {selectedProduct && selectedCity
                      ? ` · ${selectedProduct.sku} → ${selectedCity.nama_kota}`
                      : ''}
                  </CardTitle>
                  <CardDescription>
                    Seluruh komponen rupiah integer dan margin basis points (bps) dihitung
                    oleh mesin pricing backend.
                  </CardDescription>
                </div>
                {simResult ? (
                  <StatusBadge
                    status={simResult.meets_target ? 'meets_target' : 'below_target'}
                  />
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4">
                {simError ? (
                  <ErrorNotice
                    error={simError}
                    title="Simulasi harga ditolak backend"
                    onRetry={() => void runSimulation()}
                  />
                ) : null}

                {simResult ? (
                  <>
                    {!simResult.meets_target ? (
                      <Alert variant="warning">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
                          aria-hidden="true"
                        />
                        <div>
                          <AlertTitle>Margin Tidak Memenuhi Target Ekspansi</AlertTitle>
                          <AlertDescription>
                            Margin brand ({formatBps(simResult.margin_brand_bps)}) atau
                            margin reseller ({formatBps(simResult.margin_reseller_bps)})
                            berada di luar ambang target. Uji penyesuaian harga reseller/SRP
                            atau hapus override harga untuk melihat rekomendasi harga baru.
                          </AlertDescription>
                        </div>
                      </Alert>
                    ) : null}

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-border bg-muted/40 p-3">
                        <p className="text-xs text-muted-foreground">Landed Cost</p>
                        <p className="mt-1 font-data text-lg font-bold text-foreground">
                          {formatRupiah(simResult.landed_cost)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/40 p-3">
                        <p className="text-xs text-muted-foreground">Harga Reseller</p>
                        <p className="mt-1 font-data text-lg font-bold text-foreground">
                          {formatRupiah(simResult.reseller_price)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-muted/40 p-3">
                        <p className="text-xs text-muted-foreground">SRP Konsumen</p>
                        <p className="mt-1 font-data text-lg font-bold text-foreground">
                          {formatRupiah(simResult.srp)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
                        <p className="text-xs text-blue-900">Margin Brand</p>
                        <p className="mt-1 font-data text-lg font-bold text-primary">
                          {formatBps(simResult.margin_brand_bps)}
                        </p>
                        <p className="font-data text-[11px] text-muted-foreground">
                          {simResult.margin_brand_bps} bps
                        </p>
                      </div>
                      <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3">
                        <p className="text-xs text-sky-900">Margin Reseller</p>
                        <p className="mt-1 font-data text-lg font-bold text-sky-800">
                          {formatBps(simResult.margin_reseller_bps)}
                        </p>
                        <p className="font-data text-[11px] text-muted-foreground">
                          {simResult.margin_reseller_bps} bps
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-3">
                        <p className="text-xs text-muted-foreground">Asuransi Tarif</p>
                        <p className="mt-1 font-data text-lg font-bold text-foreground">
                          {formatBps(simResult.asumsi_tarif.asuransi_bps)}
                        </p>
                        <p className="font-data text-[11px] text-muted-foreground">
                          {formatRupiah(simResult.asuransi)} / unit
                        </p>
                      </div>
                    </div>

                    {/* Rincian Struktur Biaya */}
                    <div className="rounded-lg border border-border">
                      <div className="border-b border-border bg-muted/50 px-3.5 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Rincian Komponen Harga Landed (Integer Rupiah)
                      </div>
                      <dl className="divide-y divide-border/70 text-sm">
                        {[
                          ['HPP Produk', simResult.hpp],
                          ['Biaya Kemasan', simResult.biaya_kemasan],
                          ['Ongkir per Unit (min. charge / berat)', simResult.ongkir_unit],
                          ['Asuransi Pengiriman', simResult.asuransi],
                          ['Handling Fee', simResult.handling],
                          ['Biaya Fulfillment Kota Tujuan', simResult.fulfillment],
                        ].map(([label, amount]) => (
                          <div
                            key={String(label)}
                            className="flex items-center justify-between px-3.5 py-2"
                          >
                            <dt className="text-xs text-muted-foreground">{label}</dt>
                            <dd className="font-data text-xs font-medium text-foreground">
                              {formatRupiah(Number(amount))}
                            </dd>
                          </div>
                        ))}
                        <div className="flex items-center justify-between bg-secondary/50 px-3.5 py-2.5">
                          <dt className="text-xs font-semibold text-foreground">
                            Total Landed Cost
                          </dt>
                          <dd className="font-data text-sm font-bold text-primary">
                            {formatRupiah(simResult.landed_cost)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </>
                ) : (
                  <EmptyState
                    title="Menunggu simulasi harga"
                    description="Pilih SKU dan kota tujuan lalu klik Hitung via API untuk melihat rincian harga landed."
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {/* Grafik Perbandingan Margin per Kota (Recharts) */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>Grafik Margin Brand vs Reseller per Kota</CardTitle>
                  <Badge variant="outline" className="text-[11px]">
                    {planMatrixItems.length > 0
                      ? `Sumber: Rencana v${planDetail?.plan.versi}`
                      : 'Sumber: Simulasi Baseline API'}
                  </Badge>
                </div>
                <CardDescription>
                  Perbandingan margin brand terhadap garis target minimum ({targetBrandPercent}%)
                  dan margin reseller (rentang {minResellerPercent}–20%).
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={chartSkuId} onValueChange={setChartSkuId}>
                  <SelectTrigger aria-label="Pilih SKU untuk grafik margin" className="w-56">
                    <SelectValue placeholder="Pilih SKU" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.sku} — {p.nama_produk}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {planMatrixItems.length === 0 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loadingMatrix}
                    onClick={() => void loadBaselineMatrixFromApi()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Muat Ulang Simulasi</span>
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {matrixError ? (
                <ErrorNotice
                  error={matrixError}
                  title="Gagal memuat matriks perbandingan harga"
                  onRetry={() => void loadBaselineMatrixFromApi()}
                />
              ) : null}

              {chartData.length > 0 ? (
                <div
                  className="h-72 w-full"
                  role="img"
                  aria-label="Grafik batang perbandingan margin brand dan margin reseller per kota tujuan"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 12, right: 24, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#d8e2f0" />
                      <XAxis dataKey="kota" tick={{ fontSize: 12, fill: '#0f172a' }} />
                      <YAxis
                        domain={[0, 30]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 12, fill: '#475569' }}
                      />
                      <Tooltip
                        formatter={(value, name) => [
                          `${Number(value).toFixed(2)}%`,
                          String(name),
                        ]}
                        contentStyle={{
                          borderRadius: '8px',
                          borderColor: '#d8e2f0',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <ReferenceLine
                        y={targetBrandPercent}
                        stroke="#dc2626"
                        strokeDasharray="4 4"
                        label={{
                          value: `Target Brand ${targetBrandPercent}%`,
                          position: 'insideTopRight',
                          fill: '#dc2626',
                          fontSize: 11,
                        }}
                      />
                      <ReferenceLine
                        y={minResellerPercent}
                        stroke="#d97706"
                        strokeDasharray="3 3"
                        label={{
                          value: `Min Reseller ${minResellerPercent}%`,
                          position: 'insideBottomRight',
                          fill: '#b45309',
                          fontSize: 11,
                        }}
                      />
                      <Bar
                        dataKey="marginBrandPersen"
                        name="Margin Brand (%)"
                        fill="#1e40af"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={48}
                      />
                      <Bar
                        dataKey="marginResellerPersen"
                        name="Margin Reseller (%)"
                        fill="#0284c7"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={48}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}

              {/* Fallback Tabel Semantik Aksesibel untuk seluruh 3 SKU × 3 Kota */}
              <DataTable
                data={activeMatrix}
                columns={matrixColumns}
                rowKey={(row) => row.id}
                loading={loadingMatrix}
                defaultSortKey="sku"
                caption="Tabel lengkap harga landed, harga reseller, SRP, dan margin per SKU & kota tujuan."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: DRAF LOKALISASI & PENANDA KLAIM */}
        <TabsContent value="localization" className="space-y-4">
          <Alert variant="warning">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <AlertTitle>Draf Lokalisasi — Adapter Sementara AI Engineering</AlertTitle>
                <SyntheticBadge label="Menunggu app/api/agent/**" />
              </div>
              <AlertDescription>
                Draf di bawah dihasilkan oleh adapter frontend dari data produk &amp; kota
                backend agar alur peninjauan Gerbang 2 dapat diuji sebelum endpoint{' '}
                <code className="font-data">localize_offer</code> di{' '}
                <code className="font-data">app/api/agent/**</code> terhubung. Konten dengan
                klaim tanpa bukti ditahan dan tidak boleh diterbitkan.
              </AlertDescription>
            </div>
          </Alert>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={locCityFilter} onValueChange={setLocCityFilter}>
                <SelectTrigger aria-label="Filter draf lokalisasi berdasarkan kota" className="w-48">
                  <SelectValue placeholder="Semua Kota Tujuan" />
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
                variant={onlyFlaggedClaims ? 'destructive' : 'outline'}
                size="sm"
                onClick={() => setOnlyFlaggedClaims((prev) => !prev)}
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {onlyFlaggedClaims
                    ? 'Menampilkan Klaim Tanpa Bukti'
                    : `Filter Klaim Tanpa Bukti (${flaggedDraftCount})`}
                </span>
              </Button>
            </div>

            <span className="text-xs text-muted-foreground">
              Menampilkan {filteredDrafts.length} dari {localizationDrafts.length} draf
              penawaran lokal
            </span>
          </div>

          {filteredDrafts.length === 0 ? (
            <EmptyState
              title="Tidak ada draf lokalisasi"
              description="Ubah filter kota atau klaim untuk menampilkan draf penawaran."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredDrafts.map((draft) => {
                const hasUnverified = draft.penanda_klaim.some(
                  (c) => c.status === 'perlu_bukti',
                );
                return (
                  <Card
                    key={draft.id}
                    className={hasUnverified ? 'border-red-300 bg-red-50/20' : undefined}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline" className="font-data text-[11px]">
                              {draft.sku}
                            </Badge>
                            <Badge variant="secondary" className="text-[11px]">
                              {draft.nama_kota}
                            </Badge>
                            <SyntheticBadge label="Adapter AI" />
                          </div>
                          <CardTitle className="mt-2 text-sm">{draft.headline}</CardTitle>
                        </div>
                        <StatusBadge
                          status={draft.status_gerbang_2}
                          label={
                            draft.status_gerbang_2 === 'blocked'
                              ? 'Ditahan · Klaim Tanpa Bukti'
                              : draft.status_gerbang_2 === 'approved'
                                ? 'Lolos Gerbang 2'
                                : 'Draf Gerbang 2'
                          }
                        />
                      </div>
                      <CardDescription>
                        {draft.bahasa} · Kanal: {draft.kanal}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-3 text-xs">
                      <div className="rounded-md border border-border bg-card p-3">
                        <p className="font-semibold text-foreground">
                          Usulan Bundling: {draft.bundling_usulan}
                        </p>
                        <p className="mt-1 leading-relaxed text-muted-foreground">
                          {draft.konten_promosi}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <p className="font-semibold uppercase tracking-wide text-muted-foreground">
                          Pemeriksaan Klaim &amp; Bukti Dokumen
                        </p>
                        {draft.penanda_klaim.length === 0 ? (
                          <div className="flex items-center gap-1.5 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Tidak ada klaim khusus yang perlu verifikasi tambahan.</span>
                          </div>
                        ) : (
                          <ul className="space-y-2">
                            {draft.penanda_klaim.map((flag, idx) => (
                              <li
                                key={`${draft.id}-flag-${idx}`}
                                className="rounded-md border border-border bg-card p-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <StatusBadge status={flag.status} />
                                  <Badge variant="outline" className="font-data text-[11px]">
                                    Rujukan: {formatDocumentKind(flag.rujukan_dokumen)}
                                  </Badge>
                                </div>
                                <p className="mt-1.5 font-medium text-foreground">
                                  “{flag.frasa}”
                                </p>
                                <p className="mt-0.5 text-muted-foreground">
                                  {flag.catatan}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
