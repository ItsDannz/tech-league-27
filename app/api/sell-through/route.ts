import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { getSellThroughSummary } from '@/lib/sellthrough/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { parseQuery } from '@/lib/validation/schemas';
import { sellThroughQuerySchema } from '@/lib/validation/reads';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireUser();
    const url = new URL(request.url);
    const query = parseQuery(url, sellThroughQuerySchema);
    return jsonOk(await getSellThroughSummary(query.plan_id, actor));
  } catch (error) {
    return handleRouteError(error);
  }
}
