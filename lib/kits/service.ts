import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import { sha256Hex } from '@/lib/approvals/snapshot';
import { uploadPdfToStorage } from '@/lib/adapters/storage';
import { renderKitPdf, type KitPricingRow, type KitResellerRow } from './render';

export interface KitResult {
  city_id: string;
  status: 'generated' | 'failed';
  path?: string;
  checksum?: string;
}

interface PlanRow {
  id: string;
  brand_id: string;
  versi: number;
  urutan_kota: unknown;
}

interface CityRow {
  id: string;
  nama_kota: string;
}

interface BrandRow {
  nama_brand: string;
}

interface PricingRow {
  product_id: string;
  sku: string;
  nama_produk: string;
  landed_cost: number;
  reseller_price: number;
  srp: number;
  margin_brand_bps: number;
  margin_reseller_bps: number;
}

interface TermRow {
  reseller_id: string;
  nama_reseller: string;
  tipe: string;
  skema: string;
  komisi_bps: number | null;
}

interface AllocationRow {
  reseller_id: string;
  product_id: string;
  sku: string;
  qty: number;
}

function cityIdsFromPlan(plan: PlanRow, fallbackCities: CityRow[]): string[] {
  if (Array.isArray(plan.urutan_kota)) {
    const ids = plan.urutan_kota.filter((id): id is string => typeof id === 'string');
    if (ids.length > 0) return ids;
  }
  return fallbackCities.map((city) => city.id);
}

export async function generateKitsForPlan(planId: string): Promise<KitResult[]> {
  const sql = getSql();
  const planRows = await sql<PlanRow[]>`
    SELECT id, brand_id, versi, urutan_kota FROM launch_plans WHERE id = ${planId} LIMIT 1
  `;
  const plan = planRows[0];
  if (!plan) return [];

  const brandRows = await sql<BrandRow[]>`
    SELECT nama_brand FROM brands WHERE id = ${plan.brand_id} LIMIT 1
  `;
  const fallbackCities = await sql<CityRow[]>`
    SELECT id, nama_kota FROM cities WHERE is_origin = false ORDER BY nama_kota
  `;
  const cityMap = new Map(fallbackCities.map((city) => [city.id, city]));
  const cityIds = cityIdsFromPlan(plan, fallbackCities);
  const version = 1;

  for (const cityId of cityIds) {
    const city = cityMap.get(cityId);
    if (!city) continue;
    const existingRows = await sql<
      Array<{ status: string; lokasi_berkas: string | null; checksum: string | null }>
    >`
      SELECT status, lokasi_berkas, checksum FROM launch_kits
      WHERE plan_id = ${planId} AND city_id = ${cityId} AND versi = ${version}
      LIMIT 1
    `;
    const existing = existingRows[0];
    if (existing && existing.status === 'generated' && existing.lokasi_berkas) continue;

    try {
      const pricingRows = await sql<PricingRow[]>`
        SELECT ps.product_id, p.sku, p.nama_produk, ps.landed_cost, ps.reseller_price,
               ps.srp, ps.margin_brand_bps, ps.margin_reseller_bps
        FROM pricing_scenarios ps
        JOIN products p ON p.id = ps.product_id
        WHERE ps.plan_id = ${planId} AND ps.city_id = ${cityId}
        ORDER BY p.sku
      `;
      const termRows = await sql<TermRow[]>`
        SELECT rt.reseller_id, r.nama_reseller, r.tipe, rt.skema, rt.komisi_bps
        FROM reseller_terms rt
        JOIN resellers r ON r.id = rt.reseller_id
        WHERE rt.plan_id = ${planId} AND r.city_id = ${cityId}
        ORDER BY r.nama_reseller
      `;
      const allocationRows = await sql<AllocationRow[]>`
        SELECT sa.reseller_id, sa.product_id, p.sku, sa.qty
        FROM stock_allocations sa
        JOIN products p ON p.id = sa.product_id
        WHERE sa.plan_id = ${planId} AND sa.city_id = ${cityId}
        ORDER BY sa.reseller_id, p.sku
      `;
      const allocationsByReseller = new Map<string, Array<{ sku: string; qty: number }>>();
      for (const alloc of allocationRows) {
        const list = allocationsByReseller.get(alloc.reseller_id) ?? [];
        list.push({ sku: alloc.sku, qty: alloc.qty });
        allocationsByReseller.set(alloc.reseller_id, list);
      }

      const kitResellers: KitResellerRow[] = termRows.map((term) => ({
        nama_reseller: term.nama_reseller,
        tipe: term.tipe,
        skema: term.skema,
        komisi_bps: term.komisi_bps,
        allocations: allocationsByReseller.get(term.reseller_id) ?? [],
      }));

      const pdf = await renderKitPdf({
        planId,
        version,
        brandName: brandRows[0]?.nama_brand ?? 'Brand',
        cityName: city.nama_kota,
        generatedAt: new Date().toISOString(),
        pricing: pricingRows as KitPricingRow[],
        resellers: kitResellers,
      });
      const checksum = sha256Hex(pdf.toString('base64'));
      const storagePath = `plans/${planId}/kit-${cityId}-v${version}.pdf`;
      await uploadPdfToStorage(storagePath, pdf);

      await sql`
        INSERT INTO launch_kits (
          plan_id, city_id, versi, lokasi_berkas, checksum, status
        ) VALUES (
          ${planId}, ${cityId}, ${version}, ${storagePath}, ${checksum}, 'generated'
        )
        ON CONFLICT (plan_id, city_id, versi) DO UPDATE SET
          lokasi_berkas = EXCLUDED.lokasi_berkas,
          checksum = EXCLUDED.checksum,
          status = 'generated'
      `;
    } catch (error) {
      console.error(`[kits] gagal generate kit ${planId}/${cityId}:`, error);
      await sql`
        INSERT INTO launch_kits (plan_id, city_id, versi, status)
        VALUES (${planId}, ${cityId}, ${version}, 'failed')
        ON CONFLICT (plan_id, city_id, versi) DO UPDATE SET
          status = 'failed',
          lokasi_berkas = NULL,
          checksum = NULL
      `;
    }
  }

  const rows = await sql<
    Array<{ city_id: string; status: string; lokasi_berkas: string | null; checksum: string | null }>
  >`
    SELECT city_id, status, lokasi_berkas, checksum
    FROM launch_kits
    WHERE plan_id = ${planId} AND versi = ${version}
    ORDER BY city_id
  `;
  return [...rows].map((row) => ({
    city_id: row.city_id,
    status: row.status === 'generated' ? 'generated' : 'failed',
    ...(row.status === 'generated' && row.lokasi_berkas
      ? { path: row.lokasi_berkas, checksum: row.checksum ?? undefined }
      : {}),
  }));
}

export async function getKitById(kitId: string): Promise<{
  id: string;
  plan_id: string;
  city_id: string;
  lokasi_berkas: string;
  checksum: string | null;
}> {
  const sql = getSql();
  const rows = await sql<
    Array<{
      id: string;
      plan_id: string;
      city_id: string;
      lokasi_berkas: string | null;
      checksum: string | null;
      status: string;
    }>
  >`
    SELECT id, plan_id, city_id, lokasi_berkas, checksum, status
    FROM launch_kits WHERE id = ${kitId} LIMIT 1
  `;
  const row = rows[0];
  if (!row || row.status !== 'generated' || !row.lokasi_berkas) {
    throw new AppError('NOT_FOUND', 'Kit peluncuran belum tersedia.');
  }
  return {
    id: row.id,
    plan_id: row.plan_id,
    city_id: row.city_id,
    lokasi_berkas: row.lokasi_berkas,
    checksum: row.checksum,
  };
}
