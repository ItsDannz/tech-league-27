import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { getPlanDetail } from '@/lib/plans/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { uuidSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const actor = await requireUser();
    const { id } = await context.params;
    const planId = uuidSchema.parse(id);
    return jsonOk(await getPlanDetail(planId, actor));
  } catch (error) {
    return handleRouteError(error);
  }
}
