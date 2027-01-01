import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import type { SessionUser } from '@/lib/auth/session';

export interface OutboxMessageDto {
  id: string;
  plan_id: string;
  reseller_id: string;
  kanal: string;
  penerima_mock: string;
  subjek: string;
  isi_pesan: string;
  status: 'queued' | 'sent_mock' | 'superseded';
  dibuat_pada: string;
  dikirim_pada: string | null;
}

export async function listOutboxMessages(
  planId: string | undefined,
  actor: SessionUser,
): Promise<OutboxMessageDto[]> {
  if (!actor?.id) throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  const sql = getSql();
  const rows = planId
    ? await sql<OutboxMessageDto[]>`
        SELECT id, plan_id, reseller_id, kanal, penerima_mock, subjek, isi_pesan,
               status, dibuat_pada, dikirim_pada
        FROM outbox_messages
        WHERE plan_id = ${planId}
        ORDER BY dibuat_pada DESC, id DESC
      `
    : await sql<OutboxMessageDto[]>`
        SELECT id, plan_id, reseller_id, kanal, penerima_mock, subjek, isi_pesan,
               status, dibuat_pada, dikirim_pada
        FROM outbox_messages
        ORDER BY dibuat_pada DESC, id DESC
        LIMIT 500
      `;
  return [...rows];
}
