import { z } from 'zod';
import {
  FLOWCHART_SIMULATION_CONFIG,
  OPEN_INPUT_MODE_VALUES,
  PROMPT_MEDIA_KINDS,
  PROMPT_MEDIA_LIMITS,
  PROMPT_MEDIA_ORIENTATIONS,
  type OpenInputMode,
  type PromptMediaConfig,
} from '@/shared/config';

export const INTERVIEW_SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const INTERVIEW_QID_REGEX = /^[a-z][a-z0-9_]*$/;
export const QUESTION_NODE_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const FLOWCHART_NODE_SHAPES = ['rectangle', 'diamond', 'pill'] as const;
export const flowchartNodeShapeSchema = z.enum(FLOWCHART_NODE_SHAPES);
export type FlowchartNodeShape = z.infer<typeof flowchartNodeShapeSchema>;

/**
 * Canonical DB-aligned + anti-bloat bounds for interview definitions (SSOT).
 * Postgres columns use text/jsonb without tight 300-char limits (with slug CHECK matching INTERVIEW_SLUG_REGEX);
 * these bounds guard against bloated payloads while keeping generous headroom for researchers.
 */
export const INTERVIEW_FIELD_LIMITS = {
  SLUG_MIN: 1,
  SLUG_MAX: 100,
  TITLE_MIN: 1,
  TITLE_MAX: 200,
  DESCRIPTION_MAX: 2000,
  ESTIMATED_MINUTES_MIN: 1,
  ESTIMATED_MINUTES_MAX: 180,
  QID_MAX: 64,
  PROMPT_MIN: 1,
  PROMPT_MAX: 1000,
  HELPER_MAX: 500,
  AUDIO_URL_MAX: 1500,
  MEDIA_URL_MAX: PROMPT_MEDIA_LIMITS.URL_MAX,
  AUDIO_SRT_MAX: 25_000,
  AUDIO_CACHE_KEY_MAX: 128,
  BRANCH_LABEL_MIN: 1,
  BRANCH_LABEL_MAX: 100,
  END_TITLE_MIN: 1,
  END_TITLE_MAX: 200,
  END_MESSAGE_MIN: 1,
  END_MESSAGE_MAX: 2000,
  END_ACTION_LABEL_MAX: 60,
  OPENING_TITLE_MAX: 200,
  OPENING_MESSAGE_MAX: 2000,
  CONSENT_VERSION_MIN: 1,
  CONSENT_VERSION_MAX: 60,
  CONSENT_TITLE_MIN: 1,
  CONSENT_TITLE_MAX: 200,
  CONSENT_BODY_MIN: 1,
  CONSENT_BODY_MAX: 5000,
  MAX_ANSWER_SECONDS_MIN: 10,
  MAX_ANSWER_SECONDS_MAX: 600,
  DEFAULT_MAX_ANSWER_SECONDS: 90,
  RETENTION_DAYS_MIN: 1,
  RETENTION_DAYS_MAX: 3650,
  DEFAULT_RETENTION_DAYS: 365,
  QUESTIONS_MIN: 2,
  QUESTIONS_MAX: 100,
} as const;

export const qidSchema = z
  .string()
  .max(
    INTERVIEW_FIELD_LIMITS.QID_MAX,
    `ID pertanyaan maksimal ${INTERVIEW_FIELD_LIMITS.QID_MAX} karakter.`,
  )
  .regex(
    INTERVIEW_QID_REGEX,
    'ID pertanyaan hanya boleh huruf kecil, angka, dan garis bawah (underscore).',
  );

// Use z.object (strip unknown keys on parse) so historic published DB versions that carried legacy keys parse safely.
export const branchSchema = z.object({
  label: z
    .string()
    .min(INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MIN, 'Label pilihan wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX,
      `Label pilihan maksimal ${INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX} karakter.`,
    ),
  next: qidSchema,
});

export const promptAudioSrtMetaSchema = z.strictObject({
  etag: z.string().max(256).nullable().optional(),
  lastModified: z.string().max(128).nullable().optional(),
  contentLength: z.number().int().nonnegative().nullable().optional(),
  checkedAt: z.string().max(64).optional(),
});

export const promptMediaKindSchema = z.enum(PROMPT_MEDIA_KINDS);
export const promptMediaOrientationSchema = z.enum(PROMPT_MEDIA_ORIENTATIONS);
export const promptMediaSchema = z.strictObject({
  url: z
    .string()
    .trim()
    .url('URL media harus berupa tautan yang valid.')
    .max(
      INTERVIEW_FIELD_LIMITS.MEDIA_URL_MAX,
      `URL media maksimal ${INTERVIEW_FIELD_LIMITS.MEDIA_URL_MAX} karakter.`,
    ),
  kind: promptMediaKindSchema.optional(),
  orientation: promptMediaOrientationSchema.optional(),
  autoRotate: z.boolean().optional(),
  autoPlayAfterAudio: z.boolean().optional(),
  postMediaAudioUrl: z
    .string()
    .trim()
    .url('URL audio penutup media harus berupa tautan yang valid.')
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX,
      `URL audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX} karakter.`,
    )
    .optional(),
  postMediaAudioSrt: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX,
      `SRT audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX} karakter.`,
    )
    .optional(),
  postMediaAudioCacheKey: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX,
      `Kunci cache audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX} karakter.`,
    )
    .optional(),
  postMediaAudioSrtSourceUrl: z.string().max(INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX).optional(),
  postMediaAudioSrtAudioSha256: z.string().max(128).optional(),
  postMediaAudioSrtMeta: promptAudioSrtMetaSchema.optional(),
  revealQuestionAfterMedia: z.boolean().optional(),
});

const baseQuestionFields = {
  id: qidSchema,
  prompt: z
    .string()
    .min(INTERVIEW_FIELD_LIMITS.PROMPT_MIN, 'Teks pertanyaan wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.PROMPT_MAX,
      `Teks pertanyaan maksimal ${INTERVIEW_FIELD_LIMITS.PROMPT_MAX} karakter.`,
    ),
  helper: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.HELPER_MAX,
      `Teks bantuan maksimal ${INTERVIEW_FIELD_LIMITS.HELPER_MAX} karakter.`,
    )
    .optional(),
  promptAudioUrl: z
    .string()
    .url('URL audio harus berupa tautan yang valid.')
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX,
      `URL audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX} karakter.`,
    )
    .optional(),
  promptAudioSrt: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX,
      `SRT audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX} karakter.`,
    )
    .optional(),
  promptAudioCacheKey: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX,
      `Kunci cache audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX} karakter.`,
    )
    .optional(),
  promptAudioSrtSourceUrl: z
    .string()
    .max(INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX)
    .optional(),
  promptAudioSrtAudioSha256: z.string().max(128).optional(),
  promptAudioSrtMeta: promptAudioSrtMetaSchema.optional(),
  disabled: z.boolean().optional(),
  nodeColor: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna node harus format hex #RRGGBB.')
    .optional(),
  nodeShape: flowchartNodeShapeSchema.optional(),
  promptMedia: promptMediaSchema.optional(),
};

export const openQuestionSchema = z.strictObject({
  ...baseQuestionFields,
  type: z.literal('open'),
  next: qidSchema,
  optional: z.boolean().optional(),
  skepticismEnabled: z.boolean().optional(),
  maxAnswerSeconds: z
    .number()
    .int('Durasi jawaban harus bilangan bulat.')
    .min(
      INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN,
      `Durasi jawaban minimal ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN} detik.`,
    )
    .max(
      INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX,
      `Durasi jawaban maksimal ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX} detik.`,
    )
    .optional(),
});

export const binaryQuestionSchema = z.strictObject({
  ...baseQuestionFields,
  type: z.literal('binary'),
  positive: branchSchema,
  negative: branchSchema,
});

export const openingGreetingSchema = z.strictObject({
  enabled: z.boolean().default(false),
  title: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.OPENING_TITLE_MAX,
      `Judul sambutan maksimal ${INTERVIEW_FIELD_LIMITS.OPENING_TITLE_MAX} karakter.`,
    )
    .optional(),
  message: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.OPENING_MESSAGE_MAX,
      `Naskah sambutan maksimal ${INTERVIEW_FIELD_LIMITS.OPENING_MESSAGE_MAX} karakter.`,
    )
    .optional(),
  promptAudioUrl: baseQuestionFields.promptAudioUrl,
  promptAudioSrt: baseQuestionFields.promptAudioSrt,
  promptAudioCacheKey: baseQuestionFields.promptAudioCacheKey,
  promptAudioSrtSourceUrl: baseQuestionFields.promptAudioSrtSourceUrl,
  promptAudioSrtAudioSha256: baseQuestionFields.promptAudioSrtAudioSha256,
  promptAudioSrtMeta: baseQuestionFields.promptAudioSrtMeta,
});

export const endQuestionSchema = z.strictObject({
  id: qidSchema,
  type: z.literal('end'),
  title: z
    .string()
    .min(INTERVIEW_FIELD_LIMITS.END_TITLE_MIN, 'Judul layar penutup wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.END_TITLE_MAX,
      `Judul layar penutup maksimal ${INTERVIEW_FIELD_LIMITS.END_TITLE_MAX} karakter.`,
    ),
  message: z
    .string()
    .min(INTERVIEW_FIELD_LIMITS.END_MESSAGE_MIN, 'Pesan layar penutup wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.END_MESSAGE_MAX,
      `Pesan layar penutup maksimal ${INTERVIEW_FIELD_LIMITS.END_MESSAGE_MAX} karakter.`,
    ),
  promptAudioUrl: baseQuestionFields.promptAudioUrl,
  promptAudioSrt: baseQuestionFields.promptAudioSrt,
  promptAudioCacheKey: baseQuestionFields.promptAudioCacheKey,
  promptAudioSrtSourceUrl: baseQuestionFields.promptAudioSrtSourceUrl,
  promptAudioSrtAudioSha256: baseQuestionFields.promptAudioSrtAudioSha256,
  promptAudioSrtMeta: baseQuestionFields.promptAudioSrtMeta,
  actionLabel: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.END_ACTION_LABEL_MAX,
      `Label tombol penutup maksimal ${INTERVIEW_FIELD_LIMITS.END_ACTION_LABEL_MAX} karakter.`,
    )
    .optional(),
  actionUrl: z
    .string()
    .url('URL aksi penutup harus berupa tautan yang valid.')
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX,
      `URL aksi penutup maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX} karakter.`,
    )
    .optional(),
});

export const questionSchema = z.discriminatedUnion('type', [
  openQuestionSchema,
  binaryQuestionSchema,
  endQuestionSchema,
]);

export const selfieModeSchema = z.enum(['disabled', 'optional', 'required']);
export const selfieAspectRatioSchema = z.enum(['1:1', '4:3', '16:9', 'custom']);

export const flowchartEdgeColorsSchema = z.strictObject({
  start: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna panah mulai harus format hex #RRGGBB.')
    .optional(),
  next: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna panah lanjut harus format hex #RRGGBB.')
    .optional(),
  positiveNext: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna cabang positif harus format hex #RRGGBB.')
    .optional(),
  negativeNext: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna cabang negatif harus format hex #RRGGBB.')
    .optional(),
  disabled: z
    .string()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna panah nonaktif harus format hex #RRGGBB.')
    .optional(),
});

export const FLOWCHART_ORIENTATIONS = ['horizontal', 'vertical'] as const;
export const FLOWCHART_ARROW_STYLES = ['orthogonal', 'curved', 'straight'] as const;
export const FLOWCHART_EDGE_PATTERNS = ['dashed', 'solid'] as const;
export const SKEPTICISM_MODES = ['off', 'global', 'per_question'] as const;
export const OPEN_ANSWER_INPUT_MODES = OPEN_INPUT_MODE_VALUES;

export const flowchartOrientationSchema = z.enum(FLOWCHART_ORIENTATIONS);
export const flowchartArrowStyleSchema = z.enum(FLOWCHART_ARROW_STYLES);
export const flowchartEdgePatternSchema = z.enum(FLOWCHART_EDGE_PATTERNS);
export const skepticismModeSchema = z.enum(SKEPTICISM_MODES);
export const openAnswerInputModeSchema = z.enum(OPEN_ANSWER_INPUT_MODES);

export const flowchartNodePointSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const flowchartSettingsSchema = z.strictObject({
  edgeColors: flowchartEdgeColorsSchema.optional(),
  orientation: flowchartOrientationSchema.optional(),
  arrowStyle: flowchartArrowStyleSchema.optional(),
  edgePattern: flowchartEdgePatternSchema.optional(),
  animateEdges: z.boolean().optional(),
  edgeHighlightWidth: z
    .number()
    .min(
      FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MIN_PX,
      `Ketebalan highlight minimal ${FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MIN_PX} px.`,
    )
    .max(
      FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MAX_PX,
      `Ketebalan highlight maksimal ${FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_MAX_PX} px.`,
    )
    .optional(),
  positions: z
    .record(z.string().min(1).max(INTERVIEW_FIELD_LIMITS.QID_MAX), flowchartNodePointSchema)
    .optional(),
});

export type FlowchartOrientation = z.infer<typeof flowchartOrientationSchema>;
export type FlowchartArrowStyle = z.infer<typeof flowchartArrowStyleSchema>;
export type FlowchartEdgePattern = z.infer<typeof flowchartEdgePatternSchema>;
export type SkepticismMode = z.infer<typeof skepticismModeSchema>;
export type OpenAnswerInputMode = OpenInputMode;
export type FlowchartNodePositions = Record<string, { x: number; y: number }>;
export type FlowchartEdgeColorKey = 'start' | 'next' | 'positiveNext' | 'negativeNext' | 'disabled';
export type FlowchartEdgeColorsConfig = z.infer<typeof flowchartEdgeColorsSchema>;

export const selfieSettingsSchema = z
  .strictObject({
    mode: selfieModeSchema.default('disabled'),
    aspectRatio: selfieAspectRatioSchema.default('1:1'),
    customAspectWidth: z.number().int().min(1).max(100).optional(),
    customAspectHeight: z.number().int().min(1).max(100).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.aspectRatio === 'custom') {
      if (!val.customAspectWidth || !val.customAspectHeight) {
        ctx.addIssue({
          code: 'custom',
          message: 'Rasio aspek kustom memerlukan nilai lebar dan tinggi (1–100).',
        });
      }
    }
  });

export type SelfieMode = z.infer<typeof selfieModeSchema>;
export type SelfieAspectRatio = z.infer<typeof selfieAspectRatioSchema>;

export interface ResolvedSelfieConfig {
  mode: SelfieMode;
  aspectRatio: SelfieAspectRatio;
  ratioValue: number;
}

export const interviewSchema = z.strictObject({
  $schema: z.string().optional(),
  schemaVersion: z.literal(1),
  slug: z
    .string()
    .min(INTERVIEW_FIELD_LIMITS.SLUG_MIN, 'Slug wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.SLUG_MAX,
      `Slug maksimal ${INTERVIEW_FIELD_LIMITS.SLUG_MAX} karakter.`,
    )
    .regex(
      INTERVIEW_SLUG_REGEX,
      'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung di tengah.',
    ),
  title: z
    .string()
    .min(INTERVIEW_FIELD_LIMITS.TITLE_MIN, 'Judul wawancara wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.TITLE_MAX,
      `Judul wawancara maksimal ${INTERVIEW_FIELD_LIMITS.TITLE_MAX} karakter.`,
    ),
  description: z
    .string()
    .max(
      INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX,
      `Deskripsi maksimal ${INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX} karakter.`,
    )
    .optional(),
  locale: z.enum(['id-ID', 'en-US']),
  estimatedMinutes: z
    .number()
    .int('Estimasi durasi harus bilangan bulat.')
    .min(
      INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN,
      `Estimasi durasi minimal ${INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN} menit.`,
    )
    .max(
      INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX,
      `Estimasi durasi maksimal ${INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX} menit.`,
    )
    .optional(),
  settings: z.strictObject({
    review: z.strictObject({
      perAnswerConfirm: z.boolean().default(true),
      finalReview: z.boolean().default(true),
      skepticismMode: skepticismModeSchema.optional(),
      openInputMode: openAnswerInputModeSchema.optional(),
    }),
    collectRespondentName: z.boolean().optional(),
    collectRespondentAge: z.boolean().optional(),
    opening: openingGreetingSchema.optional(),
    selfie: selfieSettingsSchema.optional(),
    flowchart: flowchartSettingsSchema.optional(),
    maxAnswerSeconds: z
      .number()
      .int('Durasi rekaman harus bilangan bulat.')
      .min(
        INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN,
        `Durasi rekaman minimal ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN} detik.`,
      )
      .max(
        INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX,
        `Durasi rekaman maksimal ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX} detik.`,
      )
      .default(INTERVIEW_FIELD_LIMITS.DEFAULT_MAX_ANSWER_SECONDS),
    retentionDays: z
      .number()
      .int('Masa simpan harus bilangan bulat.')
      .min(
        INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN,
        `Masa simpan minimal ${INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN} hari.`,
      )
      .max(
        INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX,
        `Masa simpan maksimal ${INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX} hari.`,
      )
      .default(INTERVIEW_FIELD_LIMITS.DEFAULT_RETENTION_DAYS),
    consent: z.strictObject({
      version: z
        .string()
        .min(INTERVIEW_FIELD_LIMITS.CONSENT_VERSION_MIN, 'Versi persetujuan wajib diisi.')
        .max(
          INTERVIEW_FIELD_LIMITS.CONSENT_VERSION_MAX,
          `Versi persetujuan maksimal ${INTERVIEW_FIELD_LIMITS.CONSENT_VERSION_MAX} karakter.`,
        ),
      title: z
        .string()
        .min(INTERVIEW_FIELD_LIMITS.CONSENT_TITLE_MIN, 'Judul persetujuan wajib diisi.')
        .max(
          INTERVIEW_FIELD_LIMITS.CONSENT_TITLE_MAX,
          `Judul persetujuan maksimal ${INTERVIEW_FIELD_LIMITS.CONSENT_TITLE_MAX} karakter.`,
        ),
      body: z
        .string()
        .min(INTERVIEW_FIELD_LIMITS.CONSENT_BODY_MIN, 'Isi naskah persetujuan wajib diisi.')
        .max(
          INTERVIEW_FIELD_LIMITS.CONSENT_BODY_MAX,
          `Naskah persetujuan maksimal ${INTERVIEW_FIELD_LIMITS.CONSENT_BODY_MAX} karakter.`,
        ),
    }),
  }),
  start: qidSchema,
  questions: z
    .array(questionSchema)
    .min(
      INTERVIEW_FIELD_LIMITS.QUESTIONS_MIN,
      'Minimal harus ada 1 pertanyaan dan 1 layar penutup.',
    )
    .max(
      INTERVIEW_FIELD_LIMITS.QUESTIONS_MAX,
      `Maksimal ${INTERVIEW_FIELD_LIMITS.QUESTIONS_MAX} pertanyaan per wawancara.`,
    ),
});

export type BinaryQuestion = z.infer<typeof binaryQuestionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type InterviewDefinition = z.infer<typeof interviewSchema>;
export type { PromptMediaConfig };

export function resolveSkepticismMode(
  definition: Pick<InterviewDefinition, 'settings'>,
): SkepticismMode {
  return definition.settings.review.skepticismMode ?? 'global';
}

export function resolveOpenInputMode(
  definition: Pick<InterviewDefinition, 'settings'>,
): OpenAnswerInputMode {
  return definition.settings.review.openInputMode ?? 'voice_only';
}
