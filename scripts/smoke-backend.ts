import { createScriptSql, loadLocalEnvFiles } from '../db/seed/connection';
import { runMigrations } from '../db/seed/migrate';
import { resetDatabase } from '../db/seed/seed-core';
import { SEED_BRAND } from '../db/seed/data';
import { closeSql, getSql } from '../lib/db/client';
import type { SessionUser } from '../lib/auth/session';
import { preparePlan, prepareResellerAllocation, getPlanDetail } from '../lib/plans/service';
import { approveGate, createGate } from '../lib/approvals/service';
import { executePlan } from '../lib/execution/service';
import { getSellThroughSummary } from '../lib/sellthrough/service';
import { listOutboxMessages } from '../lib/outbox/service';
import { applyFreightSurge } from '../lib/scenario/freight-surge';
import { listAuditLogs } from '../lib/audit/log';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function log(step: string) {
  console.log(`[smoke] ${step}`);
}

async function smokeHttp(baseUrl: string, email: string, password: string): Promise<void> {
  log(`HTTP smoke terhadap ${baseUrl}`);
  const health = await fetch(`${baseUrl}/api/health`);
  assert(health.status === 200, `health status ${health.status}`);
  const healthBody = (await health.json()) as { data?: { status: string; db: string } };
  assert(healthBody.data?.status === 'ok', 'health body bukan ok');
  assert(healthBody.data?.db === 'ok', 'health db bukan ok');

  const unauth = await fetch(`${baseUrl}/api/brand`);
  assert(unauth.status === 401, `endpoint terproteksi tidak menolak tanpa sesi (status ${unauth.status})`);

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert(login.status === 200, `login gagal (status ${login.status})`);
  const cookies = login.headers.getSetCookie?.() ?? [];
  const cookieHeader = cookies.map((value) => value.split(';')[0]).join('; ');
  assert(cookieHeader.length > 0, 'login tidak mengembalikan cookie sesi');

  const withCookie = (path: string) =>
    fetch(`${baseUrl}${path}`, { headers: { Cookie: cookieHeader } });

  const me = await withCookie('/api/auth/me');
  assert(me.status === 200, `GET /api/auth/me status ${me.status}`);

  for (const path of ['/api/brand', '/api/cities', '/api/products', '/api/resellers', '/api/plans', '/api/audit-logs', '/api/outbox']) {
    const res = await withCookie(path);
    assert(res.status === 200, `GET ${path} status ${res.status}`);
    const body = (await res.json()) as { data?: unknown };
    assert(body.data !== undefined, `GET ${path} tidak mengembalikan data`);
  }

  if (process.env.SMOKE_HTTP_MUTATIONS === '1') {
    const reset = await fetch(`${baseUrl}/api/demo/reset`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert(reset.status === 200, `POST /api/demo/reset status ${reset.status}`);
  }
  log('HTTP smoke OK');
}

async function main(): Promise<void> {
  loadLocalEnvFiles();
  const skipHttp = process.env.SMOKE_SKIP_HTTP === '1';
  const allowFailedKits = process.env.SMOKE_ALLOW_FAILED_KITS === '1';
  const baseUrl = (process.env.SMOKE_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const email = process.env.SMOKE_EMAIL ?? 'demo-owner@example.test';
  const password = process.env.SMOKE_PASSWORD ?? process.env.DEMO_PASSWORD;

  const sql = createScriptSql();
  try {
    await runMigrations(sql);
    if (process.env.SMOKE_RESET === '1') {
      log('reset baseline demo');
      await resetDatabase(sql);
    }

    const ownerRows = await sql<SessionUser[]>`
      SELECT id, email, nama, peran FROM users WHERE peran = 'owner' ORDER BY id LIMIT 1
    `;
    const owner = ownerRows[0];
    assert(owner, 'Akun owner belum ada. Jalankan seed dengan env Supabase Auth + DEMO_PASSWORD.');

    log('preparePlan + Gerbang 1');
    const prepared = await preparePlan({
      brandId: SEED_BRAND.id,
      createdBy: owner.id,
      goal: 'Smoke test backend end-to-end',
    });
    assert(prepared.status === 'awaiting_approval', 'status plan awal bukan awaiting_approval');
    await approveGate({ gateId: prepared.gate1Id, actor: owner, comment: 'smoke: setujui Gerbang 1' });

    log('createGate 2 + approve');
    const gate2 = await createGate({
      planId: prepared.planId,
      gate: 2,
      payload: { documents: [], localizations: [{ bahasa: 'id', konten: 'Draf smoke sintetis' }] },
      actor: owner,
    });
    await approveGate({ gateId: gate2.gateId, actor: owner, comment: 'smoke: setujui Gerbang 2' });

    log('prepareResellerAllocation + Gerbang 3');
    const allocation = await prepareResellerAllocation({ planId: prepared.planId, actor: owner });
    assert(allocation.scores.length === 12, 'skor reseller bukan 12');
    assert(allocation.terms.length > 0, 'reseller_terms kosong');
    assert(allocation.allocations.length > 0, 'alokasi preview kosong');
    const gate3 = await createGate({
      planId: prepared.planId,
      gate: 3,
      payload: { reseller_terms: allocation.terms, stock_allocations: allocation.allocations },
      actor: owner,
    });
    await approveGate({ gateId: gate3.gateId, actor: owner, comment: 'smoke: setujui Gerbang 3' });

    log('executePlan + verifikasi artefak');
    const execution = await executePlan({ planId: prepared.planId, actor: owner });
    assert(execution.status === 'locked', 'status eksekusi bukan locked');
    assert(execution.allocations.length > 0, 'allocations reserved kosong');
    assert(execution.outboxCount > 0, 'outbox kosong');
    assert(execution.sellThroughCount > 0, 'sell_through kosong');
    assert(execution.kits.length === 3, `jumlah kit ${execution.kits.length}, harus 3`);
    if (!allowFailedKits) {
      assert(
        execution.kits.every((kit) => kit.status === 'generated'),
        'ada kit berstatus failed (pastikan SUPABASE_SERVICE_ROLE_KEY & storage tersedia)',
      );
    }

    const repeat = await executePlan({ planId: prepared.planId, actor: owner });
    assert(repeat.outboxCount === execution.outboxCount, 'eksekusi ulang menggandakan outbox');
    assert(repeat.sellThroughCount === execution.sellThroughCount, 'eksekusi ulang menggandakan sell_through');

    const summary = await getSellThroughSummary(prepared.planId, owner);
    assert(summary.rows.length === execution.sellThroughCount, 'rekap sell_through tidak cocok');
    assert(summary.totals.unit_terjual <= summary.totals.unit_teralokasi, 'unit terjual > teralokasi');
    const outbox = await listOutboxMessages(prepared.planId, owner);
    assert(outbox.length === execution.outboxCount, 'daftar outbox tidak cocok');
    const audit = await listAuditLogs(getSql(), prepared.planId);
    assert(audit.length > 0, 'audit log kosong');

    log('applyFreightSurge default Makassar +35%');
    const surge = await applyFreightSurge({ planId: prepared.planId, actor: owner });
    assert(surge.recommendation === 'price_adjust', `rekomendasi tidak terduga: ${surge.recommendation}`);
    assert(surge.gate1.status === 'pending', 'Gerbang 1 plan baru bukan pending');
    assert(surge.revokedApprovalIds.length === 3, 'approval lama tidak seluruhnya dicabut');
    assert(surge.releasedAllocationIds.length > 0, 'alokasi terdampak tidak dirilis');
    const oldDetail = await getPlanDetail(prepared.planId, owner);
    assert(oldDetail.plan.status === 'superseded', 'plan lama tidak superseded');

    log('service smoke OK');

    if (!skipHttp) {
      assert(password, 'SMOKE_PASSWORD/DEMO_PASSWORD wajib untuk HTTP smoke.');
      await smokeHttp(baseUrl, email, password);
    }

    if (process.env.SMOKE_RESET === '1') {
      log('reset baseline demo setelah smoke');
      await resetDatabase(sql);
    }
    log('SEMUA LULUS');
  } finally {
    await closeSql();
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error('[smoke] GAGAL:', error);
  process.exitCode = 1;
});
