import type { PricingResult } from '../pricing/engine';

export interface SurgeRecommendationItem {
  sku: string;
  old_reseller_price: number;
  old_srp: number;
  adjusted: PricingResult;
}

export interface SurgeItemEvaluation {
  sku: string;
  srp_increase_bps: number;
  eligible: boolean;
  reasons: string[];
}

export interface SurgeRecommendationResult {
  recommendation: 'price_adjust' | 'delay_city';
  alternatives: string[];
  items: SurgeItemEvaluation[];
}

const MAX_SRP_INCREASE_BPS = 1500;
const MIN_RESELLER_MARGIN_BPS = 1500;

export function recommendFreightSurge(
  items: SurgeRecommendationItem[],
): SurgeRecommendationResult {
  const evaluations: SurgeItemEvaluation[] = items.map((item) => {
    const reasons: string[] = [];
    if (item.old_srp <= 0) {
      reasons.push('SRP lama tidak valid.');
    }
    const srpIncreaseBps =
      item.old_srp > 0
        ? Math.round(((item.adjusted.srp - item.old_srp) / item.old_srp) * 10000)
        : Number.MAX_SAFE_INTEGER;
    if (srpIncreaseBps > MAX_SRP_INCREASE_BPS) {
      reasons.push('Kenaikan SRP melebihi 15%.');
    }
    if (item.adjusted.margin_reseller_bps < MIN_RESELLER_MARGIN_BPS) {
      reasons.push('Margin reseller di bawah 15%.');
    }
    if (!item.adjusted.meets_target) {
      reasons.push('Margin brand belum memenuhi target.');
    }
    return {
      sku: item.sku,
      srp_increase_bps: srpIncreaseBps,
      eligible: reasons.length === 0,
      reasons,
    };
  });

  const allEligible = evaluations.length > 0 && evaluations.every((item) => item.eligible);
  return {
    recommendation: allEligible ? 'price_adjust' : 'delay_city',
    alternatives: allEligible
      ? ['micro_fulfillment (evaluasi)']
      : ['price_adjust (evaluasi)', 'micro_fulfillment (evaluasi)'],
    items: evaluations,
  };
}
