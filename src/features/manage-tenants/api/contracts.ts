import { z } from 'zod';

export const updateWorkspaceStatusSchema = z.strictObject({
  status: z.enum(['active', 'suspended']),
  reason: z.string().trim().max(300).optional(),
});
