import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { simulatePricing } from '@/lib/pricing/service';
import { parseJsonBody } from '@/lib/validation/schemas';
import { pricingSimulateSchema } from '@/lib/validation/pricing';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireUser();
    const input = await parseJsonBody(request, pricingSimulateSchema);
    return jsonOk(await simulatePricing(actor, input));
  } catch (error) {
    return handleRouteError(error);
  }
}
