import { z } from 'zod';

export const backupReportPayloadSchema = z.object({
  runId: z.string().trim().min(1).max(120),
  status: z.enum(['success', 'failed']),
  stage: z.string().trim().min(1).max(60),
  error: z.string().max(2000).nullable().optional(),
  warnings: z.string().max(4000).nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  sha256: z.string().max(128).nullable().optional(),
  dbSizeBytes: z.number().int().nonnegative().nullable().optional(),
  dumpBytes: z.number().int().nonnegative().nullable().optional(),
  encryptedBytes: z.number().int().nonnegative().nullable().optional(),
  driveBackupBytes: z.number().int().nonnegative().nullable().optional(),
  driveFreeBytes: z.number().int().nonnegative().nullable().optional(),
  drill: z
    .object({
      passed: z.boolean().nullable().optional(),
    })
    .nullable()
    .optional(),
  runUrl: z.string().max(500).nullable().optional(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime(),
  durationSeconds: z.number().int().nonnegative().default(0),
});
