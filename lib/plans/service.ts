import type { ISql } from 'postgres';
import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import type { SessionUser } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/audit/log';
import { computeGateSnapshotHash } from '@/lib/approvals/snapshot';
import { allocateStock, type AllocationItem } from '@/lib/allocation/engine';
import { computePricing } from '@/lib/pricing/engine';
import { scoreCities } from '@/lib/market/scoring';
import { scoreResellers } from '@/lib/resellers/scoring';
import { auditReadiness } from '@/lib/readiness/rules';
import { SEED_PRICING_DEFAULTS } from '@/db/seed/data';

type PlanStatus = 'draft' | 'awaiting_approval' | 'locked' | 'superseded' | 'rejected';

export interface PlanRow {
  id: string;
  brand_id: string;
  created_by: string;
  versi: number;
  supersedes_plan_id: string | null;
  status: PlanStatus;
  urutan_kota: unknown;
  strategi_rekomendasi: unknown;
  alasan_rekomendasi: string | null;
  dibuat_pada: string;
  dikunci_pada: string | null;
  digantikan_pada: string | null;
  alasan_penggantian: string | null;
}

export interface PreparePlanInput {
  brandId: string;
  createdBy: string;
  goal?: string;
}

export interface PreparePlanResult {
  planId: string;
  version: number;
  status: 'awaiting_approval';
  gate1Id: string;
}

export interface ResellerTermDto {
  id: string;
  plan_id: string;
  reseller_id: string;
  skema: 'komisi' | 'konsinyasi';
  komisi_bps: number | null;
  catatan: string | null;
  status: 'draft' | 'approved' | 'superseded';
}

export interface PrepareResellerAllocationResult {
  planId: string;
  scores: Array<{
    reseller_id: string;
    city_id: string;
    skor_total: number;
    peringkat: number;
    direkomendasikan: boolean;
    alasan: string;
  }>;
  terms: ResellerTermDto[];
  allocations: AllocationItem[];
  cashNeededTotal: number;
}

export interface PlanDetailDto {
  plan: PlanRow;
  artifacts: {
    readiness_audits: Array<Record<string, unknown>>;
    pricing_scenarios: Array<Record<string, unknown>>;
    city_scores: Array<Record<string, unknown>>;
    reseller_scores: Array<Record<string, unknown>>;
    reseller_terms: ResellerTermDto[];
    stock_allocations: Array<Record<string, unknown>>;
    launch_kits: Array<Record<string, unknown>>;
    sell_through: Array<Record<string, unknown>>;
  };
  approvals: Array<Record<string, unknown>>;
}

interface BrandRow {
  id: string;
  kota_asal_id: string;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
}

interface CityRow {
  id: string;
  nama_kota: string;
  provinsi: string;
  pulau: string;
  is_origin: boolean;
  skor_permintaan: number;
  skor_kompetisi: number;
  skor_kekuatan_kanal: number;
  skor_kepadatan_mitra: number;
  skor_keterjangkauan_logistik: number;
  catatan: string | null;
}

interface ProductRow {
  id: string;
  brand_id: string;
  sku: string;
  nama_produk: string;
  hpp: number;
  packaging_cost: number;
  berat_gram: number;
  masa_simpan_hari: number;
  stok: number;
}

interface DocumentRow {
  product_id: string;
  jenis_dokumen: 'bpom' | 'halal' | 'label' | 'uji_kedaluwarsa' | 'bukti_klaim';
  status: 'valid' | 'expired' | 'missing' | 'pending';
  berlaku_sampai: string | null;
}

interface RequirementRow {
  city_id: string;
  jenis_aturan: string;
  wajib: boolean;
}

interface RateRow {
  destination_city_id: string;
  tarif_per_kg: number;
  minimum_charge: number;
  asuransi_bps: number;
  handling_fee: number;
}

interface ResellerRow {
  id: string;
  city_id: string;
  tipe: string;
  kapasitas_unit_per_bulan: number;
  rekam_jejak: number;
  ketersediaan_gudang: number;
  termin_pembayaran_hari: number;
  responsivitas: number;
}

async function assertUser(sql: ISql, userId: string) {
  const rows = await sql<{ id: string; peran: string }[]>`
    SELECT id, peran FROM users WHERE id = ${userId} LIMIT 1
  `;
  const user = rows[0];
  if (!user) throw new AppError('NOT_FOUND', 'Pengguna pembuat rencana tidak ditemukan.');
  if (user.peran !== 'owner' && user.peran !== 'admin') {
    throw new AppError('FORBIDDEN', 'Hanya owner/admin yang dapat menyiapkan rencana.');
  }
  return user;
}

export async function preparePlan(input: PreparePlanInput): Promise<PreparePlanResult> {
  const sql = getSql();
  return sql.begin(async (tx) => {
    await assertUser(tx, input.createdBy);

    const brandRows = await tx<BrandRow[]>`
      SELECT id, kota_asal_id, target_margin_brand_bps,
             margin_reseller_min_bps, margin_reseller_max_bps
      FROM brands WHERE id = ${input.brandId} LIMIT 1
    `;
    const brand = brandRows[0];
    if (!brand) throw new AppError('NOT_FOUND', 'Brand tidak ditemukan.');

    const cities = await tx<CityRow[]>`
      SELECT id, nama_kota, provinsi, pulau, is_origin,
             skor_permintaan, skor_kompetisi, skor_kekuatan_kanal,
             skor_kepadatan_mitra, skor_keterjangkauan_logistik, catatan
      FROM cities
      WHERE is_origin = false
      ORDER BY nama_kota ASC
    `;
    if (cities.length === 0) {
      throw new AppError('NOT_FOUND', 'Kota tujuan belum tersedia.');
    }

    const products = await tx<ProductRow[]>`
      SELECT id, brand_id, sku, nama_produk, hpp, packaging_cost, berat_gram, masa_simpan_hari, stok
      FROM products WHERE brand_id = ${brand.id} ORDER BY sku ASC
    `;
    const documents = await tx<DocumentRow[]>`
      SELECT product_id, jenis_dokumen, status, berlaku_sampai::text AS berlaku_sampai
      FROM product_documents
    `;
    const requirements = await tx<RequirementRow[]>`
      SELECT city_id, jenis_aturan, wajib FROM city_requirements
    `;
    const rates = await tx<RateRow[]>`
      SELECT destination_city_id, tarif_per_kg, minimum_charge, asuransi_bps, handling_fee
      FROM logistics_rates
      WHERE origin_city_id = ${brand.kota_asal_id} AND aktif = true
      ORDER BY destination_city_id, versi_tarif DESC
    `;
    const rateByCity = new Map<string, RateRow>();
    for (const rate of rates) {
      if (!rateByCity.has(rate.destination_city_id)) rateByCity.set(rate.destination_city_id, rate);
    }

    const cityScores = scoreCities(
      cities.map((city) => ({
        id: city.id,
        nama_kota: city.nama_kota,
        skor_permintaan: city.skor_permintaan,
        skor_kompetisi: city.skor_kompetisi,
        skor_kekuatan_kanal: city.skor_kekuatan_kanal,
        skor_kepadatan_mitra: city.skor_kepadatan_mitra,
        skor_keterjangkauan_logistik: city.skor_keterjangkauan_logistik,
      })),
    );
    const urutanKota = cityScores
      .map((score) => score.city_id)
      .filter((id): id is string => Boolean(id));

    const versionRows = await tx<{ max_versi: number | null }[]>`
      SELECT MAX(versi)::int AS max_versi FROM launch_plans WHERE brand_id = ${brand.id}
    `;
    const previousPlanRows = await tx<{ id: string }[]>`
      SELECT id FROM launch_plans WHERE brand_id = ${brand.id} ORDER BY versi DESC LIMIT 1
    `;
    const version = (versionRows[0]?.max_versi ?? 0) + 1;
    const supersedesPlanId = previousPlanRows[0]?.id ?? null;

    const planRows = await tx<{ id: string }[]>`
      INSERT INTO launch_plans (
        brand_id, created_by, versi, supersedes_plan_id, status, urutan_kota
      ) VALUES (
        ${brand.id}, ${input.createdBy}, ${version}, ${supersedesPlanId},
        'awaiting_approval', ${JSON.stringify(urutanKota)}::jsonb
      )
      RETURNING id
    `;
    const planId = planRows[0].id;

    const docsByProduct = new Map<string, DocumentRow[]>();
    for (const doc of documents) {
      const list = docsByProduct.get(doc.product_id) ?? [];
      list.push(doc);
      docsByProduct.set(doc.product_id, list);
    }
    const reqsByCity = new Map<string, RequirementRow[]>();
    for (const req of requirements) {
      const list = reqsByCity.get(req.city_id) ?? [];
      list.push(req);
      reqsByCity.set(req.city_id, list);
    }

    const cityScorePayload: Array<Record<string, unknown>> = [];
    for (const score of cityScores) {
      await tx`
        INSERT INTO city_scores (plan_id, city_id, skor_total, rincian_faktor, alasan)
        VALUES (
          ${planId}, ${score.city_id!}, ${score.skor_total},
          ${JSON.stringify(score.rincian_faktor)}::jsonb, ${score.alasan}
        )
      `;
      cityScorePayload.push({
        city_id: score.city_id,
        nama_kota: score.nama_kota,
        skor_total: score.skor_total,
        rincian_faktor: score.rincian_faktor,
        alasan: score.alasan,
      });
    }

    const readinessPayload: Array<Record<string, unknown>> = [];
    const pricingPayload: Array<Record<string, unknown>> = [];

    for (const product of products) {
      const productDocs = (docsByProduct.get(product.id) ?? []).map((doc) => ({
        jenis_dokumen: doc.jenis_dokumen,
        status: doc.status,
        berlaku_sampai: doc.berlaku_sampai,
      }));
      for (const city of cities) {
        const reqs = (reqsByCity.get(city.id) ?? []).map((req) => ({
          jenis_aturan: req.jenis_aturan,
          wajib: req.wajib,
        }));
        const audit = auditReadiness({
          product: {
            id: product.id,
            nama_produk: product.nama_produk,
            masa_simpan_hari: product.masa_simpan_hari,
          },
          documents: productDocs,
          requirements: reqs,
        });
        await tx`
          INSERT INTO readiness_audits (plan_id, product_id, city_id, lolos, temuan, ringkasan)
          VALUES (
            ${planId}, ${product.id}, ${city.id}, ${audit.lolos},
            ${JSON.stringify(audit.temuan)}::jsonb, ${audit.ringkasan}
          )
        `;
        readinessPayload.push({
          product_id: product.id,
          city_id: city.id,
          lolos: audit.lolos,
          temuan: audit.temuan,
          ringkasan: audit.ringkasan,
        });

        if (!audit.lolos) continue;
        const rate = rateByCity.get(city.id);
        if (!rate) continue;
        const pricing = computePricing({
          hpp: product.hpp,
          packaging_cost: product.packaging_cost,
          berat_gram: product.berat_gram,
          fulfillment: SEED_PRICING_DEFAULTS.fulfillmentFeePerUnit,
          target_margin_brand_bps: brand.target_margin_brand_bps,
          margin_reseller_min_bps: brand.margin_reseller_min_bps,
          margin_reseller_max_bps: brand.margin_reseller_max_bps,
          target_reseller_bps: SEED_PRICING_DEFAULTS.targetResellerBps,
          tarif_per_kg: rate.tarif_per_kg,
          minimum_charge: rate.minimum_charge,
          asuransi_bps: rate.asuransi_bps,
          handling_fee: rate.handling_fee,
        });
        await tx`
          INSERT INTO pricing_scenarios (
            plan_id, product_id, city_id, hpp, biaya_kemasan, ongkir_unit, asuransi,
            handling, fulfillment, landed_cost, reseller_price, srp,
            margin_brand_bps, margin_reseller_bps, meets_target, asumsi_tarif
          ) VALUES (
            ${planId}, ${product.id}, ${city.id}, ${pricing.hpp}, ${pricing.biaya_kemasan},
            ${pricing.ongkir_unit}, ${pricing.asuransi}, ${pricing.handling},
            ${pricing.fulfillment}, ${pricing.landed_cost}, ${pricing.reseller_price},
            ${pricing.srp}, ${pricing.margin_brand_bps}, ${pricing.margin_reseller_bps},
            ${pricing.meets_target}, ${JSON.stringify(pricing.asumsi_tarif)}::jsonb
          )
        `;
        pricingPayload.push({
          product_id: product.id,
          city_id: city.id,
          ...pricing,
        });
      }
    }

    const gatePayload = {
      gate: 1,
      plan: {
        plan_id: planId,
        brand_id: brand.id,
        versi: version,
        supersedes_plan_id: supersedesPlanId,
      },
      urutan_kota: urutanKota,
      city_scores: cityScorePayload,
      readiness_audits: readinessPayload,
      pricing_scenarios: pricingPayload,
    };
    const snapshotHash = computeGateSnapshotHash({ gate: 1, payload: gatePayload });
    const approvalRows = await tx<{ id: string }[]>`
      INSERT INTO approvals (
        plan_id, gerbang, versi_kejadian, status, snapshot_hash, isi_persetujuan
      ) VALUES (
        ${planId}, 1, 1, 'pending', ${snapshotHash},
        ${JSON.stringify(gatePayload)}::jsonb
      )
      RETURNING id
    `;
    const gate1Id = approvalRows[0].id;

    await writeAuditLog(tx, {
      aktorId: input.createdBy,
      planId,
      entity: 'launch_plans',
      entityId: planId,
      aksi: 'prepare_plan',
      after: { versi: version, status: 'awaiting_approval' },
    });
    await writeAuditLog(tx, {
      aktorId: input.createdBy,
      planId,
      entity: 'approvals',
      entityId: gate1Id,
      aksi: 'create_gate',
      after: { gerbang: 1, status: 'pending', snapshot_hash: snapshotHash },
    });

    return { planId, version, status: 'awaiting_approval' as const, gate1Id };
  }) as Promise<PreparePlanResult>;
}

export async function prepareResellerAllocation(input: {
  planId: string;
  actor: SessionUser;
}): Promise<PrepareResellerAllocationResult> {
  const sql = getSql();
  return sql.begin(async (tx) => {
    await assertUser(tx, input.actor.id);

    const plans = await tx<PlanRow[]>`SELECT * FROM launch_plans WHERE id = ${input.planId} FOR UPDATE`;
    const plan = plans[0];
    if (!plan) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');
    if (plan.status === 'superseded') {
      throw new AppError('PLAN_NOT_EXECUTABLE', 'Rencana sudah digantikan versi lain.');
    }

    const gate2Rows = await tx<{ status: string }[]>`
      SELECT status FROM approvals
      WHERE plan_id = ${input.planId} AND gerbang = 2
      ORDER BY versi_kejadian DESC LIMIT 1
    `;
    if (!gate2Rows[0] || gate2Rows[0].status !== 'approved') {
      throw new AppError('GATE_NOT_APPROVED', 'Gerbang 2 harus disetujui sebelum alokasi reseller.');
    }

    const resellerRows = await tx<ResellerRow[]>`
      SELECT id, city_id, tipe, kapasitas_unit_per_bulan, rekam_jejak,
             ketersediaan_gudang, termin_pembayaran_hari, responsivitas
      FROM resellers ORDER BY id
    `;
    const scores = scoreResellers(
      resellerRows.map((row) => ({ ...row, id: row.id })),
      {
        threshold: SEED_PRICING_DEFAULTS.recommendedResellerThreshold,
        maxPerCity: SEED_PRICING_DEFAULTS.maxRecommendedResellersPerCity,
      },
    );

    for (const score of scores) {
      await tx`
        INSERT INTO reseller_scores (
          plan_id, reseller_id, skor_total, rincian_faktor, peringkat,
          direkomendasikan, alasan
        ) VALUES (
          ${input.planId}, ${score.reseller_id}, ${score.skor_total},
          ${JSON.stringify(score.rincian_faktor)}::jsonb, ${score.peringkat},
          ${score.direkomendasikan}, ${score.alasan}
        )
        ON CONFLICT (plan_id, reseller_id) DO UPDATE SET
          skor_total = EXCLUDED.skor_total,
          rincian_faktor = EXCLUDED.rincian_faktor,
          peringkat = EXCLUDED.peringkat,
          direkomendasikan = EXCLUDED.direkomendasikan,
          alasan = EXCLUDED.alasan
      `;
    }

    const recommendedIds = scores.filter((s) => s.direkomendasikan).map((s) => s.reseller_id);
    const terms: ResellerTermDto[] = [];
    for (const resellerId of recommendedIds) {
      const rows = await tx<ResellerTermDto[]>`
        INSERT INTO reseller_terms (plan_id, reseller_id, skema, komisi_bps, catatan, status)
        VALUES (${input.planId}, ${resellerId}, 'komisi', 1250, 'Sintetis default', 'draft')
        ON CONFLICT (plan_id, reseller_id) DO UPDATE SET
          skema = EXCLUDED.skema,
          komisi_bps = EXCLUDED.komisi_bps,
          catatan = EXCLUDED.catatan,
          status = CASE WHEN reseller_terms.status = 'approved' THEN 'approved' ELSE 'draft' END
        RETURNING id, plan_id, reseller_id, skema, komisi_bps, catatan, status
      `;
      terms.push(rows[0]);
    }

    const cityScoreRows = await tx<{ city_id: string; skor_total: string | number }[]>`
      SELECT city_id, skor_total::float8 AS skor_total FROM city_scores WHERE plan_id = ${input.planId}
    `;
    const pricingRows = await tx<{ product_id: string; city_id: string; landed_cost: number }[]>`
      SELECT product_id, city_id, landed_cost FROM pricing_scenarios WHERE plan_id = ${input.planId}
    `;
    const productRows = await tx<{ id: string; stok: number }[]>`
      SELECT id, stok FROM products ORDER BY id
    `;
    const landedByProduct = new Map<string, Record<string, number>>();
    for (const row of pricingRows) {
      const map = landedByProduct.get(row.product_id) ?? {};
      map[row.city_id] = row.landed_cost;
      landedByProduct.set(row.product_id, map);
    }
    const recommendedSet = new Set(recommendedIds);
    const recommendationByReseller = new Map(scores.map((s) => [s.reseller_id, s.direkomendasikan]));

    const allocationResult = allocateStock({
      products: productRows
        .filter((product) => landedByProduct.has(product.id))
        .map((product) => ({
          product_id: product.id,
          stok: product.stok,
          landed_cost_by_city: landedByProduct.get(product.id)!,
        })),
      cities: cityScoreRows.map((row) => ({
        city_id: row.city_id,
        skor_kota: Number(row.skor_total),
      })),
      resellers: resellerRows.map((row) => ({
        reseller_id: row.id,
        city_id: row.city_id,
        kapasitas_unit_per_bulan: row.kapasitas_unit_per_bulan,
        selected: recommendationByReseller.get(row.id) ?? false,
      })),
      safetyStockPct: SEED_PRICING_DEFAULTS.safetyStockPct,
      safetyStockMinUnit: SEED_PRICING_DEFAULTS.safetyStockMinUnit,
      minAllocationPerPair: SEED_PRICING_DEFAULTS.minAllocationPerResellerSku,
    });

    for (const item of allocationResult.items) {
      await tx`
        INSERT INTO stock_allocations (
          plan_id, reseller_id, city_id, product_id, qty, status, landed_cost
        ) VALUES (
          ${input.planId}, ${item.reseller_id}, ${item.city_id}, ${item.product_id},
          ${item.qty}, 'preview', ${item.landed_cost}
        )
        ON CONFLICT (plan_id, reseller_id, city_id, product_id) DO UPDATE SET
          qty = EXCLUDED.qty,
          status = CASE WHEN stock_allocations.status = 'reserved' THEN 'reserved' ELSE 'preview' END,
          landed_cost = EXCLUDED.landed_cost
      `;
    }

    await writeAuditLog(tx, {
      aktorId: input.actor.id,
      planId: input.planId,
      entity: 'launch_plans',
      entityId: input.planId,
      aksi: 'prepare_reseller_allocation',
      after: {
        recommended_resellers: [...recommendedSet],
        allocations: allocationResult.items.length,
        cash_needed_total: allocationResult.cash_needed_total,
      },
    });

    return {
      planId: input.planId,
      scores: scores.map((score) => ({
        reseller_id: score.reseller_id,
        city_id: score.city_id,
        skor_total: score.skor_total,
        peringkat: score.peringkat,
        direkomendasikan: score.direkomendasikan,
        alasan: score.alasan,
      })),
      terms,
      allocations: allocationResult.items,
      cashNeededTotal: allocationResult.cash_needed_total,
    };
  }) as Promise<PrepareResellerAllocationResult>;
}

export async function getPlanDetail(
  planId: string,
  actor: SessionUser,
): Promise<PlanDetailDto> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const sql = getSql();
  const plans = await sql<PlanRow[]>`SELECT * FROM launch_plans WHERE id = ${planId} LIMIT 1`;
  const plan = plans[0];
  if (!plan) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');

  const [
    readiness,
    pricing,
    cityScores,
    resellerScores,
    terms,
    allocations,
    kits,
    sellThrough,
    approvals,
  ] = await Promise.all([
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, product_id, city_id, lolos, temuan, ringkasan
      FROM readiness_audits WHERE plan_id = ${planId} ORDER BY product_id, city_id
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, product_id, city_id, hpp, biaya_kemasan, ongkir_unit, asuransi,
             handling, fulfillment, landed_cost, reseller_price, srp, margin_brand_bps,
             margin_reseller_bps, meets_target, asumsi_tarif
      FROM pricing_scenarios WHERE plan_id = ${planId} ORDER BY product_id, city_id
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, city_id, skor_total::float8 AS skor_total, rincian_faktor, alasan
      FROM city_scores WHERE plan_id = ${planId} ORDER BY skor_total DESC
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, reseller_id, skor_total::float8 AS skor_total,
             rincian_faktor, peringkat, direkomendasikan, alasan
      FROM reseller_scores WHERE plan_id = ${planId} ORDER BY reseller_id, peringkat
    `,
    sql<ResellerTermDto[]>`
      SELECT id, plan_id, reseller_id, skema, komisi_bps, catatan, status
      FROM reseller_terms WHERE plan_id = ${planId} ORDER BY reseller_id
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, reseller_id, city_id, product_id, qty, status, landed_cost, dibuat_pada
      FROM stock_allocations WHERE plan_id = ${planId} ORDER BY reseller_id, product_id
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, city_id, versi, lokasi_berkas, checksum, status, dibuat_pada
      FROM launch_kits WHERE plan_id = ${planId} ORDER BY city_id, versi DESC
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, reseller_id, city_id, product_id, periode, unit_teralokasi, unit_terjual
      FROM sell_through WHERE plan_id = ${planId} ORDER BY reseller_id, product_id, periode
    `,
    sql<Array<Record<string, unknown>>>`
      SELECT id, plan_id, gerbang, versi_kejadian, status, snapshot_hash, isi_persetujuan,
             dibuat_pada, diputuskan_pada, diputuskan_oleh, komentar_keputusan, alasan_pencabutan
      FROM approvals WHERE plan_id = ${planId} ORDER BY gerbang ASC, versi_kejadian DESC
    `,
  ]);

  return {
    plan,
    artifacts: {
      readiness_audits: [...readiness],
      pricing_scenarios: [...pricing],
      city_scores: [...cityScores],
      reseller_scores: [...resellerScores],
      reseller_terms: [...terms],
      stock_allocations: [...allocations],
      launch_kits: [...kits],
      sell_through: [...sellThrough],
    },
    approvals: [...approvals],
  };
}

export async function listPlans(actor: SessionUser): Promise<PlanRow[]> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const sql = getSql();
  const rows = await sql<PlanRow[]>`
    SELECT id, brand_id, created_by, versi, supersedes_plan_id, status,
           urutan_kota, strategi_rekomendasi, alasan_rekomendasi,
           dibuat_pada, dikunci_pada, digantikan_pada, alasan_penggantian
    FROM launch_plans
    ORDER BY dibuat_pada DESC, versi DESC
  `;
  return [...rows];
}
