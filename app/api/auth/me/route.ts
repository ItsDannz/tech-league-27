import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const user = await getCurrentUser();
    return jsonOk(user);
  } catch (error) {
    return handleRouteError(error);
  }
}
