import { z } from 'zod';

export const pricingSimulateSchema = z
  .object({
    product_id: z.string().uuid(),
    city_id: z.string().uuid(),
    hpp: z.number().int().min(0).optional(),
    packaging_cost: z.number().int().min(0).optional(),
    berat_gram: z.number().int().positive().optional(),
    fulfillment: z.number().int().min(0).optional(),
    target_margin_brand_bps: z.number().int().min(0).max(9999).optional(),
    margin_reseller_min_bps: z.number().int().min(0).max(10000).optional(),
    margin_reseller_max_bps: z.number().int().min(0).max(10000).optional(),
    target_reseller_bps: z.number().int().min(0).max(9999).optional(),
    tarif_per_kg: z.number().int().min(0).optional(),
    minimum_charge: z.number().int().min(0).optional(),
    asuransi_bps: z.number().int().min(0).max(10000).optional(),
    handling_fee: z.number().int().min(0).optional(),
    reseller_price_override: z.number().int().min(0).optional(),
    srp_override: z.number().int().min(0).optional(),
  })
  .strict();

export type PricingSimulateInput = z.infer<typeof pricingSimulateSchema>;
