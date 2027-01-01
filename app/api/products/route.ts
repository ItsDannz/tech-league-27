import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { getProducts } from '@/lib/catalog/service';
import { handleRouteError, jsonOk } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const actor = await requireUser();
    return jsonOk(await getProducts(actor));
  } catch (error) {
    return handleRouteError(error);
  }
}
