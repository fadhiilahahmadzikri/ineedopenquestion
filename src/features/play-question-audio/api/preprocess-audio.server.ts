import 'server-only';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import { type QuestionAudioExportFormat } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, type Result } from '@/shared/lib/result';
import {
  defaultAudioTranscodeService,
  type AudioTranscodeService,
  type PreprocessAudioOutput,
} from '@/shared/lib/voice/index.server';

export interface PreprocessQuestionAudioInput {
  tenantId: string;
  isMasterAdmin?: boolean;
  interviewId?: string;
  questionId: string;
  bytes: Uint8Array;
  format: QuestionAudioExportFormat;
  trimStartMs?: number;
  trimEndMs?: number;
  normalizeLoudness?: boolean;
  bitrateKbps?: number;
  channelCount?: 1 | 2;
  gainLinear?: number;
  signal?: AbortSignal;
}

export interface PreprocessQuestionAudioResult extends PreprocessAudioOutput {
  filename: string;
}

function sanitizeExportFilenameStem(questionId: string): string {
  const cleaned = questionId
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 48) || 'pertanyaan';
}

/**
 * Application use case orchestrating tenant ownership checks, preprocessing constraints,
 * and multi-format transcoding via an injected AudioTranscodeService.
 */
export async function preprocessQuestionAudioUseCase(
  input: PreprocessQuestionAudioInput,
  transcodeService: AudioTranscodeService = defaultAudioTranscodeService,
): Promise<Result<PreprocessQuestionAudioResult, AppError>> {
  if (input.interviewId) {
    const scopeTenant = input.isMasterAdmin ? undefined : input.tenantId;
    const interview = await getInterviewByIdForAdmin(scopeTenant, input.interviewId);
    if (!interview) {
      return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
    }
  }

  const processed = await transcodeService.preprocess({
    bytes: input.bytes,
    targetFormat: input.format,
    trimStartMs: input.trimStartMs,
    trimEndMs: input.trimEndMs,
    normalizeLoudness: input.normalizeLoudness,
    bitrateKbps: input.bitrateKbps,
    channelCount: input.channelCount,
    gainLinear: input.gainLinear,
    signal: input.signal,
  });

  if (!processed.ok) return processed;

  const stem = sanitizeExportFilenameStem(input.questionId);
  return {
    ok: true,
    value: {
      ...processed.value,
      filename: `${stem}-trimmed.${processed.value.extension}`,
    },
  };
}
