import { z } from 'zod';
import { uuidSchema } from './schemas';

export const outboxQuerySchema = z
  .object({
    plan_id: uuidSchema.optional(),
  })
  .strict();

export const sellThroughQuerySchema = z
  .object({
    plan_id: uuidSchema,
  })
  .strict();

export const freightSurgeBodySchema = z
  .object({
    planId: uuidSchema.optional(),
    cityId: uuidSchema.optional(),
    increasePct: z.number().int().min(1).max(100).optional(),
  })
  .strict();
