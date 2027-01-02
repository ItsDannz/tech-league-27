import { describe, expect, it } from 'vitest';
import { computePricing, type PricingInput } from '@/lib/pricing/engine';
import { SEED_BRAND, SEED_CITIES, SEED_LOGISTICS_RATES, SEED_PRICING_DEFAULTS, SEED_PRODUCTS } from '@/db/seed/data';

function inputFor(productIndex: number, cityKey: 'surabaya' | 'medan' | 'makassar', surge = 0): PricingInput {
  const product = SEED_PRODUCTS[productIndex];
  const city = SEED_CITIES.find((c) => c.nama_kota.toLowerCase() === cityKey)!;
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

describe('pricing engine', () => {
  it('menghitung seluruh kombinasi seed sesuai kontrak §9.6', () => {
    const expected: Record<string, { landed: number; rp: number; srp: number; mb: number; mr: number }> = {
      '0:surabaya': { landed: 30103, rp: 37700, srp: 46000, mb: 2015, mr: 1804 },
      '0:medan': { landed: 35654, rp: 44600, srp: 54500, mb: 2006, mr: 1817 },
      '0:makassar': { landed: 38205, rp: 47800, srp: 58000, mb: 2007, mr: 1759 },
      '1:surabaya': { landed: 38645, rp: 48400, srp: 59000, mb: 2015, mr: 1797 },
      '1:medan': { landed: 44218, rp: 55300, srp: 67500, mb: 2004, mr: 1807 },
      '1:makassar': { landed: 46790, rp: 58500, srp: 71000, mb: 2002, mr: 1761 },
      '2:surabaya': { landed: 25781, rp: 32300, srp: 39500, mb: 2018, mr: 1823 },
      '2:medan': { landed: 31322, rp: 39200, srp: 48000, mb: 2010, mr: 1833 },
      '2:makassar': { landed: 33862, rp: 42400, srp: 51500, mb: 2014, mr: 1767 },
    };
    const cities = ['surabaya', 'medan', 'makassar'] as const;
    for (let p = 0; p < SEED_PRODUCTS.length; p += 1) {
      for (const city of cities) {
        const result = computePricing(inputFor(p, city));
        const exp = expected[`${p}:${city}`];
        expect(result.landed_cost).toBe(exp.landed);
        expect(result.reseller_price).toBe(exp.rp);
        expect(result.srp).toBe(exp.srp);
        expect(result.margin_brand_bps).toBe(exp.mb);
        expect(result.margin_reseller_bps).toBe(exp.mr);
        expect(result.meets_target).toBe(true);
        expect(result.margin_brand_bps).toBeGreaterThanOrEqual(2000);
        expect(result.margin_reseller_bps).toBeGreaterThanOrEqual(1500);
        expect(result.margin_reseller_bps).toBeLessThanOrEqual(2000);
      }
    }
  });

  it('menurunkan margin Makassar < 20% saat ongkir +35% dengan harga lama', () => {
    for (let p = 0; p < SEED_PRODUCTS.length; p += 1) {
      const base = computePricing(inputFor(p, 'makassar', 0));
      const oldPriceInput = inputFor(p, 'makassar', 0.35);
      const impact = computePricing({
        ...oldPriceInput,
        reseller_price_override: base.reseller_price,
        srp_override: base.srp,
      });
      expect(impact.margin_brand_bps).toBeLessThan(2000);
      expect(impact.meets_target).toBe(false);
    }
  });

  it('menghitung price_adjust Makassar dengan kenaikan SRP <= 15%', () => {
    const expected = [
      { landed: 43105, rp: 53900, srp: 65500, mb: 2003, mr: 1771, incBps: 1293 },
      { landed: 51690, rp: 64700, srp: 78500, mb: 2011, mr: 1758, incBps: 1056 },
      { landed: 38762, rp: 48500, srp: 59000, mb: 2008, mr: 1780, incBps: 1456 },
    ];
    expected.forEach((exp, index) => {
      const base = computePricing(inputFor(index, 'makassar', 0));
      const adjusted = computePricing(inputFor(index, 'makassar', 0.35));
      expect(adjusted.landed_cost).toBe(exp.landed);
      expect(adjusted.reseller_price).toBe(exp.rp);
      expect(adjusted.srp).toBe(exp.srp);
      expect(adjusted.margin_brand_bps).toBe(exp.mb);
      expect(adjusted.margin_reseller_bps).toBe(exp.mr);
      const incBps = Math.round(((adjusted.srp - base.srp) / base.srp) * 10000);
      expect(incBps).toBeLessThanOrEqual(1500);
      expect(incBps).toBe(exp.incBps);
    });
  });

  it('menandai meets_target=false bila override harga melanggar rentang', () => {
    const input = inputFor(0, 'surabaya');
    const cheap = computePricing({ ...input, srp_override: 42000 });
    expect(cheap.meets_target).toBe(false);
    expect(cheap.margin_reseller_bps).toBeLessThan(1500);
  });

  it('menolak target margin 100% atau lebih', () => {
    const input = inputFor(0, 'surabaya');
    expect(() => computePricing({ ...input, target_margin_brand_bps: 10000 })).toThrow(RangeError);
  });
});
