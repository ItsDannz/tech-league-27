import { getSql } from '@/lib/db/client';

export interface ActiveRateDto {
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

export interface ActiveRateFilter {
  originCityId?: string;
  destinationCityId?: string;
}

/** Mengambil tarif logistik aktif (mock) sesuai filter rute. */
export async function getActiveRates(filter: ActiveRateFilter = {}): Promise<ActiveRateDto[]> {
  const sql = getSql();
  const origin = filter.originCityId ?? null;
  const destination = filter.destinationCityId ?? null;
  const rows = await sql<ActiveRateDto[]>`
    SELECT id, origin_city_id, destination_city_id, versi_tarif, tarif_per_kg,
           minimum_charge, asuransi_bps, handling_fee, lead_time_hari, aktif, label_sumber
    FROM logistics_rates
    WHERE aktif = true
      AND (${origin}::uuid IS NULL OR origin_city_id = ${origin}::uuid)
      AND (${destination}::uuid IS NULL OR destination_city_id = ${destination}::uuid)
    ORDER BY destination_city_id, origin_city_id, versi_tarif DESC
  `;
  return [...rows];
}

/** Tarif aktif versi terbaru untuk satu rute, atau null bila tidak ada. */
export async function getActiveRate(
  originCityId: string,
  destinationCityId: string,
): Promise<ActiveRateDto | null> {
  const rates = await getActiveRates({ originCityId, destinationCityId });
  return rates[0] ?? null;
}

export const logistics = { getActiveRates, getActiveRate };
