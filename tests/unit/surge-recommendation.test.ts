import { describe, expect, it } from 'vitest';
import { computePricing, type PricingInput } from '@/lib/pricing/engine';
import { recommendFreightSurge } from '@/lib/scenario/recommendation';
import { SEED_BRAND, SEED_CITIES, SEED_LOGISTICS_RATES, SEED_PRICING_DEFAULTS, SEED_PRODUCTS } from '@/db/seed/data';

function makassarInput(productIndex: number, surge: number): PricingInput {
  const product = SEED_PRODUCTS[productIndex];
  const city = SEED_CITIES.find((c) => c.nama_kota === 'Makassar')!;
  const rate = SEED_LOGISTICS_RATES.find((r) => r.destination_city_id === city.id)!;
  return {
    hpp: product.hpp,
    packaging_cost: product.packaging_cost,
    berat_gram: product.berat_gram,
    fulfillment: SEED_PRICING_DEFAULTS.fulfillmentFeePerUnit,
    target_margin_brand_bps: SEED_BRAND.target_margin_brand_bps,
    margin_reseller_min_bps: SEED_BRAND.margin_reseller_min_bps,
    margin_reseller_max_bps: SEED_BRAND.margin_reseller_max_bps,
    target_reseller_bps: SEED_PRICING_DEFAULTS.targetResellerBps,
    tarif_per_kg: Math.round(rate.tarif_per_kg * (1 + surge)),
    minimum_charge: Math.round(rate.minimum_charge * (1 + surge)),
    asuransi_bps: rate.asuransi_bps,
    handling_fee: rate.handling_fee,
  };
}

describe('rekomendasi freight surge', () => {
  it('merekomendasikan price_adjust untuk data seed Makassar +35%', () => {
    const items = SEED_PRODUCTS.map((p, index) => {
      const base = computePricing(makassarInput(index, 0));
      const adjusted = computePricing(makassarInput(index, 0.35));
      return {
        sku: p.sku,
        old_reseller_price: base.reseller_price,
        old_srp: base.srp,
        adjusted,
      };
    });
    const result = recommendFreightSurge(items);
    expect(result.recommendation).toBe('price_adjust');
    expect(result.items.every((i) => i.eligible)).toBe(true);
    expect(result.items.map((i) => i.srp_increase_bps)).toEqual([1293, 1056, 1456]);
  });

  it('memilih delay_city bila kenaikan SRP melebihi 15%', () => {
    const base = computePricing(makassarInput(0, 0));
    const adjusted = computePricing(makassarInput(0, 0.35));
    const result = recommendFreightSurge([
      {
        sku: 'SKU-001',
        old_reseller_price: base.reseller_price,
        old_srp: Math.round(base.srp / 1.16),
        adjusted,
      },
    ]);
    expect(result.recommendation).toBe('delay_city');
    expect(result.items[0].eligible).toBe(false);
  });

  it('memilih delay_city bila margin reseller di bawah 15%', () => {
    const base = computePricing(makassarInput(0, 0));
    const adjusted = computePricing({ ...makassarInput(0, 0.35), srp_override: 56000 });
    const result = recommendFreightSurge([
      {
        sku: 'SKU-001',
        old_reseller_price: base.reseller_price,
        old_srp: base.srp,
        adjusted,
      },
    ]);
    expect(result.recommendation).toBe('delay_city');
  });
});
