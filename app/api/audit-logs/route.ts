import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { listAuditLogs } from '@/lib/audit/log';
import { getSql } from '@/lib/db/client';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { parseQuery } from '@/lib/validation/schemas';
import { auditLogsQuerySchema } from '@/lib/validation/plans';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireUser();
    const url = new URL(request.url);
    const query = parseQuery(url, auditLogsQuerySchema);
    return jsonOk(await listAuditLogs(getSql(), query.plan_id));
  } catch (error) {
    return handleRouteError(error);
  }
}
