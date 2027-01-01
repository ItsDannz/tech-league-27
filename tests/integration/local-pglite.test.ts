import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import net from 'node:net';
import postgres from 'postgres';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { runMigrations } from '@/db/seed/migrate';
import { resetDatabase } from '@/db/seed/seed-core';
import { SEED_BRAND, SEED_CITIES, SEED_PRODUCTS } from '@/db/seed/data';
import { closeSql, getSql } from '@/lib/db/client';
import type { SessionUser } from '@/lib/auth/session';
import { getBrand, getCities, getProducts, getResellers } from '@/lib/catalog/service';
import { simulatePricing } from '@/lib/pricing/service';
import { audit as auditReadinessService } from '@/lib/readiness/service';
import { getActiveRates } from '@/lib/adapters/logistics';
import {
  getPlanDetail,
  listPlans,
  preparePlan,
  prepareResellerAllocation,
} from '@/lib/plans/service';
import {
  approveGate,
  assertPlanExecutable,
  createGate,
  listApprovalsForPlan,
  rejectGate,
  revokeGates,
} from '@/lib/approvals/service';
import { listAuditLogs } from '@/lib/audit/log';
import { executePlan } from '@/lib/execution/service';
import { getSellThroughSummary } from '@/lib/sellthrough/service';
import { applyFreightSurge } from '@/lib/scenario/freight-surge';
import { listOutboxMessages } from '@/lib/outbox/service';

async function freePort(): Promise<number> {
  const srv = net.createServer();
  await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const address = srv.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  await new Promise<void>((resolve) => srv.close(() => resolve()));
  return port;
}

const OWNER: SessionUser = {
  id: 'a1111111-1111-4111-8111-111111111111',
  email: 'demo-owner@example.test',
  nama: 'Owner Test',
  peran: 'owner',
};
const ADMIN: SessionUser = {
  id: 'a1111111-1111-4111-8111-111111111112',
  email: 'demo-admin@example.test',
  nama: 'Admin Test',
  peran: 'admin',
};
const VIEWER: SessionUser = {
  id: 'a1111111-1111-4111-8111-111111111113',
  email: 'demo-viewer@example.test',
  nama: 'Viewer Test',
  peran: 'viewer',
};

describe('integration lokal (PGlite) — alur penuh backend', () => {
  let db: PGlite;
  let server: PGLiteSocketServer;
  let scriptSql: ReturnType<typeof postgres>;
  let userIds: SessionUser[] = [];
  let planId = '';
  let gate1Id = '';

  beforeAll(async () => {
    const port = await freePort();
    db = await PGlite.create();
    server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 10 });
    await server.start();
    const url = `postgresql://postgres@127.0.0.1:${port}/postgres`;
    process.env.DATABASE_URL = url;
    process.env.DIRECT_URL = url;
    process.env.DB_POOL_MAX = '1';
    process.env.NEXT_PUBLIC_SUPABASE_URL = '';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '';
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    process.env.DEMO_PASSWORD = '';
    process.env.DEMO_MODE = 'true';

    scriptSql = postgres(url, { prepare: false, max: 1 });
    await runMigrations(scriptSql);
    await resetDatabase(scriptSql);
    for (const user of [OWNER, ADMIN, VIEWER]) {
      await scriptSql`
        INSERT INTO users (id, email, nama, peran)
        VALUES (${user.id}, ${user.email}, ${user.nama}, ${user.peran})
        ON CONFLICT (id) DO NOTHING
      `;
    }
    userIds = [OWNER, ADMIN, VIEWER];
    expect(userIds).toHaveLength(3);
  }, 120_000);

  afterAll(async () => {
    await closeSql();
    await scriptSql?.end({ timeout: 5 });
    await server?.stop();
    await db?.close();
  });

  it('service baca katalog, simulator pricing, dan query audit/outbox', async () => {
    const brand = await getBrand(OWNER);
    expect(brand.id).toBe(SEED_BRAND.id);
    const cities = await getCities(VIEWER);
    expect(cities).toHaveLength(4);
    expect(cities[0].is_origin).toBe(true);
    const products = await getProducts(ADMIN);
    expect(products).toHaveLength(3);
    expect(products[0].documents).toHaveLength(5);
    const resellers = await getResellers(VIEWER);
    expect(resellers).toHaveLength(12);

    const surabaya = SEED_CITIES.find((c) => c.nama_kota === 'Surabaya')!;
    const pricing = await simulatePricing(OWNER, {
      product_id: SEED_PRODUCTS[0].id,
      city_id: surabaya.id,
    });
    expect(pricing.landed_cost).toBe(30103);
    expect(pricing.meets_target).toBe(true);

    const readinessResult = await auditReadinessService(SEED_PRODUCTS[0].id, surabaya.id, {
      asOf: '2027-01-01',
    });
    expect(readinessResult.lolos).toBe(true);

    const activeRates = await getActiveRates({ originCityId: SEED_CITIES[0].id });
    expect(activeRates).toHaveLength(3);

    const audit = await listAuditLogs(getSql(), undefined);
    expect(Array.isArray(audit)).toBe(true);
    const outbox = await listOutboxMessages(undefined, VIEWER);
    expect(Array.isArray(outbox)).toBe(true);
  }, 30_000);

  it('alur rencana → tiga gerbang → guard → audit', async () => {
    const prepared = await preparePlan({
      brandId: SEED_BRAND.id,
      createdBy: OWNER.id,
      goal: 'Ekspansi 3 kota',
    });
    planId = prepared.planId;
    gate1Id = prepared.gate1Id;
    expect(prepared.version).toBe(1);
    const detail = await getPlanDetail(planId, OWNER);
    expect(detail.artifacts.readiness_audits).toHaveLength(9);
    expect(detail.artifacts.pricing_scenarios).toHaveLength(9);
    expect(detail.artifacts.city_scores).toHaveLength(3);
    expect(detail.approvals).toHaveLength(1);
    expect((await listPlans(VIEWER)).length).toBe(1);

    await expect(
      createGate({ planId, gate: 2, payload: {}, actor: ADMIN }),
    ).rejects.toMatchObject({ code: 'GATE_OUT_OF_ORDER' });
    await expect(
      approveGate({ gateId: gate1Id, actor: ADMIN }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      approveGate({ gateId: gate1Id, actor: VIEWER }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      approveGate({ gateId: gate1Id, actor: OWNER }),
    ).resolves.toMatchObject({ status: 'approved' });
    await expect(
      approveGate({ gateId: gate1Id, actor: OWNER }),
    ).rejects.toMatchObject({ code: 'APPROVAL_NOT_PENDING' });

    const gate2 = await createGate({
      planId,
      gate: 2,
      payload: { documents: [], localizations: [] },
      actor: ADMIN,
    });
    await approveGate({ gateId: gate2.gateId, actor: OWNER, comment: 'OK 2' });

    const allocation = await prepareResellerAllocation({ planId, actor: OWNER });
    expect(allocation.scores).toHaveLength(12);
    expect(allocation.terms.length).toBeGreaterThan(0);
    expect(allocation.allocations.length).toBeGreaterThan(0);
    expect(allocation.cashNeededTotal).toBeGreaterThan(0);

    const gate3 = await createGate({
      planId,
      gate: 3,
      payload: { reseller_terms: allocation.terms },
      actor: ADMIN,
    });
    await approveGate({ gateId: gate3.gateId, actor: OWNER, comment: 'OK 3' });
    await scriptSql.begin(async (tx) => {
      await assertPlanExecutable(planId, tx);
    });
    expect(await listApprovalsForPlan(planId)).toHaveLength(3);
    expect((await listAuditLogs(getSql(), planId)).length).toBeGreaterThan(0);

    // reject flow + revokeGates + hash mismatch
    const second = await preparePlan({ brandId: SEED_BRAND.id, createdBy: OWNER.id });
    await expect(
      approveGate({ gateId: second.gate1Id, actor: OWNER }),
    ).resolves.toMatchObject({ status: 'approved' });
    const revoked = await revokeGates({ planId: second.planId, reason: 'uji', actor: ADMIN });
    expect(revoked.revokedIds.length).toBe(1);
    const third = await preparePlan({ brandId: SEED_BRAND.id, createdBy: OWNER.id });
    await expect(
      rejectGate({ gateId: third.gate1Id, actor: OWNER, comment: 'ditolak' }),
    ).resolves.toMatchObject({ status: 'rejected' });
    expect((await getPlanDetail(third.planId, OWNER)).plan.status).toBe('rejected');
  }, 120_000);

  it('eksekusi idempoten, sell-through, outbox, dan freight surge', async () => {
    const execution = await executePlan({ planId, actor: OWNER });
    expect(execution.status).toBe('locked');
    expect(execution.allocations.length).toBeGreaterThan(0);
    expect(execution.outboxCount).toBeGreaterThan(0);
    expect(execution.sellThroughCount).toBeGreaterThan(0);
    expect(execution.kits).toHaveLength(3);
    // Storage Supabase dinonaktifkan di test lokal → kit ditandai failed (retryable).
    expect(execution.kits.every((kit) => kit.status === 'failed')).toBe(true);

    const summary = await getSellThroughSummary(planId, OWNER);
    expect(summary.rows.length).toBe(execution.sellThroughCount);
    expect(summary.totals.unit_terjual).toBeLessThanOrEqual(summary.totals.unit_teralokasi);
    expect((await listOutboxMessages(planId, OWNER)).length).toBe(execution.outboxCount);

    const second = await executePlan({ planId, actor: OWNER });
    expect(second.outboxCount).toBe(execution.outboxCount);
    expect(second.sellThroughCount).toBe(execution.sellThroughCount);
    expect(second.allocations.map((a) => a.id).sort()).toEqual(
      execution.allocations.map((a) => a.id).sort(),
    );

    const surge = await applyFreightSurge({ planId, actor: OWNER });
    expect(surge.oldPlanId).toBe(planId);
    expect(surge.newPlanId).not.toBe(planId);
    expect(surge.newVersion).toBe(4);
    expect(surge.rateVersion).toBe(2);
    expect(surge.recommendation).toBe('price_adjust');
    expect(surge.gate1.status).toBe('pending');
    expect(surge.revokedApprovalIds.length).toBe(3);
    expect(surge.releasedAllocationIds.length).toBeGreaterThan(0);
    expect(surge.supersededKitIds.length).toBe(1);
    expect(surge.supersededOutboxIds.length).toBeGreaterThan(0);

    const oldDetail = await getPlanDetail(planId, OWNER);
    expect(oldDetail.plan.status).toBe('superseded');
    const newDetail = await getPlanDetail(surge.newPlanId, OWNER);
    expect(newDetail.plan.status).toBe('awaiting_approval');
    expect(newDetail.plan.supersedes_plan_id).toBe(planId);
    expect(newDetail.approvals).toHaveLength(1);

    const reset1 = await resetDatabase(scriptSql);
    const reset2 = await resetDatabase(scriptSql);
    expect(reset1.products).toBe(3);
    expect(reset2.products).toBe(3);
    expect(reset2.resellers).toBe(12);
  }, 120_000);
});
