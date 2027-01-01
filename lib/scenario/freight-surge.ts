import type { ISql } from 'postgres';
import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import type { SessionUser, Peran } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/audit/log';
import { computeGateSnapshotHash } from '@/lib/approvals/snapshot';
import { roundHalfUp, computePricing, type PricingInput } from '@/lib/pricing/engine';
import { scoreCities } from '@/lib/market/scoring';
import { recommendFreightSurge } from './recommendation';
import { SEED_PRICING_DEFAULTS } from '@/db/seed/data';

export interface FreightSurgeResult {
  oldPlanId: string;
  newPlanId: string;
  newVersion: number;
  rateVersion: number;
  recommendation: 'price_adjust' | 'delay_city';
  alternatives: string[];
  gate1: { gateId: string; status: 'pending'; snapshotHash: string };
  revokedApprovalIds: string[];
  releasedAllocationIds: string[];
  supersededKitIds: string[];
  supersededOutboxIds: string[];
  affectedCityId: string;
  increasePct: number;
}

interface PlanRow {
  id: string;
  brand_id: string;
  created_by: string;
  versi: number;
  status: string;
  urutan_kota: unknown;
  dikunci_pada: string | null;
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
}

interface BrandRow {
  id: string;
  kota_asal_id: string;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
}

interface RateRow {
  id: string;
  origin_city_id: string;
  destination_city_id: string;
  versi_tarif: number;
  tarif_per_kg: number;
  minimum_charge: number;
  asuransi_bps: number;
  handling_fee: number;
  lead_time_hari: number;
  aktif: boolean;
  label_sumber: string;
}

interface ProductRow {
  id: string;
  sku: string;
  nama_produk: string;
  hpp: number;
  packaging_cost: number;
  berat_gram: number;
  masa_simpan_hari: number;
  stok: number;
}

interface OldPricingRow {
  product_id: string;
  city_id: string;
  sku: string;
  hpp: number;
  biaya_kemasan: number;
  ongkir_unit: number;
  asuransi: number;
  handling: number;
  fulfillment: number;
  landed_cost: number;
  reseller_price: number;
  srp: number;
  margin_brand_bps: number;
  margin_reseller_bps: number;
  meets_target: boolean;
  asumsi_tarif: unknown;
}

async function resolveActor(
  tx: ISql,
  actor: SessionUser,
): Promise<{ id: string; peran: Peran }> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const rows = await tx<{ id: string; peran: Peran }[]>`
    SELECT id, peran FROM users WHERE id = ${actor.id} LIMIT 1
  `;
  const user = rows[0];
  if (!user) throw new AppError('UNAUTHENTICATED', 'Aktor tidak terdaftar.');
  if (user.peran !== 'owner' && user.peran !== 'admin') {
    throw new AppError('FORBIDDEN', 'Hanya owner/admin yang dapat menerapkan skenario ongkir.');
  }
  return user;
}

function pricingInputFrom(
  product: ProductRow,
  brand: BrandRow,
  rate: Pick<RateRow, 'tarif_per_kg' | 'minimum_charge' | 'asuransi_bps' | 'handling_fee'>,
): PricingInput {
  return {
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
  };
}

export async function applyFreightSurge(input: {
  planId?: string;
  cityId?: string;
  increasePct?: number;
  actor: SessionUser;
}): Promise<FreightSurgeResult> {
  const increasePct = input.increasePct ?? 35;
  if (!Number.isInteger(increasePct) || increasePct < 1 || increasePct > 100) {
    throw new AppError('VALIDATION_ERROR', 'increasePct harus bilangan bulat 1–100.');
  }

  const sql = getSql();
  return sql.begin(async (tx) => {
    const dbActor = await resolveActor(tx, input.actor);

    const cityRows = input.cityId
      ? await tx<CityRow[]>`SELECT * FROM cities WHERE id = ${input.cityId} LIMIT 1`
      : await tx<CityRow[]>`SELECT * FROM cities WHERE nama_kota = 'Makassar' LIMIT 1`;
    const city = cityRows[0];
    if (!city) throw new AppError('NOT_FOUND', 'Kota tujuan skenario tidak ditemukan.');

    const planRows = input.planId
      ? await tx<PlanRow[]>`SELECT id, brand_id, created_by, versi, status, urutan_kota, dikunci_pada FROM launch_plans WHERE id = ${input.planId} FOR UPDATE`
      : await tx<PlanRow[]>`
          SELECT id, brand_id, created_by, versi, status, urutan_kota, dikunci_pada
          FROM launch_plans
          ORDER BY dibuat_pada DESC, versi DESC
          LIMIT 1
          FOR UPDATE
        `;
    const oldPlan = planRows[0];
    if (!oldPlan) throw new AppError('NOT_FOUND', 'Belum ada rencana untuk diterapkan skenario.');
    if (oldPlan.status === 'superseded') {
      throw new AppError('SCENARIO_NOT_APPLICABLE', 'Rencana sudah digantikan versi lain.');
    }

    const brandRows = await tx<BrandRow[]>`
      SELECT id, kota_asal_id, target_margin_brand_bps,
             margin_reseller_min_bps, margin_reseller_max_bps
      FROM brands WHERE id = ${oldPlan.brand_id} LIMIT 1
    `;
    const brand = brandRows[0];
    if (!brand) throw new AppError('NOT_FOUND', 'Brand tidak ditemukan.');

    const rateRows = await tx<RateRow[]>`
      SELECT * FROM logistics_rates
      WHERE origin_city_id = ${brand.kota_asal_id}
        AND destination_city_id = ${city.id}
        AND aktif = true
      ORDER BY versi_tarif DESC
      LIMIT 1
      FOR UPDATE
    `;
    const baseRate = rateRows[0];
    if (!baseRate) {
      throw new AppError('SCENARIO_NOT_APPLICABLE', 'Tarif aktif untuk kota tujuan tidak tersedia.');
    }

    const factor = 1 + increasePct / 100;
    const newRateRows = await tx<
      Array<{
        id: string;
        versi_tarif: number;
        tarif_per_kg: number;
        minimum_charge: number;
        asuransi_bps: number;
        handling_fee: number;
      }>
    >`
      UPDATE logistics_rates SET aktif = false WHERE id = ${baseRate.id} RETURNING id
    `;
    void newRateRows;
    const insertedRate = await tx<
      Array<{
        id: string;
        versi_tarif: number;
        tarif_per_kg: number;
        minimum_charge: number;
        asuransi_bps: number;
        handling_fee: number;
        lead_time_hari: number;
      }>
    >`
      INSERT INTO logistics_rates (
        origin_city_id, destination_city_id, versi_tarif, tarif_per_kg,
        minimum_charge, asuransi_bps, handling_fee, lead_time_hari, aktif, label_sumber
      ) VALUES (
        ${baseRate.origin_city_id}, ${baseRate.destination_city_id}, ${baseRate.versi_tarif + 1},
        ${roundHalfUp(baseRate.tarif_per_kg * factor)},
        ${roundHalfUp(baseRate.minimum_charge * factor)},
        ${baseRate.asuransi_bps}, ${baseRate.handling_fee}, ${baseRate.lead_time_hari},
        true, 'synthetic'
      )
      RETURNING id, versi_tarif, tarif_per_kg, minimum_charge, asuransi_bps, handling_fee, lead_time_hari
    `;
    const newRate = insertedRate[0];

    const wasLocked = oldPlan.status === 'locked';
    await tx`
      UPDATE launch_plans
      SET status = 'superseded',
          digantikan_pada = now(),
          alasan_penggantian = ${`freight_surge +${increasePct}% ${city.nama_kota}`}
      WHERE id = ${oldPlan.id}
    `;

    const revokedRows = await tx<{ id: string; gerbang: number }[]>`
      UPDATE approvals
      SET status = 'revoked', alasan_pencabutan = 'freight_surge'
      WHERE plan_id = ${oldPlan.id} AND status IN ('pending', 'approved')
      RETURNING id, gerbang
    `;
    for (const row of revokedRows) {
      await writeAuditLog(tx, {
        aktorId: dbActor.id,
        planId: oldPlan.id,
        entity: 'approvals',
        entityId: row.id,
        aksi: 'revoke_gate',
        after: { status: 'revoked', gerbang: row.gerbang, alasan: 'freight_surge' },
      });
    }

    const releasedAllocationIds: string[] = [];
    const supersededKitIds: string[] = [];
    const supersededOutboxIds: string[] = [];
    if (wasLocked) {
      const released = await tx<{ id: string }[]>`
        UPDATE stock_allocations
        SET status = 'released'
        WHERE plan_id = ${oldPlan.id}
          AND city_id = ${city.id}
          AND status IN ('reserved', 'preview')
        RETURNING id
      `;
      releasedAllocationIds.push(...released.map((row) => row.id));

      const kits = await tx<{ id: string }[]>`
        UPDATE launch_kits
        SET status = 'superseded'
        WHERE plan_id = ${oldPlan.id} AND city_id = ${city.id} AND status <> 'superseded'
        RETURNING id
      `;
      supersededKitIds.push(...kits.map((row) => row.id));

      const outbox = await tx<{ id: string }[]>`
        UPDATE outbox_messages
        SET status = 'superseded'
        WHERE plan_id = ${oldPlan.id}
          AND status IN ('queued', 'sent_mock')
          AND reseller_id IN (SELECT id FROM resellers WHERE city_id = ${city.id})
        RETURNING id
      `;
      supersededOutboxIds.push(...outbox.map((row) => row.id));
    }

    const versionRows = await tx<{ max_versi: number | null }[]>`
      SELECT MAX(versi)::int AS max_versi FROM launch_plans WHERE brand_id = ${oldPlan.brand_id}
    `;
    const newVersion = (versionRows[0]?.max_versi ?? oldPlan.versi) + 1;
    const insertedPlan = await tx<{ id: string }[]>`
      INSERT INTO launch_plans (
        brand_id, created_by, versi, supersedes_plan_id, status, urutan_kota
      ) VALUES (
        ${oldPlan.brand_id}, ${dbActor.id}, ${newVersion}, ${oldPlan.id},
        'awaiting_approval', ${JSON.stringify(oldPlan.urutan_kota ?? [])}::jsonb
      )
      RETURNING id
    `;
    const newPlanId = insertedPlan[0].id;

    const readinessRows = await tx<
      Array<{ product_id: string; city_id: string; lolos: boolean; temuan: unknown; ringkasan: string | null }>
    >`
      SELECT product_id, city_id, lolos, temuan, ringkasan
      FROM readiness_audits WHERE plan_id = ${oldPlan.id}
      ORDER BY product_id, city_id
    `;
    const readinessPayload: Array<Record<string, unknown>> = [];
    for (const row of readinessRows) {
      await tx`
        INSERT INTO readiness_audits (plan_id, product_id, city_id, lolos, temuan, ringkasan)
        VALUES (
          ${newPlanId}, ${row.product_id}, ${row.city_id}, ${row.lolos},
          ${JSON.stringify(row.temuan)}::jsonb, ${row.ringkasan}
        )
      `;
      readinessPayload.push({
        product_id: row.product_id,
        city_id: row.city_id,
        lolos: row.lolos,
        temuan: row.temuan,
        ringkasan: row.ringkasan,
      });
    }

    const destinationCities = await tx<CityRow[]>`
      SELECT id, nama_kota, provinsi, pulau, is_origin,
             skor_permintaan, skor_kompetisi, skor_kekuatan_kanal,
             skor_kepadatan_mitra, skor_keterjangkauan_logistik
      FROM cities WHERE is_origin = false ORDER BY nama_kota ASC
    `;
    const cityScores = scoreCities(
      destinationCities.map((row) => ({
        id: row.id,
        nama_kota: row.nama_kota,
        skor_permintaan: row.skor_permintaan,
        skor_kompetisi: row.skor_kompetisi,
        skor_kekuatan_kanal: row.skor_kekuatan_kanal,
        skor_kepadatan_mitra: row.skor_kepadatan_mitra,
        skor_keterjangkauan_logistik: row.skor_keterjangkauan_logistik,
      })),
    );
    const cityScorePayload: Array<Record<string, unknown>> = [];
    for (const score of cityScores) {
      await tx`
        INSERT INTO city_scores (plan_id, city_id, skor_total, rincian_faktor, alasan)
        VALUES (
          ${newPlanId}, ${score.city_id!}, ${score.skor_total},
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

    const products = await tx<ProductRow[]>`
      SELECT id, sku, nama_produk, hpp, packaging_cost, berat_gram, masa_simpan_hari, stok
      FROM products WHERE brand_id = ${oldPlan.brand_id} ORDER BY sku
    `;
    const productById = new Map(products.map((product) => [product.id, product]));
    const oldPricingRows = await tx<OldPricingRow[]>`
      SELECT ps.product_id, ps.city_id, p.sku, ps.hpp, ps.biaya_kemasan,
             ps.ongkir_unit, ps.asuransi, ps.handling, ps.fulfillment,
             ps.landed_cost, ps.reseller_price, ps.srp, ps.margin_brand_bps,
             ps.margin_reseller_bps, ps.meets_target, ps.asumsi_tarif
      FROM pricing_scenarios ps
      JOIN products p ON p.id = ps.product_id
      WHERE ps.plan_id = ${oldPlan.id}
      ORDER BY ps.city_id, p.sku
    `;

    const pricingPayload: Array<Record<string, unknown>> = [];
    const surgeItems: Array<{
      sku: string;
      old_reseller_price: number;
      old_srp: number;
      adjusted: ReturnType<typeof computePricing>;
    }> = [];

    for (const row of oldPricingRows) {
      if (row.city_id !== city.id) {
        await tx`
          INSERT INTO pricing_scenarios (
            plan_id, product_id, city_id, hpp, biaya_kemasan, ongkir_unit, asuransi,
            handling, fulfillment, landed_cost, reseller_price, srp,
            margin_brand_bps, margin_reseller_bps, meets_target, asumsi_tarif
          ) VALUES (
            ${newPlanId}, ${row.product_id}, ${row.city_id}, ${row.hpp}, ${row.biaya_kemasan},
            ${row.ongkir_unit}, ${row.asuransi}, ${row.handling}, ${row.fulfillment},
            ${row.landed_cost}, ${row.reseller_price}, ${row.srp},
            ${row.margin_brand_bps}, ${row.margin_reseller_bps},
            ${row.meets_target}, ${JSON.stringify(row.asumsi_tarif)}::jsonb
          )
        `;
        pricingPayload.push({
          product_id: row.product_id,
          city_id: row.city_id,
          hpp: row.hpp,
          biaya_kemasan: row.biaya_kemasan,
          ongkir_unit: row.ongkir_unit,
          asuransi: row.asuransi,
          handling: row.handling,
          fulfillment: row.fulfillment,
          landed_cost: row.landed_cost,
          reseller_price: row.reseller_price,
          srp: row.srp,
          margin_brand_bps: row.margin_brand_bps,
          margin_reseller_bps: row.margin_reseller_bps,
          meets_target: row.meets_target,
          asumsi_tarif: row.asumsi_tarif,
        });
      } else {
        const product = productById.get(row.product_id);
        if (!product) continue;
        const newPricing = computePricing(pricingInputFrom(product, brand, newRate));
        await tx`
          INSERT INTO pricing_scenarios (
            plan_id, product_id, city_id, hpp, biaya_kemasan, ongkir_unit, asuransi,
            handling, fulfillment, landed_cost, reseller_price, srp,
            margin_brand_bps, margin_reseller_bps, meets_target, asumsi_tarif
          ) VALUES (
            ${newPlanId}, ${row.product_id}, ${row.city_id}, ${newPricing.hpp},
            ${newPricing.biaya_kemasan}, ${newPricing.ongkir_unit}, ${newPricing.asuransi},
            ${newPricing.handling}, ${newPricing.fulfillment}, ${newPricing.landed_cost},
            ${newPricing.reseller_price}, ${newPricing.srp}, ${newPricing.margin_brand_bps},
            ${newPricing.margin_reseller_bps}, ${newPricing.meets_target},
            ${JSON.stringify(newPricing.asumsi_tarif)}::jsonb
          )
        `;
        pricingPayload.push({
          product_id: row.product_id,
          city_id: row.city_id,
          ...newPricing,
        });
        surgeItems.push({
          sku: row.sku,
          old_reseller_price: row.reseller_price,
          old_srp: row.srp,
          adjusted: newPricing,
        });
      }
    }

    const recommendation = recommendFreightSurge(surgeItems);
    const strategy = {
      recommendation: recommendation.recommendation,
      alternatives: recommendation.alternatives,
      affected_city_id: city.id,
      increase_pct: increasePct,
      items: recommendation.items,
    };
    await tx`
      UPDATE launch_plans
      SET strategi_rekomendasi = ${JSON.stringify(strategy)}::jsonb,
          alasan_rekomendasi = ${`Skenario freight surge +${increasePct}% ${city.nama_kota}: ${recommendation.recommendation}`}
      WHERE id = ${newPlanId}
    `;

    const gatePayload = {
      gate: 1,
      plan: {
        plan_id: newPlanId,
        brand_id: oldPlan.brand_id,
        versi: newVersion,
        supersedes_plan_id: oldPlan.id,
      },
      urutan_kota: oldPlan.urutan_kota ?? [],
      city_scores: cityScorePayload,
      readiness_audits: readinessPayload,
      pricing_scenarios: pricingPayload,
      recommendation: strategy,
    };
    const snapshotHash = computeGateSnapshotHash({ gate: 1, payload: gatePayload });
    const approvalRows = await tx<{ id: string }[]>`
      INSERT INTO approvals (
        plan_id, gerbang, versi_kejadian, status, snapshot_hash, isi_persetujuan
      ) VALUES (
        ${newPlanId}, 1, 1, 'pending', ${snapshotHash},
        ${JSON.stringify(gatePayload)}::jsonb
      )
      RETURNING id
    `;
    const gate1Id = approvalRows[0].id;

    await writeAuditLog(tx, {
      aktorId: dbActor.id,
      planId: newPlanId,
      entity: 'launch_plans',
      entityId: newPlanId,
      aksi: 'apply_freight_surge',
      before: { old_plan_id: oldPlan.id, old_status: oldPlan.status },
      after: {
        new_plan_id: newPlanId,
        new_version: newVersion,
        affected_city_id: city.id,
        increase_pct: increasePct,
        rate_version: newRate.versi_tarif,
        recommendation: recommendation.recommendation,
      },
    });

    return {
      oldPlanId: oldPlan.id,
      newPlanId,
      newVersion,
      rateVersion: newRate.versi_tarif,
      recommendation: recommendation.recommendation,
      alternatives: recommendation.alternatives,
      gate1: { gateId: gate1Id, status: 'pending' as const, snapshotHash },
      revokedApprovalIds: revokedRows.map((row) => row.id),
      releasedAllocationIds,
      supersededKitIds,
      supersededOutboxIds,
      affectedCityId: city.id,
      increasePct,
    };
  }) as Promise<FreightSurgeResult>;
}
