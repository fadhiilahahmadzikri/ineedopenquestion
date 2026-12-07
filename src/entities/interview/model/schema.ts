import { z } from 'zod';

export const qidSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, 'Question id must use lowercase letters, digits, and underscores.');

export const branchSchema = z.strictObject({
  label: z.string().min(1).max(60),
  keywords: z.array(z.string().min(1)).max(30).optional(),
  next: qidSchema,
});

const baseQuestionFields = {
  id: qidSchema,
  prompt: z.string().min(1).max(300),
  helper: z.string().max(200).optional(),
};

export const openQuestionSchema = z.strictObject({
  ...baseQuestionFields,
  type: z.literal('open'),
  next: qidSchema,
  optional: z.boolean().optional(),
  maxAnswerSeconds: z.number().int().min(10).max(300).optional(),
});

export const binaryQuestionSchema = z.strictObject({
  ...baseQuestionFields,
  type: z.literal('binary'),
  positive: branchSchema,
  negative: branchSchema,
});

export const endQuestionSchema = z.strictObject({
  id: qidSchema,
  type: z.literal('end'),
  title: z.string().min(1).max(120),
  message: z.string().min(1).max(500),
});

export const questionSchema = z.discriminatedUnion('type', [
  openQuestionSchema,
  binaryQuestionSchema,
  endQuestionSchema,
]);

export const interviewSchema = z.strictObject({
  $schema: z.string().optional(),
  schemaVersion: z.literal(1),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(1).max(120),
  description: z.string().max(300).optional(),
  locale: z.enum(['id-ID', 'en-US']),
  estimatedMinutes: z.number().int().positive().max(120).optional(),
  settings: z.strictObject({
    review: z.strictObject({
      perAnswerConfirm: z.boolean().default(true),
      finalReview: z.boolean().default(true),
    }),
    maxAnswerSeconds: z.number().int().min(10).max(300).default(90),
    retentionDays: z.number().int().min(1).max(3650).default(365),
    consent: z.strictObject({
      version: z.string().min(1),
      title: z.string().min(1),
      body: z.string().min(1),
    }),
  }),
  start: qidSchema,
  questions: z.array(questionSchema).min(2),
});

export type Branch = z.infer<typeof branchSchema>;
export type OpenQuestion = z.infer<typeof openQuestionSchema>;
export type BinaryQuestion = z.infer<typeof binaryQuestionSchema>;
export type EndQuestion = z.infer<typeof endQuestionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type InterviewDefinition = z.infer<typeof interviewSchema>;
export type SupportedInterviewLocale = InterviewDefinition['locale'];
