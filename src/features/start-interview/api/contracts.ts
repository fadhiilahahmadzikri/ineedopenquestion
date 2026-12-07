import { z } from 'zod';

export const startSessionRequestSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  consent: z.strictObject({
    version: z.string().min(1),
  }),
  capability: z.record(z.string(), z.unknown()).default({}),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const startSessionResponseSchema = z.strictObject({
  sessionId: z.uuid(),
});

export type StartSessionRequest = z.infer<typeof startSessionRequestSchema>;
export type StartSessionResponse = z.infer<typeof startSessionResponseSchema>;
