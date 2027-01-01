import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import type { SessionUser } from '@/lib/auth/session';
import { computePricing, type PricingResult } from './engine';
import type { PricingSimulateInput } from '@/lib/validation/pricing';

interface ProductPricingRow {
  id: string;
  brand_id: string;
  hpp: number;
  packaging_cost: number;
  berat_gram: number;
}

interface BrandPricingRow {
  id: string;
  kota_asal_id: string;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
}

interface RateRow {
  tarif_per_kg: number;
  minimum_charge: number;
  asuransi_bps: number;
  handling_fee: number;
}

export async function simulatePricing(
  actor: SessionUser,
  input: PricingSimulateInput,
): Promise<PricingResult> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');

  const sql = getSql();
  const productRows = await sql<ProductPricingRow[]>`
    SELECT id, brand_id, hpp, packaging_cost, berat_gram
    FROM products
    WHERE id = ${input.product_id}
    LIMIT 1
  `;
  const product = productRows[0];
  if (!product) throw new AppError('NOT_FOUND', 'Produk tidak ditemukan.');

  const brandRows = await sql<BrandPricingRow[]>`
    SELECT id, kota_asal_id, target_margin_brand_bps,
           margin_reseller_min_bps, margin_reseller_max_bps
    FROM brands
    WHERE id = ${product.brand_id}
    LIMIT 1
  `;
  const brand = brandRows[0];
  if (!brand) throw new AppError('NOT_FOUND', 'Brand tidak ditemukan.');

  const rateRows = await sql<RateRow[]>`
    SELECT tarif_per_kg, minimum_charge, asuransi_bps, handling_fee
    FROM logistics_rates
    WHERE origin_city_id = ${brand.kota_asal_id}
      AND destination_city_id = ${input.city_id}
      AND aktif = true
    ORDER BY versi_tarif DESC
    LIMIT 1
  `;
  const rate = rateRows[0];
  if (!rate) {
    throw new AppError('NOT_FOUND', 'Tarif logistik aktif untuk kota tujuan tidak ditemukan.');
  }

  try {
    return computePricing({
      hpp: input.hpp ?? product.hpp,
      packaging_cost: input.packaging_cost ?? product.packaging_cost,
      berat_gram: input.berat_gram ?? product.berat_gram,
      fulfillment: input.fulfillment,
      target_margin_brand_bps:
        input.target_margin_brand_bps ?? brand.target_margin_brand_bps,
      margin_reseller_min_bps:
        input.margin_reseller_min_bps ?? brand.margin_reseller_min_bps,
      margin_reseller_max_bps:
        input.margin_reseller_max_bps ?? brand.margin_reseller_max_bps,
      target_reseller_bps: input.target_reseller_bps,
      tarif_per_kg: input.tarif_per_kg ?? rate.tarif_per_kg,
      minimum_charge: input.minimum_charge ?? rate.minimum_charge,
      asuransi_bps: input.asuransi_bps ?? rate.asuransi_bps,
      handling_fee: input.handling_fee ?? rate.handling_fee,
      reseller_price_override: input.reseller_price_override,
      srp_override: input.srp_override,
    });
  } catch (error) {
    if (error instanceof RangeError) {
      throw new AppError('VALIDATION_ERROR', error.message);
    }
    throw error;
  }
}
