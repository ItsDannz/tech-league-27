import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db/client';
import { handleRouteError, jsonError, jsonOk } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    if (!process.env.DATABASE_URL) {
      return jsonError(
        'INTERNAL_ERROR',
        'DATABASE_URL belum dikonfigurasi.',
        undefined,
        undefined,
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    const sql = getSql();
    await sql`select 1 as health`;
    return jsonOk({ status: 'ok', db: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return handleRouteError(error);
  }
}
