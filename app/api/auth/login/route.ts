import { NextResponse } from 'next/server';
import { loginWithPassword } from '@/lib/auth/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { parseJsonBody } from '@/lib/validation/schemas';
import { loginBodySchema } from '@/lib/validation/auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const { email, password } = await parseJsonBody(request, loginBodySchema);
    const user = await loginWithPassword(email, password);
    return jsonOk({ user });
  } catch (error) {
    return handleRouteError(error);
  }
}
