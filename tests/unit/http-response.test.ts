import { describe, expect, it, vi } from 'vitest';
import { z, ZodError } from 'zod';
import {
  AppError,
  ERROR_STATUS,
  handleRouteError,
  jsonError,
  jsonOk,
} from '@/lib/http/response';
import { parseJsonBody, parseQuery, uuidSchema } from '@/lib/validation/schemas';
import { parseServerEnv } from '@/lib/validation/env';
import { loginBodySchema } from '@/lib/validation/auth';
import { pricingSimulateSchema } from '@/lib/validation/pricing';
import { freightSurgeBodySchema, sellThroughQuerySchema } from '@/lib/validation/reads';

describe('http response helpers', () => {
  it('membungkus data sukses dalam envelope {data}', async () => {
    const res = jsonOk({ hello: 'dunia' });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ data: { hello: 'dunia' } });
  });

  it('mengembalikan envelope error dengan status default dan custom', async () => {
    const res = jsonError('NOT_FOUND', 'Tidak ada');
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({
      error: { code: 'NOT_FOUND', message: 'Tidak ada' },
    });

    const custom = jsonError('VALIDATION_ERROR', 'Salah', [{ path: 'x' }], 422);
    expect(custom.status).toBe(422);
    await expect(custom.json()).resolves.toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Salah', details: [{ path: 'x' }] },
    });
  });

  it('memetakan AppError, ZodError, SyntaxError, dan error tak dikenal', async () => {
    const appErrorRes = handleRouteError(new AppError('FORBIDDEN', 'Nope'));
    expect(appErrorRes.status).toBe(403);

    let zodError: ZodError | null = null;
    try {
      z.object({ a: z.string() }).parse({ a: 1 });
    } catch (error) {
      zodError = error as ZodError;
    }
    const zodRes = handleRouteError(zodError);
    expect(zodRes.status).toBe(400);
    const zodBody = (await zodRes.json()) as { error: { code: string; details: unknown[] } };
    expect(zodBody.error.code).toBe('VALIDATION_ERROR');
    expect(zodBody.error.details.length).toBeGreaterThan(0);

    const syntaxRes = handleRouteError(new SyntaxError('bad json'));
    expect(syntaxRes.status).toBe(400);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const unknownRes = handleRouteError(new Error('rahasia internal'));
    expect(unknownRes.status).toBe(500);
    const unknownBody = (await unknownRes.json()) as { error: { message: string } };
    expect(unknownBody.error.message).not.toContain('rahasia internal');
    errorSpy.mockRestore();
  });

  it('menyediakan peta status untuk seluruh kode error kontrak', () => {
    expect(Object.keys(ERROR_STATUS)).toEqual(
      expect.arrayContaining([
        'VALIDATION_ERROR',
        'UNAUTHENTICATED',
        'FORBIDDEN',
        'NOT_FOUND',
        'GATE_OUT_OF_ORDER',
        'APPROVAL_NOT_PENDING',
        'SNAPSHOT_MISMATCH',
        'GATE_NOT_APPROVED',
        'PLAN_NOT_EXECUTABLE',
        'INSUFFICIENT_STOCK',
        'SCENARIO_NOT_APPLICABLE',
        'INTERNAL_ERROR',
      ]),
    );
  });

  it('memvalidasi body JSON dan query dengan Zod', async () => {
    const good = new Request('http://localhost/x', {
      method: 'POST',
      body: JSON.stringify({ email: 'Demo@Example.test', password: 'abc' }),
    });
    await expect(parseJsonBody(good, loginBodySchema)).resolves.toEqual({
      email: 'demo@example.test',
      password: 'abc',
    });

    const badJson = new Request('http://localhost/x', { method: 'POST', body: 'bukan json' });
    await expect(parseJsonBody(badJson, loginBodySchema)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    const badSchema = new Request('http://localhost/x', {
      method: 'POST',
      body: JSON.stringify({ email: 'salah', password: '' }),
    });
    await expect(parseJsonBody(badSchema, loginBodySchema)).rejects.toThrow();

    const url = new URL('http://localhost/api/outbox?plan_id=30000000-0000-4000-8000-000000000001');
    expect(parseQuery(url, z.object({ plan_id: uuidSchema })).plan_id).toBe(
      '30000000-0000-4000-8000-000000000001',
    );
  });
});

describe('skema validasi', () => {
  it('menolak env yang belum lengkap dan menerima env valid', () => {
    const valid = parseServerEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'https://contoh.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon',
      SUPABASE_SERVICE_ROLE_KEY: 'service',
      DATABASE_URL: 'postgres://localhost/db',
      DIRECT_URL: 'postgres://localhost/db',
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      DEMO_MODE: 'true',
    });
    expect(valid.NODE_ENV).toBe('development');
    expect(() => parseServerEnv({})).toThrow();
  });

  it('memvalidasi payload pricing, skenario, dan query', () => {
    const productId = '40000000-0000-4000-8000-000000000001';
    const cityId = '30000000-0000-4000-8000-000000000002';
    expect(
      pricingSimulateSchema.parse({ product_id: productId, city_id: cityId, hpp: 1000 }),
    ).toMatchObject({ hpp: 1000 });
    expect(() =>
      pricingSimulateSchema.parse({ product_id: productId, city_id: cityId, extra: 1 }),
    ).toThrow();
    expect(freightSurgeBodySchema.parse({ increasePct: 35 })).toEqual({ increasePct: 35 });
    expect(() => freightSurgeBodySchema.parse({ increasePct: 101 })).toThrow();
    expect(sellThroughQuerySchema.parse({ plan_id: productId }).plan_id).toBe(productId);
  });
});
