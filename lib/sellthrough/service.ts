import type { ISql } from 'postgres';
import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import type { SessionUser } from '@/lib/auth/session';
import { evaluateSellThrough, type SellThroughAction } from './rules';

export interface SellThroughAllocationRow {
  reseller_id: string;
  city_id: string;
  product_id: string;
  qty: number;
}

export interface SellThroughRowDto {
  id: string;
  plan_id: string;
  reseller_id: string;
  city_id: string;
  product_id: string;
  periode: string;
  unit_teralokasi: number;
  unit_terjual: number;
  rate_bps: number;
  rate_persen: number;
  rekomendasi: SellThroughAction;
  alasan: string;
}

export interface SellThroughSummary {
  plan_id: string;
  rows: SellThroughRowDto[];
  totals: {
    unit_teralokasi: number;
    unit_terjual: number;
    rate_bps: number;
    rate_persen: number;
    rekomendasi: SellThroughAction;
    alasan: string;
  };
}

function deterministicPercent(seed: string, min: number, max: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }
  return min + (hash % (max - min + 1));
}

const PERIODS = [
  { periode: 'minggu-1', min: 35, max: 65 },
  { periode: 'minggu-2', min: 45, max: 80 },
] as const;

/** Seed penjualan sintetis deterministik minggu 1–2 setelah eksekusi. */
export async function seedSellThroughForPlan(
  sql: ISql,
  planId: string,
  allocations: SellThroughAllocationRow[],
): Promise<number> {
  let inserted = 0;
  for (const allocation of allocations) {
    if (allocation.qty <= 0) continue;
    for (const period of PERIODS) {
      const seed = `${planId}:${allocation.reseller_id}:${allocation.city_id}:${allocation.product_id}:${period.periode}`;
      const percent = deterministicPercent(seed, period.min, period.max);
      const unitTerjual = Math.min(
        allocation.qty,
        Math.floor((allocation.qty * percent) / 100),
      );
      const rows = await sql<{ id: string }[]>`
        INSERT INTO sell_through (
          plan_id, reseller_id, city_id, product_id, periode, unit_teralokasi, unit_terjual
        ) VALUES (
          ${planId}, ${allocation.reseller_id}, ${allocation.city_id},
          ${allocation.product_id}, ${period.periode}, ${allocation.qty}, ${unitTerjual}
        )
        ON CONFLICT (plan_id, reseller_id, city_id, product_id, periode) DO NOTHING
        RETURNING id
      `;
      if (rows.length > 0) inserted += 1;
    }
  }
  return inserted;
}

export async function getSellThroughSummary(
  planId: string,
  actor: SessionUser,
): Promise<SellThroughSummary> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const sql = getSql();
  const planRows = await sql<{ id: string }[]>`SELECT id FROM launch_plans WHERE id = ${planId}`;
  if (!planRows[0]) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');

  const rows = await sql<
    Array<{
      id: string;
      plan_id: string;
      reseller_id: string;
      city_id: string;
      product_id: string;
      periode: string;
      unit_teralokasi: number;
      unit_terjual: number;
    }>
  >`
    SELECT id, plan_id, reseller_id, city_id, product_id, periode, unit_teralokasi, unit_terjual
    FROM sell_through
    WHERE plan_id = ${planId}
    ORDER BY periode ASC, reseller_id ASC, product_id ASC
  `;

  let totalAllocated = 0;
  let totalSold = 0;
  const evaluated = [...rows].map((row) => {
    const evaluation = evaluateSellThrough(row.unit_terjual, row.unit_teralokasi);
    totalAllocated += row.unit_teralokasi;
    totalSold += row.unit_terjual;
    return { ...row, ...evaluation };
  });
  const totalEval = evaluateSellThrough(totalSold, totalAllocated);

  return {
    plan_id: planId,
    rows: evaluated,
    totals: {
      unit_teralokasi: totalAllocated,
      unit_terjual: totalSold,
      rate_bps: totalEval.rate_bps,
      rate_persen: totalEval.rate_persen,
      rekomendasi: totalEval.rekomendasi,
      alasan: totalEval.alasan,
    },
  };
}
