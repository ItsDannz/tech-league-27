export const DEFAULT_FULFILLMENT_FEE = 1500;
export const DEFAULT_TARGET_RESELLER_BPS = 1750;

export interface PricingInput {
  hpp: number;
  packaging_cost: number;
  berat_gram: number;
  fulfillment?: number;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
  target_reseller_bps?: number;
  tarif_per_kg: number;
  minimum_charge: number;
  asuransi_bps: number;
  handling_fee: number;
  reseller_price_override?: number;
  srp_override?: number;
}

export interface PricingResult {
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
  asumsi_tarif: {
    tarif_per_kg: number;
    minimum_charge: number;
    asuransi_bps: number;
    handling_fee: number;
  };
}

export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

export function roundUp(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

export function computePricing(input: PricingInput): PricingResult {
  const fulfillment = input.fulfillment ?? DEFAULT_FULFILLMENT_FEE;
  const targetBrandBps = input.target_margin_brand_bps;
  const targetResellerBps =
    input.target_reseller_bps ??
    Math.round((input.margin_reseller_min_bps + input.margin_reseller_max_bps) / 2);

  if (
    targetBrandBps < 0 ||
    targetBrandBps >= 10000 ||
    targetResellerBps < 0 ||
    targetResellerBps >= 10000
  ) {
    throw new RangeError('Target margin harus berada pada rentang 0..9999 bps.');
  }

  const ongkirUnit = Math.max(
    roundHalfUp(input.minimum_charge),
    roundHalfUp((input.tarif_per_kg * input.berat_gram) / 1000),
  );
  const asuransi = roundHalfUp(
    ((input.hpp + input.packaging_cost) * input.asuransi_bps) / 10000,
  );
  const landedCost =
    input.hpp + input.packaging_cost + ongkirUnit + asuransi + input.handling_fee + fulfillment;

  const resellerPrice =
    input.reseller_price_override ??
    roundUp(landedCost / (1 - targetBrandBps / 10000), 100);
  const srp =
    input.srp_override ?? roundUp(resellerPrice / (1 - targetResellerBps / 10000), 500);

  if (resellerPrice <= 0 || srp <= 0) {
    throw new RangeError('Harga reseller dan SRP harus lebih dari nol.');
  }

  const marginBrandBps = Math.round(((resellerPrice - landedCost) / resellerPrice) * 10000);
  const marginResellerBps = Math.round(((srp - resellerPrice) / srp) * 10000);
  const meetsTarget =
    marginBrandBps >= targetBrandBps &&
    marginResellerBps >= input.margin_reseller_min_bps &&
    marginResellerBps <= input.margin_reseller_max_bps;

  return {
    hpp: input.hpp,
    biaya_kemasan: input.packaging_cost,
    ongkir_unit: ongkirUnit,
    asuransi,
    handling: input.handling_fee,
    fulfillment,
    landed_cost: landedCost,
    reseller_price: resellerPrice,
    srp,
    margin_brand_bps: marginBrandBps,
    margin_reseller_bps: marginResellerBps,
    meets_target: meetsTarget,
    asumsi_tarif: {
      tarif_per_kg: input.tarif_per_kg,
      minimum_charge: input.minimum_charge,
      asuransi_bps: input.asuransi_bps,
      handling_fee: input.handling_fee,
    },
  };
}
