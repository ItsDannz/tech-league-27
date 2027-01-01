import { describe, expect, it } from 'vitest';
import { allocateStock } from '@/lib/allocation/engine';

describe('allocation engine', () => {
  const input = {
    products: [
      { product_id: 'P1', stok: 100, landed_cost_by_city: { C1: 1000, C2: 1200 } },
      { product_id: 'P2', stok: 600, landed_cost_by_city: { C1: 1000, C2: 1200 } },
    ],
    cities: [
      { city_id: 'C1', skor_kota: 80 },
      { city_id: 'C2', skor_kota: 60 },
    ],
    resellers: [
      { reseller_id: 'R1', city_id: 'C1', kapasitas_unit_per_bulan: 50, selected: true },
      { reseller_id: 'R2', city_id: 'C1', kapasitas_unit_per_bulan: 30, selected: true },
      { reseller_id: 'R3', city_id: 'C2', kapasitas_unit_per_bulan: 100, selected: true },
    ],
    safetyStockPct: 20,
    safetyStockMinUnit: 30,
    minAllocationPerPair: 12,
  };

  it('menghitung pool = stok - safety (20% atau min 30)', () => {
    const result = allocateStock(input);
    expect(result.pool_per_product.P1).toBe(70);
    expect(result.pool_per_product.P2).toBe(480);
  });

  it('menerapkan sisa terbesar, minimum 12, dan batas kapasitas', () => {
    const result = allocateStock(input);
    const p1 = result.items.filter((i) => i.product_id === 'P1');
    expect(p1).toEqual([
      { product_id: 'P1', city_id: 'C1', reseller_id: 'R1', qty: 23, landed_cost: 1000 },
      { product_id: 'P1', city_id: 'C1', reseller_id: 'R2', qty: 19, landed_cost: 1000 },
      { product_id: 'P1', city_id: 'C2', reseller_id: 'R3', qty: 28, landed_cost: 1200 },
    ]);
    expect(result.total_allocated_per_product.P1).toBe(70);

    const p2 = result.items.filter((i) => i.product_id === 'P2');
    expect(p2).toEqual([
      { product_id: 'P2', city_id: 'C1', reseller_id: 'R1', qty: 27, landed_cost: 1000 },
      { product_id: 'P2', city_id: 'C1', reseller_id: 'R2', qty: 11, landed_cost: 1000 },
      { product_id: 'P2', city_id: 'C2', reseller_id: 'R3', qty: 72, landed_cost: 1200 },
    ]);
    expect(result.total_allocated_per_product.P2).toBe(110);
  });

  it('menghitung kebutuhan kas dari qty x landed_cost', () => {
    const result = allocateStock(input);
    expect(result.cash_needed_total).toBe(200000);
    expect(
      result.items.reduce((sum, item) => sum + item.qty * item.landed_cost, 0),
    ).toBe(result.cash_needed_total);
  });

  it('tidak pernah melebihi pool maupun kapasitas reseller', () => {
    const result = allocateStock(input);
    for (const product of input.products) {
      expect(result.total_allocated_per_product[product.product_id]).toBeLessThanOrEqual(
        result.pool_per_product[product.product_id],
      );
    }
    for (const reseller of input.resellers) {
      const total = result.items
        .filter((i) => i.reseller_id === reseller.reseller_id)
        .reduce((sum, i) => sum + i.qty, 0);
      expect(total).toBeLessThanOrEqual(reseller.kapasitas_unit_per_bulan);
    }
  });

  it('mengabaikan reseller tidak terpilih dan aman bila pool nol', () => {
    const result = allocateStock({
      ...input,
      products: [{ product_id: 'P1', stok: 30, landed_cost_by_city: { C1: 1000, C2: 1200 } }],
      resellers: [
        { reseller_id: 'R1', city_id: 'C1', kapasitas_unit_per_bulan: 50, selected: false },
        { reseller_id: 'R2', city_id: 'C1', kapasitas_unit_per_bulan: 30, selected: true },
      ],
    });
    expect(result.pool_per_product.P1).toBe(0);
    expect(result.items).toHaveLength(0);
    expect(result.cash_needed_total).toBe(0);
  });
});
