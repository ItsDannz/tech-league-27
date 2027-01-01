import type { ISql } from 'postgres';

export interface AuditLogEntry {
  aktorId?: string | null;
  planId?: string | null;
  entity: string;
  entityId: string;
  aksi: string;
  before?: unknown;
  after?: unknown;
  bukti?: unknown;
}

export interface AuditLogDto {
  id: string;
  aktor_id: string | null;
  plan_id: string | null;
  entity: string;
  entity_id: string;
  aksi: string;
  nilai_sebelum: unknown;
  nilai_sesudah: unknown;
  bukti: unknown;
  waktu: string;
}

export async function writeAuditLog(sql: ISql, entry: AuditLogEntry): Promise<void> {
  const before = entry.before === undefined ? null : JSON.stringify(entry.before);
  const after = entry.after === undefined ? null : JSON.stringify(entry.after);
  const bukti = entry.bukti === undefined ? null : JSON.stringify(entry.bukti);
  await sql`
    INSERT INTO audit_logs (
      aktor_id, plan_id, entity, entity_id, aksi, nilai_sebelum, nilai_sesudah, bukti
    ) VALUES (
      ${entry.aktorId ?? null}, ${entry.planId ?? null}, ${entry.entity},
      ${entry.entityId}, ${entry.aksi}, ${before}::jsonb, ${after}::jsonb, ${bukti}::jsonb
    )
  `;
}

export async function listAuditLogs(
  sql: ISql,
  planId?: string,
): Promise<AuditLogDto[]> {
  const rows = planId
    ? await sql<AuditLogDto[]>`
        SELECT id, aktor_id, plan_id, entity, entity_id, aksi,
               nilai_sebelum, nilai_sesudah, bukti, waktu
        FROM audit_logs
        WHERE plan_id = ${planId}
        ORDER BY waktu DESC, id DESC
      `
    : await sql<AuditLogDto[]>`
        SELECT id, aktor_id, plan_id, entity, entity_id, aksi,
               nilai_sebelum, nilai_sesudah, bukti, waktu
        FROM audit_logs
        ORDER BY waktu DESC, id DESC
        LIMIT 500
      `;
  return [...rows];
}
