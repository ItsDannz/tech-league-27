import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { listApprovalsForPlan } from '@/lib/approvals/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { uuidSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    await requireUser();
    const { id } = await context.params;
    const planId = uuidSchema.parse(id);
    return jsonOk(await listApprovalsForPlan(planId));
  } catch (error) {
    return handleRouteError(error);
  }
}
