import {
  normalizePromptMediaConfig,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import type { PromptMediaConfig, PromptMediaKind, PromptMediaOrientation } from '@/shared/config';
import { err, ok, type Result } from '@/shared/lib/result';
import type { BuilderQuestion } from './builder';
import { preservePostMediaAudioAssets } from './builder-media';

export type BulkMediaScope = 'all' | 'selected';

export interface BulkMediaOptions {
  kind: PromptMediaKind;
  orientation: PromptMediaOrientation;
  autoRotate: boolean;
  autoPlayAfterAudio: boolean;
}

export interface BulkMediaApplyResult {
  nextQuestions: BuilderQuestion[];
  updatedCount: number;
}

/**
 * Applies a single validated Drive/HTTPS media URL and display policy to all or selected questions.
 */
export function applySingleMediaLinkToQuestions(params: {
  questions: readonly BuilderQuestion[];
  targetIds: readonly string[];
  url: string;
  options: BulkMediaOptions;
}): Result<BulkMediaApplyResult, string> {
  const { questions, targetIds, url, options } = params;
  const targetSet = new Set(targetIds);
  if (targetSet.size === 0) {
    return err('Tidak ada pertanyaan target yang dipilih.');
  }

  const valid = validateQuestionMediaUrl(url);
  if (!valid.ok) {
    return err(valid.error.message);
  }

  const baseConfig: PromptMediaConfig = normalizePromptMediaConfig({
    url: valid.value,
    kind: options.kind,
    orientation: options.orientation,
    autoRotate: options.autoRotate,
    autoPlayAfterAudio: options.autoPlayAfterAudio,
  })!;

  let updatedCount = 0;
  const nextQuestions = questions.map((q) => {
    if (!targetSet.has(q.id)) return q;
    updatedCount += 1;
    return {
      ...q,
      promptMedia: preservePostMediaAudioAssets(baseConfig, q.promptMedia) ?? baseConfig,
    };
  });

  return ok({ nextQuestions, updatedCount });
}

/**
 * Parses either `id | url` lines or sequential 1-link-per-line entries matched against
 * the ordered target questions, validating every link before touching the draft.
 */
export function applyBatchMediaLinesToQuestions(params: {
  questions: readonly BuilderQuestion[];
  targetIds: readonly string[];
  rawLines: string;
  options: BulkMediaOptions;
}): Result<BulkMediaApplyResult, string> {
  const { questions, targetIds, rawLines, options } = params;
  const targetSet = new Set(targetIds);
  const targetOrdered = questions.filter((q) => targetSet.has(q.id));
  if (targetOrdered.length === 0) {
    return err('Tidak ada pertanyaan target yang dipilih.');
  }

  const nonEmptyLines = rawLines
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (nonEmptyLines.length === 0) {
    return err('Tempel minimal satu tautan Google Drive atau HTTPS terlebih dahulu.');
  }

  const targetById = new Map(targetOrdered.map((q) => [q.id, q] as const));
  const updates = new Map<string, PromptMediaConfig>();

  for (let i = 0; i < nonEmptyLines.length; i += 1) {
    const line = nonEmptyLines[i]!;
    const sepMatch = /^([a-z][a-z0-9_]*)\s*[|,\t]\s*(.+)$/i.exec(line);
    let qid: string | undefined;
    let rawUrl: string;

    if (sepMatch) {
      qid = sepMatch[1]!.trim();
      rawUrl = sepMatch[2]!.trim();
      if (!targetById.has(qid)) {
        return err(`Baris ${i + 1}: ID pertanyaan "${qid}" tidak ditemukan pada daftar target.`);
      }
    } else {
      const positional = targetOrdered[i];
      if (!positional) {
        return err(
          `Baris ${i + 1}: Jumlah link (${nonEmptyLines.length}) melebihi jumlah target (${targetOrdered.length}).`,
        );
      }
      qid = positional.id;
      rawUrl = line;
    }

    const valid = validateQuestionMediaUrl(rawUrl);
    if (!valid.ok) {
      return err(`Baris ${i + 1} (${qid}): ${valid.error.message}`);
    }

    updates.set(
      qid,
      normalizePromptMediaConfig({
        url: valid.value,
        kind: options.kind,
        orientation: options.orientation,
        autoRotate: options.autoRotate,
        autoPlayAfterAudio: options.autoPlayAfterAudio,
      })!,
    );
  }

  const nextQuestions = questions.map((q) => {
    const nextMedia = updates.get(q.id);
    if (!nextMedia) return q;
    return {
      ...q,
      promptMedia: preservePostMediaAudioAssets(nextMedia, q.promptMedia) ?? nextMedia,
    };
  });

  return ok({ nextQuestions, updatedCount: updates.size });
}

/**
 * Removes promptMedia from the selected target question IDs without altering audio/text/branches.
 */
export function clearMediaFromTargetQuestions(
  questions: readonly BuilderQuestion[],
  targetIds: readonly string[],
): BulkMediaApplyResult {
  const targetSet = new Set(targetIds);
  let updatedCount = 0;
  const nextQuestions = questions.map((q) => {
    if (!targetSet.has(q.id) || !q.promptMedia) return q;
    updatedCount += 1;
    const clone = { ...q };
    delete clone.promptMedia;
    return clone;
  });
  return { nextQuestions, updatedCount };
}
