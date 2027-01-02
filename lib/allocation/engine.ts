export interface AllocationReseller {
  reseller_id: string;
  city_id: string;
  kapasitas_unit_per_bulan: number;
  selected?: boolean;
}

export interface AllocationCity {
  city_id: string;
  skor_kota: number;
}

export interface AllocationProduct {
  product_id: string;
  stok: number;
  landed_cost_by_city: Record<string, number>;
}

export interface AllocationInput {
  products: AllocationProduct[];
  cities: AllocationCity[];
  resellers: AllocationReseller[];
  safetyStockPct?: number;
  safetyStockMinUnit?: number;
  minAllocationPerPair?: number;
}

export interface AllocationItem {
  product_id: string;
  city_id: string;
  reseller_id: string;
  qty: number;
  landed_cost: number;
}

export interface AllocationResult {
  items: AllocationItem[];
  pool_per_product: Record<string, number>;
  total_allocated_per_product: Record<string, number>;
  cash_needed_total: number;
}

function distributeWithCaps(
  target: number,
  candidates: Array<{ resellerId: string; weight: number; cap: number }>,
): Map<string, number> {
  const allocation = new Map<string, number>();
  const totalWeight = candidates.reduce((sum, item) => sum + item.weight, 0);
  if (target <= 0 || candidates.length === 0 || totalWeight <= 0) return allocation;

  const quotas = new Map<string, number>();
  for (const candidate of candidates) {
    const quota = (target * candidate.weight) / totalWeight;
    quotas.set(candidate.resellerId, quota);
    allocation.set(
      candidate.resellerId,
      Math.min(Math.floor(quota), candidate.cap, target),
    );
  }

  let remaining = target - [...allocation.values()].reduce((sum, qty) => sum + qty, 0);
  while (remaining > 0) {
    let best: (typeof candidates)[number] | null = null;
    let bestShortfall = -Infinity;
    for (const candidate of candidates) {
      const current = allocation.get(candidate.resellerId) ?? 0;
      if (current >= candidate.cap) continue;
      const shortfall = (quotas.get(candidate.resellerId) ?? 0) - current;
      if (
        shortfall > bestShortfall ||
        (shortfall === bestShortfall &&
          best !== null &&
          candidate.resellerId < best.resellerId)
      ) {
        best = candidate;
        bestShortfall = shortfall;
      }
    }
    if (!best) break;
    allocation.set(best.resellerId, (allocation.get(best.resellerId) ?? 0) + 1);
    remaining -= 1;
  }

  return allocation;
}

export function allocateStock(input: AllocationInput): AllocationResult {
  const safetyStockPct = input.safetyStockPct ?? 20;
  const safetyStockMinUnit = input.safetyStockMinUnit ?? 30;
  const minAllocationPerPair = input.minAllocationPerPair ?? 12;

  const cityScores = new Map(input.cities.map((city) => [city.city_id, city.skor_kota]));
  const remainingCapacity = new Map<string, number>();
  for (const reseller of input.resellers) {
    remainingCapacity.set(
      reseller.reseller_id,
      Math.max(0, Math.floor(reseller.kapasitas_unit_per_bulan)),
    );
  }

  const items: AllocationItem[] = [];
  const poolPerProduct: Record<string, number> = {};
  const totalPerProduct: Record<string, number> = {};
  let cashNeededTotal = 0;

  for (const product of input.products) {
    const safety = Math.max(
      Math.ceil((product.stok * safetyStockPct) / 100),
      safetyStockMinUnit,
    );
    const pool = Math.max(0, product.stok - safety);
    poolPerProduct[product.product_id] = pool;
    totalPerProduct[product.product_id] = 0;

    if (pool <= 0) continue;

    const eligible = input.resellers
      .filter((reseller) => {
        if (reseller.selected === false) return false;
        if ((remainingCapacity.get(reseller.reseller_id) ?? 0) <= 0) return false;
        const cityScore = cityScores.get(reseller.city_id);
        return cityScore !== undefined && product.landed_cost_by_city[reseller.city_id] !== undefined;
      })
      .sort((a, b) => a.reseller_id.localeCompare(b.reseller_id));

    if (eligible.length === 0) continue;

    const totalCapacity = eligible.reduce(
      (sum, reseller) => sum + (remainingCapacity.get(reseller.reseller_id) ?? 0),
      0,
    );
    const target = Math.min(pool, totalCapacity);
    if (target <= 0) continue;

    const weighted = eligible.map((reseller) => {
      const capacity = reseller.kapasitas_unit_per_bulan;
      const cityScore = cityScores.get(reseller.city_id) ?? 0;
      const weight = cityScore > 0 ? cityScore * capacity : capacity;
      return { reseller, weight };
    });

    const allCanMeetMinimum =
      target >= minAllocationPerPair * eligible.length &&
      eligible.every((reseller) => (remainingCapacity.get(reseller.reseller_id) ?? 0) >= minAllocationPerPair);

    let allocation = new Map<string, number>();
    if (allCanMeetMinimum) {
      const bonusTarget = target - minAllocationPerPair * eligible.length;
      const candidates = weighted.map(({ reseller, weight }) => ({
        resellerId: reseller.reseller_id,
        weight,
        cap:
          (remainingCapacity.get(reseller.reseller_id) ?? 0) - minAllocationPerPair,
      }));
      const bonus = distributeWithCaps(bonusTarget, candidates);
      for (const reseller of eligible) {
        allocation.set(
          reseller.reseller_id,
          minAllocationPerPair + (bonus.get(reseller.reseller_id) ?? 0),
        );
      }
    } else {
      allocation = distributeWithCaps(
        target,
        weighted.map(({ reseller, weight }) => ({
          resellerId: reseller.reseller_id,
          weight,
          cap: remainingCapacity.get(reseller.reseller_id) ?? 0,
        })),
      );
    }

    for (const reseller of eligible) {
      const qty = allocation.get(reseller.reseller_id) ?? 0;
      if (qty <= 0) continue;
      const landedCost = product.landed_cost_by_city[reseller.city_id];
      items.push({
        product_id: product.product_id,
        city_id: reseller.city_id,
        reseller_id: reseller.reseller_id,
        qty,
        landed_cost: landedCost,
      });
      remainingCapacity.set(
        reseller.reseller_id,
        (remainingCapacity.get(reseller.reseller_id) ?? 0) - qty,
      );
      cashNeededTotal += qty * landedCost;
      totalPerProduct[product.product_id] += qty;
    }
  }

  return {
    items,
    pool_per_product: poolPerProduct,
    total_allocated_per_product: totalPerProduct,
    cash_needed_total: cashNeededTotal,
  };
}
