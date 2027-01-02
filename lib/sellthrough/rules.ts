export type SellThroughAction = 'restok' | 'pantau' | 'promosi';

export interface SellThroughEvaluation {
  rate_bps: number;
  rate_persen: number;
  rekomendasi: SellThroughAction;
  alasan: string;
}

export function calculateSellThroughRate(
  unitTerjual: number,
  unitTeralokasi: number,
): number {
  if (unitTeralokasi <= 0) return 0;
  return Math.round((unitTerjual * 10000) / unitTeralokasi);
}

export function evaluateSellThrough(
  unitTerjual: number,
  unitTeralokasi: number,
): SellThroughEvaluation {
  const rateBps = calculateSellThroughRate(unitTerjual, unitTeralokasi);
  const ratePersen = Math.round((rateBps / 100) * 100) / 100;
  if (rateBps >= 7000) {
    return {
      rate_bps: rateBps,
      rate_persen: ratePersen,
      rekomendasi: 'restok',
      alasan: 'Sell-through ≥ 70%: permintaan kuat, lakukan restok.',
    };
  }
  if (rateBps >= 4000) {
    return {
      rate_bps: rateBps,
      rate_persen: ratePersen,
      rekomendasi: 'pantau',
      alasan: 'Sell-through 40–69%: kondisi sedang, pantau penjualan.',
    };
  }
  return {
    rate_bps: rateBps,
    rate_persen: ratePersen,
    rekomendasi: 'promosi',
    alasan: 'Sell-through < 40%: lambat, perlu promosi.',
  };
}
