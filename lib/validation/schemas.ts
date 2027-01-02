import { z } from 'zod';
import { AppError, handleRouteError } from '@/lib/http/response';

export const uuidSchema = z.string().uuid();
export const emailSchema = z.string().email();
export const bpsSchema = z.number().int().min(0).max(10000);
export const rupiahSchema = z.number().int().min(0);

/**
 * Parse body JSON + validasi Zod; error dilempar sebagai AppError/ZodError
 * agar route handler cukup memanggil handleRouteError(err).
 */
export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Body JSON tidak valid.');
  }
  return schema.parse(raw);
}

export function parseQuery<T>(url: URL, schema: z.ZodType<T>): T {
  const params: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    params[key] = value;
  });
  return schema.parse(params);
}

export { handleRouteError };
