import { NextResponse } from 'next/server';
import { logoutCurrentSession } from '@/lib/auth/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

export async function POST(): Promise<NextResponse> {
  try {
    await logoutCurrentSession();
    return jsonOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
