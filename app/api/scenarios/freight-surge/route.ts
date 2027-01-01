import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guard';
import { applyFreightSurge } from '@/lib/scenario/freight-surge';
import { handleRouteError, jsonOk } from '@/lib/http/response';
import { AppError } from '@/lib/http/response';
import { freightSurgeBodySchema } from '@/lib/validation/reads';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const actor = await requireRole(['owner', 'admin']);
    const text = await request.text();
    let raw: unknown = {};
    if (text.trim().length > 0) {
      try {
        raw = JSON.parse(text);
      } catch {
        throw new AppError('VALIDATION_ERROR', 'Body JSON tidak valid.');
      }
    }
    const body = freightSurgeBodySchema.parse(raw);
    const result = await applyFreightSurge({
      planId: body.planId,
      cityId: body.cityId,
      increasePct: body.increasePct,
      actor,
    });
    return jsonOk(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
