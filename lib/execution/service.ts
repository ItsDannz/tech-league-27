import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import type { SessionUser, Peran } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/audit/log';
import { assertPlanExecutable } from '@/lib/approvals/service';
import { buildOnboardingMessage } from '@/lib/adapters/outbox';
import { generateKitsForPlan } from '@/lib/kits/service';
import { seedSellThroughForPlan } from '@/lib/sellthrough/service';

export interface ExecutionResult {
  planId: string;
  status: 'locked';
  allocations: Array<{
    id: string;
    reseller_id: string;
    city_id: string;
    product_id: string;
    qty: number;
    status: 'reserved';
  }>;
  kits: Array<{ city_id: string; status: 'generated' | 'failed'; path?: string; checksum?: string }>;
  outboxCount: number;
  sellThroughCount: number;
  auditLogIds: string[];
}

interface PlanRow {
  id: string;
  status: string;
}

interface PreviewAllocationRow {
  id: string;
  reseller_id: string;
  city_id: string;
  product_id: string;
  qty: number;
  landed_cost: number;
}

async function resolveActor(
  tx: Parameters<Parameters<ReturnType<typeof getSql>['begin']>[1]>[0],
  actor: SessionUser,
): Promise<{ id: string; peran: Peran }> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const rows = await tx<{ id: string; peran: Peran }[]>`
    SELECT id, peran FROM users WHERE id = ${actor.id} LIMIT 1
  `;
  const user = rows[0];
  if (!user) throw new AppError('UNAUTHENTICATED', 'Aktor tidak terdaftar.');
  if (user.peran !== 'owner' && user.peran !== 'admin') {
    throw new AppError('FORBIDDEN', 'Hanya owner/admin yang dapat mengeksekusi rencana.');
  }
  return user;
}

export async function executePlan(input: {
  planId: string;
  actor: SessionUser;
}): Promise<ExecutionResult> {
  const sql = getSql();

  await sql.begin(async (tx) => {
    const dbActor = await resolveActor(tx, input.actor);
    const plans = await tx<PlanRow[]>`
      SELECT id, status FROM launch_plans WHERE id = ${input.planId} FOR UPDATE
    `;
    const plan = plans[0];
    if (!plan) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');
    if (plan.status === 'superseded') {
      throw new AppError('PLAN_NOT_EXECUTABLE', 'Rencana sudah digantikan versi lain.');
    }
    if (plan.status === 'locked') return;

    await assertPlanExecutable(input.planId, tx);

    const preview = await tx<PreviewAllocationRow[]>`
      SELECT id, reseller_id, city_id, product_id, qty, landed_cost
      FROM stock_allocations
      WHERE plan_id = ${input.planId} AND status = 'preview'
      ORDER BY reseller_id, city_id, product_id
    `;
    if (preview.length === 0) {
      throw new AppError('PLAN_NOT_EXECUTABLE', 'Preview alokasi stok belum tersedia.');
    }

    const qtyByProduct = new Map<string, number>();
    for (const row of preview) {
      qtyByProduct.set(row.product_id, (qtyByProduct.get(row.product_id) ?? 0) + row.qty);
    }

    for (const productId of [...qtyByProduct.keys()].sort()) {
      const needed = qtyByProduct.get(productId)!;
      const productRows = await tx<{ id: string; stok: number }[]>`
        SELECT id, stok FROM products WHERE id = ${productId} FOR UPDATE
      `;
      const product = productRows[0];
      if (!product) throw new AppError('NOT_FOUND', 'Produk tidak ditemukan.');
      const reservedRows = await tx<{ reserved: number }[]>`
        SELECT COALESCE(SUM(qty), 0)::int AS reserved
        FROM stock_allocations
        WHERE product_id = ${productId} AND status = 'reserved'
      `;
      const available = product.stok - (reservedRows[0]?.reserved ?? 0);
      if (needed > available) {
        throw new AppError('INSUFFICIENT_STOCK', 'Stok tidak mencukupi untuk eksekusi.', {
          product_id: productId,
          needed,
          available,
        });
      }
    }

    await tx`
      UPDATE stock_allocations
      SET status = 'reserved'
      WHERE plan_id = ${input.planId} AND status = 'preview'
    `;

    const resellerRows = await tx<{ reseller_id: string; nama_reseller: string; kontak_mock: string; city_id: string }[]>`
      SELECT DISTINCT sa.reseller_id, r.nama_reseller, r.kontak_mock, sa.city_id
      FROM stock_allocations sa
      JOIN resellers r ON r.id = sa.reseller_id
      WHERE sa.plan_id = ${input.planId}
      ORDER BY sa.reseller_id
    `;
    for (const reseller of resellerRows) {
      const message = buildOnboardingMessage({
        planId: input.planId,
        resellerId: reseller.reseller_id,
        namaReseller: reseller.nama_reseller,
        kontakMock: reseller.kontak_mock,
        cityId: reseller.city_id,
      });
      await tx`
        INSERT INTO outbox_messages (
          plan_id, reseller_id, kanal, penerima_mock, subjek, isi_pesan, status
        ) VALUES (
          ${input.planId}, ${reseller.reseller_id}, ${message.kanal},
          ${message.penerima_mock}, ${message.subjek}, ${message.isi_pesan}, ${message.status}
        )
      `;
    }

    await seedSellThroughForPlan(
      tx,
      input.planId,
      preview.map((row) => ({
        reseller_id: row.reseller_id,
        city_id: row.city_id,
        product_id: row.product_id,
        qty: row.qty,
      })),
    );

    await tx`
      UPDATE launch_plans
      SET status = 'locked', dikunci_pada = now()
      WHERE id = ${input.planId}
    `;

    await writeAuditLog(tx, {
      aktorId: dbActor.id,
      planId: input.planId,
      entity: 'launch_plans',
      entityId: input.planId,
      aksi: 'execute_plan',
      before: { status: plan.status },
      after: { status: 'locked' },
    });
  });

  const kits = await generateKitsForPlan(input.planId);
  const allocationsRows = await sql<
    Array<{
      id: string;
      reseller_id: string;
      city_id: string;
      product_id: string;
      qty: number;
      status: string;
    }>
  >`
    SELECT id, reseller_id, city_id, product_id, qty, status
    FROM stock_allocations
    WHERE plan_id = ${input.planId} AND status = 'reserved'
    ORDER BY reseller_id, city_id, product_id
  `;
  const outboxRows = await sql<{ count: number }[]>`
    SELECT COUNT(*)::int AS count FROM outbox_messages WHERE plan_id = ${input.planId}
  `;
  const sellThroughRows = await sql<{ count: number }[]>`
    SELECT COUNT(*)::int AS count FROM sell_through WHERE plan_id = ${input.planId}
  `;
  const auditRows = await sql<{ id: string }[]>`
    SELECT id FROM audit_logs
    WHERE plan_id = ${input.planId} AND entity = 'launch_plans' AND aksi = 'execute_plan'
    ORDER BY waktu ASC
  `;

  return {
    planId: input.planId,
    status: 'locked',
    allocations: [...allocationsRows].map((row) => ({
      id: row.id,
      reseller_id: row.reseller_id,
      city_id: row.city_id,
      product_id: row.product_id,
      qty: row.qty,
      status: 'reserved' as const,
    })),
    kits,
    outboxCount: outboxRows[0]?.count ?? 0,
    sellThroughCount: sellThroughRows[0]?.count ?? 0,
    auditLogIds: [...auditRows].map((row) => row.id),
  };
}
