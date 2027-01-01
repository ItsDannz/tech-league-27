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
});
