import { z } from 'zod';
import {
  INTERVIEW_FIELD_LIMITS,
  INTERVIEW_QID_REGEX,
  INTERVIEW_SLUG_REGEX,
  QUESTION_NODE_COLOR_REGEX,
  openAnswerInputModeSchema,
  promptMediaSchema,
  skepticismModeSchema,
  validateInterview,
  validateQuestionAudioUrl,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import { createZodValidationPipeline, type ExtraValidationIssue } from '@/shared/model';
import { builderDraftToDefinition, type InterviewBuilderDraft } from './builder';
import { detectInterviewImportFormat } from './import-code-format';
import { reconcilePumlToDraft } from './reconcile-puml.use-case';

const audioUrlFieldSchema = z
  .string()
  .trim()
  .superRefine((val, ctx) => {
    if (!val) return;
    if (val.length > INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX) {
      ctx.addIssue({
        code: 'custom',
        message: `URL audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX} karakter.`,
      });
      return;
    }
    const res = validateQuestionAudioUrl(val);
    if (!res.ok) {
      ctx.addIssue({
        code: 'custom',
        message: res.error.message,
      });
    }
  });

const promptMediaDraftSchema = promptMediaSchema
  .superRefine((val, ctx) => {
    const res = validateQuestionMediaUrl(val.url);
    if (!res.ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['url'],
        message: res.error.message,
      });
    }
  })
  .optional();

const srtProvenanceDraftFields = {
  promptAudioSrtSourceUrl: z.string().trim().max(INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX).optional(),
  promptAudioSrtAudioSha256: z.string().trim().max(128).optional(),
  promptAudioSrtMeta: z
    .object({
      etag: z.string().max(256).nullable().optional(),
      lastModified: z.string().max(128).nullable().optional(),
      contentLength: z.number().int().nonnegative().nullable().optional(),
      checkedAt: z.string().max(64).optional(),
    })
    .optional(),
};

const openQuestionDraftSchema = z.object({
  id: z.string().regex(INTERVIEW_QID_REGEX),
  type: z.literal('open'),
  prompt: z
    .string()
    .trim()
    .min(INTERVIEW_FIELD_LIMITS.PROMPT_MIN, 'Teks pertanyaan wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.PROMPT_MAX,
      `Teks pertanyaan maksimal ${INTERVIEW_FIELD_LIMITS.PROMPT_MAX} karakter.`,
    ),
  helper: z
    .string()
    .trim()
    .max(
      INTERVIEW_FIELD_LIMITS.HELPER_MAX,
      `Teks bantuan maksimal ${INTERVIEW_FIELD_LIMITS.HELPER_MAX} karakter.`,
    ),
  promptAudioUrl: audioUrlFieldSchema,
  promptAudioSrt: z
    .string()
    .trim()
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX,
      `SRT audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX} karakter.`,
    )
    .optional(),
  promptAudioCacheKey: z
    .string()
    .trim()
    .max(INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX)
    .optional(),
  ...srtProvenanceDraftFields,
  disabled: z.boolean().optional(),
  nodeColor: z
    .string()
    .trim()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna node harus format hex #RRGGBB.')
    .optional(),
  promptMedia: promptMediaDraftSchema,
  optional: z.boolean(),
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
    ),
  next: z.string().min(1, 'Pilih tujuan langkah berikutnya.'),
});

const binaryQuestionDraftSchema = z.object({
  id: z.string().regex(INTERVIEW_QID_REGEX),
  type: z.literal('binary'),
  prompt: z
    .string()
    .trim()
    .min(INTERVIEW_FIELD_LIMITS.PROMPT_MIN, 'Teks pertanyaan wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.PROMPT_MAX,
      `Teks pertanyaan maksimal ${INTERVIEW_FIELD_LIMITS.PROMPT_MAX} karakter.`,
    ),
  helper: z
    .string()
    .trim()
    .max(
      INTERVIEW_FIELD_LIMITS.HELPER_MAX,
      `Teks bantuan maksimal ${INTERVIEW_FIELD_LIMITS.HELPER_MAX} karakter.`,
    ),
  promptAudioUrl: audioUrlFieldSchema,
  promptAudioSrt: z
    .string()
    .trim()
    .max(
      INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX,
      `SRT audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX} karakter.`,
    )
    .optional(),
  promptAudioCacheKey: z
    .string()
    .trim()
    .max(INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX)
    .optional(),
  ...srtProvenanceDraftFields,
  disabled: z.boolean().optional(),
  nodeColor: z
    .string()
    .trim()
    .regex(QUESTION_NODE_COLOR_REGEX, 'Warna node harus format hex #RRGGBB.')
    .optional(),
  promptMedia: promptMediaDraftSchema,
  positiveLabel: z
    .string()
    .trim()
    .min(INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MIN, 'Label pilihan 1 wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX,
      `Label pilihan maksimal ${INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX} karakter.`,
    ),
  positiveNext: z.string().min(1, 'Pilih tujuan pilihan 1.'),
  negativeLabel: z
    .string()
    .trim()
    .min(INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MIN, 'Label pilihan 2 wajib diisi.')
    .max(
      INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX,
      `Label pilihan maksimal ${INTERVIEW_FIELD_LIMITS.BRANCH_LABEL_MAX} karakter.`,
    ),
  negativeNext: z.string().min(1, 'Pilih tujuan pilihan 2.'),
});

export const interviewBuilderDraftSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        if (!val) return;
        if (val.length > INTERVIEW_FIELD_LIMITS.SLUG_MAX) {
          ctx.addIssue({
            code: 'custom',
            message: `Slug maksimal ${INTERVIEW_FIELD_LIMITS.SLUG_MAX} karakter.`,
          });
        } else if (!INTERVIEW_SLUG_REGEX.test(val)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Slug hanya boleh huruf kecil, angka, dan tanda hubung di tengah.',
          });
        }
      }),
    title: z
      .string()
      .trim()
      .min(INTERVIEW_FIELD_LIMITS.TITLE_MIN, 'Judul wawancara wajib diisi.')
      .max(
        INTERVIEW_FIELD_LIMITS.TITLE_MAX,
        `Judul wawancara maksimal ${INTERVIEW_FIELD_LIMITS.TITLE_MAX} karakter.`,
      ),
    description: z
      .string()
      .trim()
      .max(
        INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX,
        `Deskripsi maksimal ${INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX} karakter.`,
      ),
    locale: z.enum(['id-ID', 'en-US']),
    durationMode: z.enum(['auto', 'manual']),
    manualMinutes: z.number(),
    collectRespondentName: z.boolean(),
    collectRespondentAge: z.boolean(),
    openingEnabled: z.boolean(),
    openingTitle: z
      .string()
      .trim()
      .max(
        INTERVIEW_FIELD_LIMITS.OPENING_TITLE_MAX,
        `Judul sambutan maksimal ${INTERVIEW_FIELD_LIMITS.OPENING_TITLE_MAX} karakter.`,
      ),
    openingMessage: z
      .string()
      .trim()
      .max(
        INTERVIEW_FIELD_LIMITS.OPENING_MESSAGE_MAX,
        `Naskah sambutan maksimal ${INTERVIEW_FIELD_LIMITS.OPENING_MESSAGE_MAX} karakter.`,
      ),
    openingAudioUrl: audioUrlFieldSchema,
    openingAudioSrt: z
      .string()
      .trim()
      .max(
        INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX,
        `SRT audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX} karakter.`,
      )
      .optional(),
    openingAudioCacheKey: z
      .string()
      .trim()
      .max(INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX)
      .optional(),
    consentVersion: z
      .string()
      .trim()
      .min(INTERVIEW_FIELD_LIMITS.CONSENT_VERSION_MIN, 'Versi persetujuan wajib diisi.')
      .max(
        INTERVIEW_FIELD_LIMITS.CONSENT_VERSION_MAX,
        `Versi persetujuan maksimal ${INTERVIEW_FIELD_LIMITS.CONSENT_VERSION_MAX} karakter.`,
      ),
    consentTitle: z
      .string()
      .trim()
      .min(INTERVIEW_FIELD_LIMITS.CONSENT_TITLE_MIN, 'Judul layar pembuka wajib diisi.')
      .max(
        INTERVIEW_FIELD_LIMITS.CONSENT_TITLE_MAX,
        `Judul layar pembuka maksimal ${INTERVIEW_FIELD_LIMITS.CONSENT_TITLE_MAX} karakter.`,
      ),
    consentBody: z
      .string()
      .trim()
      .min(INTERVIEW_FIELD_LIMITS.CONSENT_BODY_MIN, 'Teks persetujuan wajib diisi.')
      .max(
        INTERVIEW_FIELD_LIMITS.CONSENT_BODY_MAX,
        `Teks persetujuan maksimal ${INTERVIEW_FIELD_LIMITS.CONSENT_BODY_MAX} karakter.`,
      ),
    defaultMaxAnswerSeconds: z
      .number()
      .int('Batas waktu rekam harus bilangan bulat.')
      .min(
        INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN,
        `Batas rekam minimal ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN} detik.`,
      )
      .max(
        INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX,
        `Batas rekam maksimal ${INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX} detik.`,
      ),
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
      ),
    perAnswerConfirm: z.boolean(),
    finalReview: z.boolean(),
    skepticismMode: skepticismModeSchema,
    openInputMode: openAnswerInputModeSchema,
    selfieMode: z.enum(['disabled', 'optional', 'required']),
    selfieAspectRatio: z.enum(['1:1', '4:3', '16:9', 'custom']),
    selfieCustomWidth: z.number().int().min(1).max(100),
    selfieCustomHeight: z.number().int().min(1).max(100),
    startId: z.string().optional(),
    endId: z.string(),
    questions: z
      .array(z.discriminatedUnion('type', [openQuestionDraftSchema, binaryQuestionDraftSchema]))
      .min(1, 'Tambahkan minimal 1 pertanyaan.'),
    endTitle: z
      .string()
      .trim()
      .min(INTERVIEW_FIELD_LIMITS.END_TITLE_MIN, 'Judul layar penutup wajib diisi.')
      .max(
        INTERVIEW_FIELD_LIMITS.END_TITLE_MAX,
        `Judul layar penutup maksimal ${INTERVIEW_FIELD_LIMITS.END_TITLE_MAX} karakter.`,
      ),
    endMessage: z
      .string()
      .trim()
      .min(INTERVIEW_FIELD_LIMITS.END_MESSAGE_MIN, 'Pesan penutup wajib diisi.')
      .max(
        INTERVIEW_FIELD_LIMITS.END_MESSAGE_MAX,
        `Pesan penutup maksimal ${INTERVIEW_FIELD_LIMITS.END_MESSAGE_MAX} karakter.`,
      ),
    endAudioUrl: audioUrlFieldSchema,
    endAudioSrt: z
      .string()
      .trim()
      .max(
        INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX,
        `SRT audio maksimal ${INTERVIEW_FIELD_LIMITS.AUDIO_SRT_MAX} karakter.`,
      )
      .optional(),
    endAudioCacheKey: z
      .string()
      .trim()
      .max(INTERVIEW_FIELD_LIMITS.AUDIO_CACHE_KEY_MAX)
      .optional(),
    endActionLabel: z
      .string()
      .trim()
      .max(
        INTERVIEW_FIELD_LIMITS.END_ACTION_LABEL_MAX,
        `Label tombol penutup maksimal ${INTERVIEW_FIELD_LIMITS.END_ACTION_LABEL_MAX} karakter.`,
      ),
    endActionUrl: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        if (!val) return;
        const parsedUrl = z.url().safeParse(val);
        if (!parsedUrl.success) {
          ctx.addIssue({
            code: 'custom',
            message: 'URL tombol aksi penutup harus berupa tautan yang valid.',
          });
        }
      }),
  })
  .superRefine((val, ctx) => {
    if (val.openingEnabled && !val.openingMessage.trim() && !val.openingAudioUrl.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['openingMessage'],
        message: 'Isi naskah sambutan atau pasang suara pembuka saat sambutan diaktifkan.',
      });
    }
    if (val.durationMode === 'manual') {
      if (!Number.isFinite(val.manualMinutes) || !Number.isInteger(val.manualMinutes)) {
        ctx.addIssue({
          code: 'custom',
          path: ['manualMinutes'],
          message: 'Durasi manual wajib diisi bilangan bulat.',
        });
      } else if (val.manualMinutes < INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN) {
        ctx.addIssue({
          code: 'custom',
          path: ['manualMinutes'],
          message: `Durasi minimal ${INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN} menit.`,
        });
      } else if (val.manualMinutes > INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX) {
        ctx.addIssue({
          code: 'custom',
          path: ['manualMinutes'],
          message: `Durasi maksimal ${INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX} menit.`,
        });
      }
    }
  });

function formatDagIssueMessage(rule: string, message: string): string {
  switch (rule) {
    case 'V2':
      return `ID pertanyaan duplikat ditemukan (${message}).`;
    case 'V3':
      return `Tujuan alur pertanyaan tidak ditemukan (${message}).`;
    case 'V4':
      return `Terdapat alur berputar / siklus pada pertanyaan (${message}).`;
    case 'V5':
      return `Ada pertanyaan yang tidak dapat dijangkau dari pertanyaan pertama (${message}).`;
    case 'V6':
      return `Jalur pertanyaan belum mengarah ke layar penutup (${message}).`;
    case 'V9':
      return message;
    default:
      return `Alur pertanyaan perlu diperbaiki (${message}).`;
  }
}

function validateInterviewFlowInvariant(draft: InterviewBuilderDraft): ExtraValidationIssue[] {
  if (draft.startId === '') {
    return [{ path: 'questions', message: 'Titik Mulai belum dihubungkan ke pertanyaan mana pun.' }];
  }
  const res = validateInterview(builderDraftToDefinition(draft));
  if (res.ok) return [];

  return res.error
    .filter((issue) => issue.rule !== 'V1')
    .map((issue) => {
      const msg = formatDagIssueMessage(issue.rule, issue.message);
      const idxMatch = /^questions\[(\d+)\](?:\.(.+))?$/.exec(issue.path);
      if (idxMatch) {
        const idx = Number(idxMatch[1]);
        const field = idxMatch[2];
        const q = draft.questions[idx];
        if (field === 'positive.next') {
          return { path: `questions.${idx}.positiveNext`, message: msg };
        }
        if (field === 'negative.next') {
          return { path: `questions.${idx}.negativeNext`, message: msg };
        }
        if (field) {
          return { path: `questions.${idx}.${field}`, message: msg };
        }
        return {
          path: q?.type === 'binary' ? `questions.${idx}.positiveNext` : `questions.${idx}.next`,
          message: msg,
        };
      }
      return { path: 'questions', message: msg };
    });
}

/** Real-time Zod validation pipeline for Visual Interview Builder. */
export const interviewBuilderPipeline = createZodValidationPipeline<
  InterviewBuilderDraft,
  z.infer<typeof interviewBuilderDraftSchema>
>(interviewBuilderDraftSchema, validateInterviewFlowInvariant);

const jsonTextSchema = z
  .string()
  .trim()
  .min(1, 'Tempel atau pilih file JSON maupun PlantUML (.puml) terlebih dahulu.');

/** Real-time Zod validation pipeline supporting both JSON and PlantUML manual paste inputs. */
export const interviewJsonImportPipeline = createZodValidationPipeline<{ jsonText: string }>(
  z.object({ jsonText: jsonTextSchema }),
  ({ jsonText }) => {
    const trimmed = jsonText.trim();
    if (!trimmed) return [];

    if (detectInterviewImportFormat(trimmed) === 'puml') {
      const pumlRes = reconcilePumlToDraft({ rawText: trimmed });
      if (!pumlRes.isReady) {
        return [
          {
            path: 'jsonText',
            message: pumlRes.errors[0] ?? 'Format PlantUML (.puml) belum valid.',
          },
        ];
      }
      return [];
    }

    let raw: unknown;
    try {
      raw = JSON.parse(trimmed);
    } catch (e) {
      return [
        {
          path: 'jsonText',
          message: `Format JSON belum valid: ${e instanceof Error ? e.message : 'kesalahan sintaks'}.`,
        },
      ];
    }

    const res = validateInterview(raw);
    if (!res.ok) {
      const first = res.error[0];
      return [
        {
          path: 'jsonText',
          message: first ? `${first.path}: ${first.message}` : 'Skema JSON tidak valid.',
        },
      ];
    }

    return [];
  },
);
