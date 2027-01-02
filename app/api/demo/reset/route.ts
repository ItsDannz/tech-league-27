import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guard';
import { getSql } from '@/lib/db/client';
import { resetDatabase } from '@/db/seed/seed-core';
import { handleRouteError, jsonOk } from '@/lib/http/response';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(): Promise<NextResponse> {
  try {
    await requireRole(['owner', 'admin']);
    const summary = await resetDatabase(getSql());
    return jsonOk({
      ok: true,
      seeded: {
        brand: summary.brand,
        products: summary.products,
        cities: summary.cities,
        resellers: summary.resellers,
        users: summary.users,
        product_documents: summary.productDocuments,
        knowledge_sources: summary.knowledgeSources,
        city_requirements: summary.cityRequirements,
        logistics_rates: summary.logisticsRates,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
