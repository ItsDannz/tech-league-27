import { z } from 'zod';
import { uuidSchema } from './schemas';

export const auditLogsQuerySchema = z
  .object({
    plan_id: uuidSchema.optional(),
  })
  .strict();
