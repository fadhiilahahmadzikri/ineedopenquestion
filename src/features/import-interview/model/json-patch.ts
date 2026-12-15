import { z } from 'zod';
import {
  normalizePromptMediaConfig,
  promptMediaSchema,
  validateQuestionAudioUrl,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import { err, ok, type Result } from '@/shared/lib/result';
import type { InterviewBuilderDraft } from './builder';
import { resolveQuestionPromptMediaField } from './builder-media';
import { clearQuestionSrtProvenancePatch } from './builder-srt-provenance';

export type SelectiveExportFieldKey =
  | 'title'
  | 'slug'
  | 'description'
  | 'locale'
  | 'endScreen'
  | 'prompt'
  | 'helper'
  | 'promptAudioUrl'
  | 'promptAudioSrt'
  | 'promptMedia'
  | 'recordingOptions'
  | 'routing';

export const SELECTIVE_EXPORT_FIELD_LABELS: Record<SelectiveExportFieldKey, string> = {
  title: 'Judul wawancara',
  slug: 'Slug tautan',
  description: 'Deskripsi singkat',
  locale: 'Bahasa utama',
  endScreen: 'Layar penutup (teks, audio, aksi)',
  prompt: 'Teks pertanyaan',
  helper: 'Petunjuk pertanyaan',
  promptAudioUrl: 'Tautan audio pertanyaan',
  promptAudioSrt: 'Teks SRT pertanyaan',
  promptMedia: 'Link media pendamping & auto-rotate',
  recordingOptions: 'Opsi rekam (opsional & batas detik)',
  routing: 'Label cabang & alur tujuan',
};

const patchQuestionItemSchema = z.strictObject({
  id: z.string().trim().min(1),
  prompt: z.string().optional(),
  helper: z.string().optional(),
  promptAudioUrl: z.string().optional(),
  promptAudioSrt: z.string().optional(),
  promptMedia: promptMediaSchema.nullable().optional(),
  disabled: z.boolean().optional(),
  optional: z.boolean().optional(),
  skepticismEnabled: z.boolean().optional(),
  maxAnswerSeconds: z.number().int().min(10).max(600).optional(),
  next: z.string().trim().min(1).optional(),
  positiveLabel: z.string().optional(),
  positiveNext: z.string().trim().min(1).optional(),
  negativeLabel: z.string().optional(),
  negativeNext: z.string().trim().min(1).optional(),
});

const patchInterviewFieldsSchema = z.strictObject({
  title: z.string().optional(),
  slug: z.string().optional(),
  description: z.string().optional(),
  locale: z.enum(['id-ID', 'en-US']).optional(),
  collectRespondentName: z.boolean().optional(),
  collectRespondentAge: z.boolean().optional(),
  intentTransition: z.boolean().optional(),
  openingEnabled: z.boolean().optional(),
  openingTitle: z.string().optional(),
  openingMessage: z.string().optional(),
  openingAudioUrl: z.string().optional(),
  endTitle: z.string().optional(),
  endMessage: z.string().optional(),
  endAudioUrl: z.string().optional(),
  endActionLabel: z.string().optional(),
  endActionUrl: z.string().optional(),
});

const partialPatchPayloadSchema = z.union([
  z.array(patchQuestionItemSchema),
  z.strictObject({
    patchVersion: z.literal(1).optional(),
    interview: patchInterviewFieldsSchema.optional(),
    questions: z.array(patchQuestionItemSchema).optional(),
  }),
]);

const QUESTION_LEVEL_KEYS = new Set<SelectiveExportFieldKey>([
  'prompt',
  'helper',
  'promptAudioUrl',
  'promptAudioSrt',
  'promptMedia',
  'recordingOptions',
  'routing',
]);

/**
 * Exports strictly selected fields from the current builder draft so bulk edits
 * on large interviews avoid bloated full-schema payloads.
 */
export function buildSelectiveInterviewJsonExport(
  draft: InterviewBuilderDraft,
  selectedFields: readonly SelectiveExportFieldKey[],
): Record<string, unknown> {
  const selected = new Set(selectedFields);
  const interviewPatch: Record<string, unknown> = {};

  if (selected.has('title')) interviewPatch.title = draft.title;
  if (selected.has('slug')) interviewPatch.slug = draft.slug;
  if (selected.has('description')) interviewPatch.description = draft.description;
  if (selected.has('locale')) interviewPatch.locale = draft.locale;
  if (selected.has('endScreen')) {
    interviewPatch.endTitle = draft.endTitle;
    interviewPatch.endMessage = draft.endMessage;
    if (draft.endAudioUrl.trim()) interviewPatch.endAudioUrl = draft.endAudioUrl;
    if (draft.endActionLabel.trim()) interviewPatch.endActionLabel = draft.endActionLabel;
    if (draft.endActionUrl.trim()) interviewPatch.endActionUrl = draft.endActionUrl;
  }

  const includeQuestions = Array.from(selected).some((key) => QUESTION_LEVEL_KEYS.has(key));
  const questionPatches = includeQuestions
    ? draft.questions.map((q) => {
        const entry: Record<string, unknown> = { id: q.id };
        if (selected.has('prompt')) entry.prompt = q.prompt;
        if (selected.has('helper')) entry.helper = q.helper;
        if (selected.has('promptAudioUrl')) entry.promptAudioUrl = q.promptAudioUrl;
        if (selected.has('promptAudioSrt')) entry.promptAudioSrt = q.promptAudioSrt ?? '';
        if (selected.has('promptMedia')) entry.promptMedia = q.promptMedia ?? null;
        if (selected.has('recordingOptions') && q.type === 'open') {
          entry.optional = q.optional;
          if (q.skepticismEnabled !== undefined) {
            entry.skepticismEnabled = q.skepticismEnabled;
          }
          entry.maxAnswerSeconds = q.maxAnswerSeconds;
        }
        if (selected.has('routing')) {
          if (q.type === 'open') {
            entry.next = q.next;
          } else {
            entry.positiveLabel = q.positiveLabel;
            entry.positiveNext = q.positiveNext;
            entry.negativeLabel = q.negativeLabel;
            entry.negativeNext = q.negativeNext;
          }
        }
        return entry;
      })
    : undefined;

  return {
    patchVersion: 1,
    ...(Object.keys(interviewPatch).length > 0 ? { interview: interviewPatch } : {}),
    ...(questionPatches ? { questions: questionPatches } : {}),
  };
}

export interface AppliedPatchSummary {
  nextDraft: InterviewBuilderDraft;
  updatedQuestionIds: string[];
  updatedGeneralFields: string[];
  unmatchedIds: string[];
}

/**
 * Validates and merges a partial JSON patch (either `{ interview, questions }`
 * or an array of `{ id, promptAudioUrl, ... }` items) into an existing draft.
 */
export function applyPartialJsonPatchToDraft(
  draft: InterviewBuilderDraft,
  rawJsonText: string,
): Result<AppliedPatchSummary, string> {
  const trimmed = rawJsonText.trim();
  if (!trimmed) {
    return err('Tempel atau unggah file JSON patch terlebih dahulu.');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch (error) {
    return err(
      `Format JSON tidak valid: ${error instanceof Error ? error.message : 'kesalahan sintaks'}.`,
    );
  }

  const parsed = partialPatchPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return err(
      issue ? `Struktur patch tidak valid di "${issue.path.join('.') || 'root'}": ${issue.message}` : 'Struktur JSON patch tidak valid.',
    );
  }

  const normalized = Array.isArray(parsed.data)
    ? { interview: undefined, questions: parsed.data }
    : { interview: parsed.data.interview, questions: parsed.data.questions ?? [] };

  let nextDraft: InterviewBuilderDraft = { ...draft };
  const updatedGeneralFields: string[] = [];

  if (normalized.interview) {
    const iv = normalized.interview;
    if (iv.openingAudioUrl?.trim()) {
      const checkOpening = validateQuestionAudioUrl(iv.openingAudioUrl);
      if (!checkOpening.ok) {
        return err(`Audio sambutan pembuka tidak valid: ${checkOpening.error.message}`);
      }
    }
    if (iv.endAudioUrl?.trim()) {
      const check = validateQuestionAudioUrl(iv.endAudioUrl);
      if (!check.ok) {
        return err(`Audio layar penutup tidak valid: ${check.error.message}`);
      }
    }
    if (iv.endActionUrl?.trim()) {
      const checkUrl = z.url().safeParse(iv.endActionUrl.trim());
      if (!checkUrl.success) {
        return err('URL tombol aksi penutup harus berupa tautan yang valid.');
      }
    }
    for (const [key, val] of Object.entries(iv)) {
      if (val !== undefined) {
        updatedGeneralFields.push(key);
      }
    }
    const openingAudioChanged =
      iv.openingAudioUrl !== undefined &&
      iv.openingAudioUrl.trim() !== draft.openingAudioUrl.trim();
    const audioChanged =
      iv.endAudioUrl !== undefined && iv.endAudioUrl.trim() !== draft.endAudioUrl.trim();
    nextDraft = {
      ...nextDraft,
      ...(iv.title !== undefined ? { title: iv.title } : {}),
      ...(iv.slug !== undefined ? { slug: iv.slug } : {}),
      ...(iv.description !== undefined ? { description: iv.description } : {}),
      ...(iv.locale !== undefined ? { locale: iv.locale } : {}),
      ...(iv.collectRespondentName !== undefined
        ? { collectRespondentName: iv.collectRespondentName }
        : {}),
      ...(iv.collectRespondentAge !== undefined
        ? { collectRespondentAge: iv.collectRespondentAge }
        : {}),
      ...(iv.intentTransition !== undefined ? { intentTransition: iv.intentTransition } : {}),
      ...(iv.openingEnabled !== undefined ? { openingEnabled: iv.openingEnabled } : {}),
      ...(iv.openingTitle !== undefined ? { openingTitle: iv.openingTitle } : {}),
      ...(iv.openingMessage !== undefined ? { openingMessage: iv.openingMessage } : {}),
      ...(iv.openingAudioUrl !== undefined
        ? {
            openingAudioUrl: iv.openingAudioUrl.trim(),
            ...(openingAudioChanged ? { openingAudioSrt: '', openingAudioCacheKey: '' } : {}),
          }
        : {}),
      ...(iv.endTitle !== undefined ? { endTitle: iv.endTitle } : {}),
      ...(iv.endMessage !== undefined ? { endMessage: iv.endMessage } : {}),
      ...(iv.endAudioUrl !== undefined
        ? {
            endAudioUrl: iv.endAudioUrl.trim(),
            ...(audioChanged ? { endAudioSrt: '', endAudioCacheKey: '' } : {}),
          }
        : {}),
      ...(iv.endActionLabel !== undefined ? { endActionLabel: iv.endActionLabel } : {}),
      ...(iv.endActionUrl !== undefined ? { endActionUrl: iv.endActionUrl.trim() } : {}),
    };
  }

  const patchById = new Map<string, z.infer<typeof patchQuestionItemSchema>>();
  for (const item of normalized.questions) {
    if (item.promptAudioUrl?.trim()) {
      const audioRes = validateQuestionAudioUrl(item.promptAudioUrl);
      if (!audioRes.ok) {
        return err(`URL audio untuk "${item.id}" tidak valid: ${audioRes.error.message}`);
      }
    }
    if (item.promptMedia?.url) {
      const mediaRes = validateQuestionMediaUrl(item.promptMedia.url);
      if (!mediaRes.ok) {
        return err(`URL media untuk "${item.id}" tidak valid: ${mediaRes.error.message}`);
      }
      if (item.promptMedia.postMediaAudioUrl?.trim()) {
        const postAudioRes = validateQuestionAudioUrl(item.promptMedia.postMediaAudioUrl);
        if (!postAudioRes.ok) {
          return err(
            `URL audio penutup media untuk "${item.id}" tidak valid: ${postAudioRes.error.message}`,
          );
        }
      }
    }
    patchById.set(item.id, item);
  }

  const existingIds = new Set(draft.questions.map((q) => q.id));
  const unmatchedIds = normalized.questions
    .map((item) => item.id)
    .filter((id) => !existingIds.has(id));

  const updatedQuestionIds: string[] = [];
  nextDraft.questions = draft.questions.map((q) => {
    const patch = patchById.get(q.id);
    if (!patch) return q;

    updatedQuestionIds.push(q.id);
    const nextAudio = patch.promptAudioUrl !== undefined ? patch.promptAudioUrl.trim() : q.promptAudioUrl;
    const audioChanged =
      patch.promptAudioUrl !== undefined && nextAudio !== q.promptAudioUrl.trim();
    const srtUpdate =
      patch.promptAudioSrt !== undefined
        ? {
            promptAudioSrt: patch.promptAudioSrt,
            ...(audioChanged
              ? {
                  promptAudioCacheKey: '',
                  promptAudioSrtSourceUrl: undefined,
                  promptAudioSrtAudioSha256: undefined,
                  promptAudioSrtMeta: undefined,
                }
              : {}),
          }
        : audioChanged
          ? clearQuestionSrtProvenancePatch()
          : {};

    const commonBase = {
      ...q,
      ...(patch.prompt !== undefined ? { prompt: patch.prompt } : {}),
      ...(patch.helper !== undefined ? { helper: patch.helper } : {}),
      ...(patch.promptAudioUrl !== undefined ? { promptAudioUrl: nextAudio } : {}),
      ...srtUpdate,
    };
    const nextDisabled = patch.disabled !== undefined ? patch.disabled : Boolean(q.disabled);
    const common = { ...commonBase };
    if (nextDisabled) {
      common.disabled = true;
    } else {
      delete common.disabled;
    }
    if (patch.promptMedia === null) {
      delete common.promptMedia;
    } else if (patch.promptMedia !== undefined) {
      const normalizedMedia = normalizePromptMediaConfig(patch.promptMedia);
      Object.assign(common, resolveQuestionPromptMediaField(normalizedMedia));
    }

    if (common.type === 'open') {
      return {
        ...common,
        ...(patch.optional !== undefined ? { optional: patch.optional } : {}),
        ...(patch.skepticismEnabled !== undefined
          ? { skepticismEnabled: patch.skepticismEnabled }
          : {}),
        ...(patch.maxAnswerSeconds !== undefined ? { maxAnswerSeconds: patch.maxAnswerSeconds } : {}),
        ...(patch.next !== undefined ? { next: patch.next } : {}),
      };
    }

    return {
      ...common,
      ...(patch.positiveLabel !== undefined ? { positiveLabel: patch.positiveLabel } : {}),
      ...(patch.positiveNext !== undefined ? { positiveNext: patch.positiveNext } : {}),
      ...(patch.negativeLabel !== undefined ? { negativeLabel: patch.negativeLabel } : {}),
      ...(patch.negativeNext !== undefined ? { negativeNext: patch.negativeNext } : {}),
    };
  });

  if (updatedGeneralFields.length === 0 && updatedQuestionIds.length === 0) {
    return err('Tidak ada ID pertanyaan atau field wawancara yang cocok untuk diperbarui.');
  }

  return ok({
    nextDraft,
    updatedQuestionIds,
    updatedGeneralFields,
    unmatchedIds,
  });
}
