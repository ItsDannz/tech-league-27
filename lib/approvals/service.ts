import type { ISql } from 'postgres';
import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import { writeAuditLog } from '@/lib/audit/log';
import type { SessionUser, Peran } from '@/lib/auth/session';
import { computeGateSnapshotHash, parseJsonValue, type GateNumber } from './snapshot';

type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revoked' | 'superseded';

interface PlanRow {
  id: string;
  brand_id: string;
  created_by: string;
  versi: number;
  supersedes_plan_id: string | null;
  status: 'draft' | 'awaiting_approval' | 'locked' | 'superseded' | 'rejected';
  urutan_kota: unknown;
  strategi_rekomendasi: unknown;
  alasan_rekomendasi: string | null;
  dibuat_pada: string;
  dikunci_pada: string | null;
  digantikan_pada: string | null;
  alasan_penggantian: string | null;
}

export interface ApprovalDto {
  id: string;
  plan_id: string;
  gerbang: GateNumber;
  versi_kejadian: number;
  status: ApprovalStatus;
  snapshot_hash: string;
  isi_persetujuan: Record<string, unknown>;
  dibuat_pada: string;
  diputuskan_pada: string | null;
  diputuskan_oleh: string | null;
  komentar_keputusan: string | null;
  alasan_pencabutan: string | null;
}

interface ApprovalDecisionInput {
  gateId: string;
  actor: SessionUser;
  comment?: string;
}

export interface GateDecisionResult {
  gateId: string;
  planId: string;
  gate: GateNumber;
  status: 'approved' | 'rejected';
  decidedAt: string;
  decidedBy: string;
  comment: string | null;
}

export interface CreateGateInput {
  planId: string;
  gate: 2 | 3;
  payload: Record<string, unknown>;
  actor: SessionUser;
}

export interface CreateGateResult {
  gateId: string;
  planId: string;
  gate: 2 | 3;
  version: number;
  snapshotHash: string;
  status: 'pending';
}

async function resolveActor(
  sql: ISql,
  actor: SessionUser,
  allowedRoles?: readonly Peran[],
): Promise<{ id: string; peran: Peran }> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const rows = await sql<{ id: string; peran: Peran }[]>`
    SELECT id, peran FROM users WHERE id = ${actor.id} LIMIT 1
  `;
  const user = rows[0];
  if (!user) throw new AppError('UNAUTHENTICATED', 'Aktor tidak terdaftar.');
  if (allowedRoles && !allowedRoles.includes(user.peran)) {
    throw new AppError('FORBIDDEN', 'Anda tidak memiliki akses untuk aksi ini.');
  }
  return user;
}

async function getLatestApprovalsByGate(
  sql: ISql,
  planId: string,
): Promise<Map<GateNumber, ApprovalDto>> {
  const rows = await sql<ApprovalDto[]>`
    SELECT id, plan_id, gerbang, versi_kejadian, status, snapshot_hash,
           isi_persetujuan, dibuat_pada, diputuskan_pada, diputuskan_oleh,
           komentar_keputusan, alasan_pencabutan
    FROM approvals
    WHERE plan_id = ${planId}
    ORDER BY gerbang ASC, versi_kejadian DESC
  `;
  const latest = new Map<GateNumber, ApprovalDto>();
  for (const row of rows) {
    const gate = Number(row.gerbang) as GateNumber;
    if (!latest.has(gate)) latest.set(gate, row);
  }
  return latest;
}

async function verifyChainForGate(
  sql: ISql,
  planId: string,
  targetGate: GateNumber,
): Promise<Map<GateNumber, ApprovalDto>> {
  const latest = await getLatestApprovalsByGate(sql, planId);
  let previousHash: string | null = null;
  for (let gate = 1; gate <= targetGate; gate += 1) {
    const row = latest.get(gate as GateNumber);
    if (!row) {
      throw new AppError('GATE_OUT_OF_ORDER', `Gerbang ${gate} belum dibuat.`);
    }
    const expected = computeGateSnapshotHash({
      gate: gate as GateNumber,
      payload: parseJsonValue(row.isi_persetujuan),
      previousHash,
    });
    if (expected !== row.snapshot_hash) {
      throw new AppError('SNAPSHOT_MISMATCH', `Snapshot hash Gerbang ${gate} tidak cocok.`);
    }
    if (gate < targetGate && row.status !== 'approved') {
      throw new AppError('GATE_NOT_APPROVED', `Gerbang ${gate} belum disetujui.`);
    }
    previousHash = row.snapshot_hash;
  }
  return latest;
}

export async function createGate(input: CreateGateInput): Promise<CreateGateResult> {
  if (input.gate !== 2 && input.gate !== 3) {
    throw new AppError('VALIDATION_ERROR', 'createGate hanya untuk Gerbang 2 atau 3.');
  }
  if (!input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload)) {
    throw new AppError('VALIDATION_ERROR', 'Payload gerbang harus berupa objek.');
  }

  const sql = getSql();
  return sql.begin(async (tx) => {
    await resolveActor(tx, input.actor, ['owner', 'admin']);

    const planRows = await tx<PlanRow[]>`
      SELECT * FROM launch_plans WHERE id = ${input.planId} FOR UPDATE
    `;
    const plan = planRows[0];
    if (!plan) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');
    if (plan.status === 'superseded') {
      throw new AppError('PLAN_NOT_EXECUTABLE', 'Rencana sudah digantikan versi lain.');
    }

    const latest = await getLatestApprovalsByGate(tx, input.planId);
    const previousGate = (input.gate - 1) as GateNumber;
    const previous = latest.get(previousGate);
    if (!previous || previous.status !== 'approved') {
      throw new AppError(
        'GATE_OUT_OF_ORDER',
        `Gerbang ${input.gate} hanya dapat dibuat setelah Gerbang ${previousGate} disetujui.`,
      );
    }

    const existing = latest.get(input.gate);
    if (existing && (existing.status === 'pending' || existing.status === 'approved')) {
      throw new AppError(
        'APPROVAL_NOT_PENDING',
        `Gerbang ${input.gate} sudah memiliki approval ${existing.status}.`,
      );
    }

    const versionRows = await tx<{ max_version: number | null }[]>`
      SELECT MAX(versi_kejadian)::int AS max_version
      FROM approvals
      WHERE plan_id = ${input.planId} AND gerbang = ${input.gate}
    `;
    const version = (versionRows[0]?.max_version ?? 0) + 1;
    const snapshotHash = computeGateSnapshotHash({
      gate: input.gate,
      payload: input.payload,
      previousHash: previous.snapshot_hash,
    });

    const inserted = await tx<{ id: string }[]>`
      INSERT INTO approvals (
        plan_id, gerbang, versi_kejadian, status, snapshot_hash, isi_persetujuan
      ) VALUES (
        ${input.planId}, ${input.gate}, ${version}, 'pending',
        ${snapshotHash}, ${JSON.stringify(input.payload)}::jsonb
      )
      RETURNING id
    `;
    const gateId = inserted[0].id;

    await writeAuditLog(tx, {
      aktorId: input.actor.id,
      planId: input.planId,
      entity: 'approvals',
      entityId: gateId,
      aksi: 'create_gate',
      after: { gerbang: input.gate, versi_kejadian: version, status: 'pending', snapshot_hash: snapshotHash },
    });

    return {
      gateId,
      planId: input.planId,
      gate: input.gate,
      version,
      snapshotHash,
      status: 'pending',
    };
  }) as Promise<CreateGateResult>;
}

async function decideGate(
  input: ApprovalDecisionInput,
  decision: 'approved' | 'rejected',
): Promise<GateDecisionResult> {
  const sql = getSql();
  return sql.begin(async (tx) => {
    const dbActor = await resolveActor(tx, input.actor, ['owner']);

    const rows = await tx<(ApprovalDto & { plan_status: PlanRow['status'] })[]>`
      SELECT a.id, a.plan_id, a.gerbang, a.versi_kejadian, a.status, a.snapshot_hash,
             a.isi_persetujuan, a.dibuat_pada, a.diputuskan_pada, a.diputuskan_oleh,
             a.komentar_keputusan, a.alasan_pencabutan, p.status AS plan_status
      FROM approvals a
      JOIN launch_plans p ON p.id = a.plan_id
      WHERE a.id = ${input.gateId}
      FOR UPDATE OF a
    `;
    const approval = rows[0];
    if (!approval) throw new AppError('NOT_FOUND', 'Gerbang persetujuan tidak ditemukan.');
    if (approval.status !== 'pending') {
      throw new AppError(
        'APPROVAL_NOT_PENDING',
        `Gerbang tidak berstatus pending (status saat ini: ${approval.status}).`,
      );
    }
    if (approval.plan_status === 'superseded') {
      throw new AppError('PLAN_NOT_EXECUTABLE', 'Rencana sudah digantikan versi lain.');
    }

    const gate = Number(approval.gerbang) as GateNumber;
    const latest = await verifyChainForGate(tx, approval.plan_id, gate);
    const current = latest.get(gate);
    if (!current || current.id !== approval.id) {
      throw new AppError('APPROVAL_NOT_PENDING', 'Gerbang bukan versi terbaru.');
    }

    const comment = input.comment?.trim() || null;
    const updated = await tx<{ diputuskan_pada: string }[]>`
      UPDATE approvals
      SET status = ${decision},
          diputuskan_pada = now(),
          diputuskan_oleh = ${dbActor.id},
          komentar_keputusan = ${comment}
      WHERE id = ${input.gateId} AND status = 'pending'
      RETURNING diputuskan_pada
    `;
    if (updated.length === 0) {
      throw new AppError('APPROVAL_NOT_PENDING', 'Gerbang sudah diputuskan.');
    }

    if (decision === 'rejected') {
      await tx`UPDATE launch_plans SET status = 'rejected' WHERE id = ${approval.plan_id}`;
    } else if (gate === 3) {
      await tx`
        UPDATE reseller_terms
        SET status = 'approved'
        WHERE plan_id = ${approval.plan_id} AND status = 'draft'
      `;
    }

    await writeAuditLog(tx, {
      aktorId: dbActor.id,
      planId: approval.plan_id,
      entity: 'approvals',
      entityId: approval.id,
      aksi: decision === 'approved' ? 'approve_gate' : 'reject_gate',
      before: { status: approval.status },
      after: { status: decision, gerbang: gate, komentar: comment },
      bukti: comment ? { komentar: comment } : undefined,
    });

    return {
      gateId: approval.id,
      planId: approval.plan_id,
      gate,
      status: decision,
      decidedAt: updated[0].diputuskan_pada,
      decidedBy: dbActor.id,
      comment,
    };
  }) as Promise<GateDecisionResult>;
}

export async function approveGate(input: ApprovalDecisionInput): Promise<GateDecisionResult> {
  return decideGate(input, 'approved');
}

export async function rejectGate(input: ApprovalDecisionInput): Promise<GateDecisionResult> {
  return decideGate(input, 'rejected');
}

export async function revokeGates(input: {
  planId: string;
  reason: string;
  actor: SessionUser;
}): Promise<{ revokedIds: string[] }> {
  const sql = getSql();
  return sql.begin(async (tx) => {
    const dbActor = await resolveActor(tx, input.actor, ['owner', 'admin']);
    const rows = await tx<{ id: string; gerbang: number }[]>`
      UPDATE approvals
      SET status = 'revoked', alasan_pencabutan = ${input.reason}
      WHERE plan_id = ${input.planId} AND status IN ('pending', 'approved')
      RETURNING id, gerbang
    `;
    for (const row of rows) {
      await writeAuditLog(tx, {
        aktorId: dbActor.id,
        planId: input.planId,
        entity: 'approvals',
        entityId: row.id,
        aksi: 'revoke_gate',
        after: { status: 'revoked', gerbang: row.gerbang, alasan: input.reason },
      });
    }
    return { revokedIds: rows.map((row) => row.id) };
  }) as Promise<{ revokedIds: string[] }>;
}

export async function listApprovalsForPlan(planId: string): Promise<ApprovalDto[]> {
  const sql = getSql();
  const planRows = await sql<{ id: string }[]>`SELECT id FROM launch_plans WHERE id = ${planId}`;
  if (!planRows[0]) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');
  const rows = await sql<ApprovalDto[]>`
    SELECT id, plan_id, gerbang, versi_kejadian, status, snapshot_hash,
           isi_persetujuan, dibuat_pada, diputuskan_pada, diputuskan_oleh,
           komentar_keputusan, alasan_pencabutan
    FROM approvals
    WHERE plan_id = ${planId}
    ORDER BY gerbang ASC, versi_kejadian DESC
  `;
  return [...rows];
}

export async function assertPlanExecutable(planId: string, tx: ISql): Promise<void> {
  const plans = await tx<{ id: string; status: PlanRow['status'] }[]>`
    SELECT id, status FROM launch_plans WHERE id = ${planId}
  `;
  const plan = plans[0];
  if (!plan) throw new AppError('NOT_FOUND', 'Rencana tidak ditemukan.');
  if (plan.status === 'superseded') {
    throw new AppError('PLAN_NOT_EXECUTABLE', 'Rencana sudah digantikan versi lain.');
  }

  const latest = await verifyChainForGate(tx, planId, 3);
  for (const gate of [1, 2, 3] as GateNumber[]) {
    const approval = latest.get(gate);
    if (!approval || approval.status !== 'approved') {
      throw new AppError('GATE_NOT_APPROVED', `Gerbang ${gate} belum disetujui.`);
    }
  }
}

export function getApprovalSnapshotHash(
  gate: GateNumber,
  payload: unknown,
  previousHash?: string | null,
): string {
  return computeGateSnapshotHash({ gate, payload, previousHash });
}
