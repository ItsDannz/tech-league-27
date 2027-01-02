import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createScriptSql } from '@/db/seed/connection';
import { runMigrations } from '@/db/seed/migrate';
import { resetDatabase } from '@/db/seed/seed-core';
import { SEED_BRAND } from '@/db/seed/data';
import { getSql, closeSql } from '@/lib/db/client';
import {
  approveGate,
  assertPlanExecutable,
  createGate,
  listApprovalsForPlan,
  rejectGate,
} from '@/lib/approvals/service';
import {
  getPlanDetail,
  listPlans,
  preparePlan,
  prepareResellerAllocation,
} from '@/lib/plans/service';
import { listAuditLogs } from '@/lib/audit/log';
import { executePlan } from '@/lib/execution/service';
import { getSellThroughSummary } from '@/lib/sellthrough/service';
import { applyFreightSurge } from '@/lib/scenario/freight-surge';
import { getKitById } from '@/lib/kits/service';
import { downloadPdfFromStorage } from '@/lib/adapters/storage';
import { listOutboxMessages } from '@/lib/outbox/service';
import type { SessionUser } from '@/lib/auth/session';

const enabled = process.env.RUN_DB_TESTS === '1';

describe.runIf(enabled)('integration: rencana & tiga gerbang', () => {
  let scriptSql: ReturnType<typeof createScriptSql>;
  let owner: SessionUser;
  let admin: SessionUser;
  let viewer: SessionUser;
  let planId = '';
  let gate1Id = '';

  beforeAll(async () => {
    scriptSql = createScriptSql();
    await runMigrations(scriptSql);
    await resetDatabase(scriptSql);
    const users = await scriptSql`
      SELECT id, email, nama, peran FROM users
    `;
    owner = users.find((u) => u.peran === 'owner') as SessionUser;
    admin = users.find((u) => u.peran === 'admin') as SessionUser;
    viewer = users.find((u) => u.peran === 'viewer') as SessionUser;
    if (!owner || !admin || !viewer) {
      throw new Error('Akun demo belum di-seed. Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_PASSWORD.');
    }
  }, 60_000);

  afterAll(async () => {
    await closeSql();
    await scriptSql.end({ timeout: 5 });
  });

  it('preparePlan menyimpan plan v1, artefak, Gerbang 1 pending, dan audit', async () => {
    const result = await preparePlan({ brandId: SEED_BRAND.id, createdBy: owner.id, goal: 'Ekspansi 3 kota' });
    planId = result.planId;
    gate1Id = result.gate1Id;
    expect(result.version).toBe(1);
    expect(result.status).toBe('awaiting_approval');

    const detail = await getPlanDetail(planId, owner);
    expect(detail.plan.status).toBe('awaiting_approval');
    expect(detail.artifacts.readiness_audits).toHaveLength(9);
    expect(detail.artifacts.pricing_scenarios).toHaveLength(9);
    expect(detail.artifacts.city_scores).toHaveLength(3);
    expect(detail.approvals).toHaveLength(1);
    const gate = detail.approvals[0] as Record<string, unknown>;
    expect(gate.gerbang).toBe(1);
    expect(gate.status).toBe('pending');
    expect(String(gate.snapshot_hash)).toMatch(/^[a-f0-9]{64}$/);

    const plans = await listPlans(owner);
    expect(plans.some((p) => p.id === planId)).toBe(true);

    const audit = await listAuditLogs(getSql(), planId);
    expect(audit.length).toBeGreaterThanOrEqual(2);
  }, 30_000);

  it('menegakkan urutan gerbang, RBAC owner, approve ganda, snapshot hash, dan audit', async () => {
    await expect(
      createGate({ planId, gate: 2, payload: { dummy: true }, actor: admin }),
    ).rejects.toMatchObject({ code: 'GATE_OUT_OF_ORDER' });

    await expect(
      approveGate({ gateId: gate1Id, actor: admin, comment: 'coba approve' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const approved1 = await approveGate({ gateId: gate1Id, actor: owner, comment: 'OK Gerbang 1' });
    expect(approved1.status).toBe('approved');

    await expect(approveGate({ gateId: gate1Id, actor: owner })).rejects.toMatchObject({
      code: 'APPROVAL_NOT_PENDING',
    });

    const gate2 = await createGate({
      planId,
      gate: 2,
      payload: { documents: [], localizations: [{ bahasa: 'id', konten: 'Draf sintetis' }] },
      actor: admin,
    });
    expect(gate2.version).toBe(1);

    const originalHashRows = await scriptSql<{ snapshot_hash: string }[]>`
      SELECT snapshot_hash FROM approvals WHERE id = ${gate2.gateId}
    `;
    const originalHash = originalHashRows[0].snapshot_hash;
    await scriptSql`
      UPDATE approvals SET snapshot_hash = ${'0'.repeat(64)} WHERE id = ${gate2.gateId}
    `;
    await expect(approveGate({ gateId: gate2.gateId, actor: owner })).rejects.toMatchObject({
      code: 'SNAPSHOT_MISMATCH',
    });
    await scriptSql`
      UPDATE approvals SET snapshot_hash = ${originalHash} WHERE id = ${gate2.gateId}
    `;

    await approveGate({ gateId: gate2.gateId, actor: owner, comment: 'OK Gerbang 2' });

    const allocation = await prepareResellerAllocation({ planId, actor: owner });
    expect(allocation.scores).toHaveLength(12);
    expect(allocation.terms.length).toBeGreaterThan(0);
    expect(allocation.allocations.length).toBeGreaterThan(0);

    const gate3 = await createGate({
      planId,
      gate: 3,
      payload: {
        reseller_terms: allocation.terms.map((t) => ({
          reseller_id: t.reseller_id,
          skema: t.skema,
          komisi_bps: t.komisi_bps,
        })),
        stock_allocations: allocation.allocations,
      },
      actor: admin,
    });
    await approveGate({ gateId: gate3.gateId, actor: owner, comment: 'OK Gerbang 3' });

    await scriptSql.begin(async (tx) => {
      await assertPlanExecutable(planId, tx);
    });

    const approvals = await listApprovalsForPlan(planId);
    expect(approvals).toHaveLength(3);
    expect(approvals.every((a) => a.status === 'approved')).toBe(true);
    const audit = await listAuditLogs(getSql(), planId);
    expect(audit.some((row) => row.aksi === 'approve_gate')).toBe(true);

    // reject flow pada rencana baru
    const second = await preparePlan({ brandId: SEED_BRAND.id, createdBy: owner.id });
    const rejected = await rejectGate({
      gateId: second.gate1Id,
      actor: owner,
      comment: 'Tidak sesuai target',
    });
    expect(rejected.status).toBe('rejected');
    const secondDetail = await getPlanDetail(second.planId, owner);
    expect(secondDetail.plan.status).toBe('rejected');
    expect(viewer.peran).toBe('viewer');
  }, 60_000);

  it('executePlan transaksional, idempoten, kit PDF, outbox, sell-through', async () => {
    const first = await executePlan({ planId, actor: owner });
    expect(first.status).toBe('locked');
    expect(first.allocations.length).toBeGreaterThan(0);
    expect(first.outboxCount).toBeGreaterThan(0);
    expect(first.sellThroughCount).toBeGreaterThan(0);
    expect(first.kits).toHaveLength(3);
    expect(first.kits.every((kit) => kit.status === 'generated')).toBe(true);

    const kitRow = await scriptSql<{ id: string }[]>`
      SELECT id FROM launch_kits WHERE plan_id = ${planId} AND status = 'generated' LIMIT 1
    `;
    const kit = await getKitById(kitRow[0].id);
    const pdf = await downloadPdfFromStorage(kit.lokasi_berkas);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');

    const summary = await getSellThroughSummary(planId, owner);
    expect(summary.rows.length).toBe(first.sellThroughCount);
    expect(summary.totals.unit_terjual).toBeLessThanOrEqual(summary.totals.unit_teralokasi);
    const outbox = await listOutboxMessages(planId, owner);
    expect(outbox).toHaveLength(first.outboxCount);

    const stockRows = await scriptSql<Array<{ product_id: string; reserved: number; stok: number }>>`
      SELECT p.id AS product_id, COALESCE(SUM(sa.qty) FILTER (WHERE sa.status = 'reserved'), 0)::int AS reserved, p.stok
      FROM products p
      LEFT JOIN stock_allocations sa ON sa.product_id = p.id
      GROUP BY p.id, p.stok
    `;
    for (const row of stockRows) {
      expect(row.reserved).toBeLessThanOrEqual(row.stok);
    }

    const second = await executePlan({ planId, actor: owner });
    expect(second.allocations.map((a) => a.id).sort()).toEqual(first.allocations.map((a) => a.id).sort());
    expect(second.outboxCount).toBe(first.outboxCount);
    expect(second.sellThroughCount).toBe(first.sellThroughCount);
  }, 60_000);

  it('applyFreightSurge default Makassar +35%: supersede, revoke, rilis, plan v baru + Gerbang 1', async () => {
    const surge = await applyFreightSurge({ planId, actor: owner });
    expect(surge.oldPlanId).toBe(planId);
    expect(surge.newPlanId).not.toBe(planId);
    expect(surge.newVersion).toBeGreaterThan(1);
    expect(surge.rateVersion).toBe(2);
    expect(surge.recommendation).toBe('price_adjust');
    expect(surge.gate1.status).toBe('pending');
    expect(surge.revokedApprovalIds).toHaveLength(3);
    expect(surge.releasedAllocationIds.length).toBeGreaterThan(0);
    expect(surge.supersededKitIds).toHaveLength(1);
    expect(surge.supersededOutboxIds.length).toBeGreaterThan(0);

    const oldDetail = await getPlanDetail(planId, owner);
    expect(oldDetail.plan.status).toBe('superseded');
    expect((oldDetail.approvals as Array<{ status: string }>).every((a) => a.status === 'revoked')).toBe(true);

    const newDetail = await getPlanDetail(surge.newPlanId, owner);
    expect(newDetail.plan.status).toBe('awaiting_approval');
    expect(newDetail.plan.supersedes_plan_id).toBe(planId);
    expect(newDetail.approvals).toHaveLength(1);
    expect((newDetail.approvals[0] as { gerbang: number }).gerbang).toBe(1);

    // Reset demo idempoten di akhir
    const reset1 = await resetDatabase(scriptSql);
    const reset2 = await resetDatabase(scriptSql);
    expect(reset1.products).toBe(3);
    expect(reset2.products).toBe(3);
    expect(reset2.resellers).toBe(12);
  }, 90_000);
});
