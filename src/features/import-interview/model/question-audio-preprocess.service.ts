import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  QUESTION_AUDIO_CONFIG,
  QUESTION_AUDIO_EXPORT_FORMATS,
  type QuestionAudioExportFormat,
  type QuestionAudioVadEngineId,
} from '@/shared/config';
import {
  detectSpeechTrimBoundsWithVad,
  encodePcmChannelsToWav,
  excisePcmAudioRange,
  parseAudioBlobToPcm,
  slicePcmAudioSegment,
  type PcmAudioTrack,
  type ResolvedVadEngineId,
  type SpeechSegment,
} from '@/shared/lib/voice';

export interface PreprocessedAudioSnapshot {
  sourceFilenameStem: string;
  rawBlob: Blob;
  rawTrack: PcmAudioTrack;
  workingTrack: PcmAudioTrack;
  trimStartSec: number;
  trimEndSec: number;
  speechSegments: readonly SpeechSegment[];
  vadEngineUsed: ResolvedVadEngineId;
  hasSpeech: boolean;
  initialTrimmedSilenceSec: number;
}

export interface AudioExportGateway {
  preprocess(input: {
    file: File;
    questionId: string;
    interviewId?: string;
    format: QuestionAudioExportFormat;
    disposition?: 'attachment' | 'inline';
    normalizeLoudness?: boolean;
    trimStartMs?: number;
    trimEndMs?: number;
    signal?: AbortSignal;
  }): Promise<{ blob: Blob; filename: string; mimeType: string; durationMs: number }>;
}

const DEFAULT_TRIM_EPSILON_SEC = 0.05;

function sanitizeFilenameStem(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 48) || 'audio-pertanyaan';
}

/**
 * Pure TypeScript application service orchestrating audio parsing, multi-engine VAD auto-cut,
 * interactive start/end trimming, middle excision, and multi-format export preparation.
 */
export class QuestionAudioPreprocessService {
  constructor(private readonly exportGateway: AudioExportGateway) {}

  async analyzeBlob(input: {
    blob: Blob;
    questionId: string;
    vadEngine?: QuestionAudioVadEngineId;
    decodeCtx?: Pick<AudioContext, 'decodeAudioData'>;
  }): Promise<PreprocessedAudioSnapshot> {
    const rawTrack = await parseAudioBlobToPcm(input.blob, input.decodeCtx);
    const vad = await detectSpeechTrimBoundsWithVad({
      monoPcm: rawTrack.mono,
      sampleRate: rawTrack.sampleRate,
      engine: input.vadEngine ?? QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_VAD_ENGINE,
    });

    const trimmedDuration = Math.max(0, vad.trimEndSec - vad.trimStartSec);
    const savedSec = Number(Math.max(0, rawTrack.durationSec - trimmedDuration).toFixed(2));

    return {
      sourceFilenameStem: sanitizeFilenameStem(input.questionId),
      rawBlob: input.blob,
      rawTrack,
      workingTrack: rawTrack,
      trimStartSec: vad.trimStartSec,
      trimEndSec: vad.trimEndSec,
      speechSegments: vad.speechSegments,
      vadEngineUsed: vad.engineUsed,
      hasSpeech: vad.hasSpeech,
      initialTrimmedSilenceSec: savedSec,
    };
  }

  async rerunVadOnWorkingTrack(
    snapshot: PreprocessedAudioSnapshot,
    vadEngine: QuestionAudioVadEngineId,
  ): Promise<PreprocessedAudioSnapshot> {
    const vad = await detectSpeechTrimBoundsWithVad({
      monoPcm: snapshot.workingTrack.mono,
      sampleRate: snapshot.workingTrack.sampleRate,
      engine: vadEngine,
    });
    const trimmedDuration = Math.max(0, vad.trimEndSec - vad.trimStartSec);

    return {
      ...snapshot,
      trimStartSec: vad.trimStartSec,
      trimEndSec: vad.trimEndSec,
      speechSegments: vad.speechSegments,
      vadEngineUsed: vad.engineUsed,
      hasSpeech: vad.hasSpeech,
      initialTrimmedSilenceSec: Number(
        Math.max(0, snapshot.workingTrack.durationSec - trimmedDuration).toFixed(2),
      ),
    };
  }

  setManualTrimBounds(
    snapshot: PreprocessedAudioSnapshot,
    nextStartSec: number,
    nextEndSec: number,
  ): PreprocessedAudioSnapshot {
    const minSpan = QUESTION_AUDIO_CAPTURE_CONFIG.MIN_KEPT_SEGMENT_MS / 1000;
    const total = snapshot.workingTrack.durationSec;
    const trimStartSec = Number(
      Math.max(0, Math.min(total - minSpan, nextStartSec)).toFixed(3),
    );
    const trimEndSec = Number(
      Math.max(trimStartSec + minSpan, Math.min(total, nextEndSec)).toFixed(3),
    );

    return {
      ...snapshot,
      trimStartSec,
      trimEndSec,
    };
  }

  applyMiddleCut(
    snapshot: PreprocessedAudioSnapshot,
    cutStartSec: number,
    cutEndSec: number,
  ): PreprocessedAudioSnapshot {
    const nextTrack = excisePcmAudioRange(snapshot.workingTrack, cutStartSec, cutEndSec);
    if (nextTrack === snapshot.workingTrack) return snapshot;

    const cutSpan = Math.max(0, cutEndSec - cutStartSec);
    const minSpan = QUESTION_AUDIO_CAPTURE_CONFIG.MIN_KEPT_SEGMENT_MS / 1000;
    const trimStartSec = Number(
      Math.max(0, Math.min(nextTrack.durationSec - minSpan, snapshot.trimStartSec)).toFixed(3),
    );
    const trimEndSec = Number(
      Math.max(
        trimStartSec + minSpan,
        Math.min(nextTrack.durationSec, snapshot.trimEndSec - cutSpan),
      ).toFixed(3),
    );

    return {
      ...snapshot,
      workingTrack: nextTrack,
      trimStartSec,
      trimEndSec,
      speechSegments: [],
    };
  }

  resetWorkingTrack(snapshot: PreprocessedAudioSnapshot): PreprocessedAudioSnapshot {
    return {
      ...snapshot,
      workingTrack: snapshot.rawTrack,
      trimStartSec: 0,
      trimEndSec: Number(snapshot.rawTrack.durationSec.toFixed(3)),
    };
  }

  buildPreviewTrack(snapshot: PreprocessedAudioSnapshot): PcmAudioTrack {
    return slicePcmAudioSegment(
      snapshot.workingTrack,
      snapshot.trimStartSec,
      snapshot.trimEndSec,
    );
  }

  async prepareExportFile(input: {
    snapshot: PreprocessedAudioSnapshot;
    questionId: string;
    interviewId?: string;
    format: QuestionAudioExportFormat;
    normalizeLoudness: boolean;
    disposition?: 'attachment' | 'inline';
    signal?: AbortSignal;
  }): Promise<{ file: File; durationMs: number }> {
    const { snapshot, format, normalizeLoudness } = input;
    const formatSpec = QUESTION_AUDIO_EXPORT_FORMATS[format];
    const trimmedTrack = this.buildPreviewTrack(snapshot);
    const slicedWavBlob = encodePcmChannelsToWav(trimmedTrack.channels, trimmedTrack.sampleRate);
    const filename = `${snapshot.sourceFilenameStem}-trimmed.${formatSpec.extension}`;

    // Zero-latency browser export when user picks WAV without loudness filtering.
    if (format === 'wav' && !normalizeLoudness) {
      const wavFile = new File([slicedWavBlob], filename, { type: formatSpec.mimeType });
      return {
        file: wavFile,
        durationMs: Math.round(trimmedTrack.durationSec * 1000),
      };
    }

    const maxInlineWavPayloadBytes = QUESTION_AUDIO_CONFIG.MAX_BYTES - 128_000;
    const canSendSlicedWav = slicedWavBlob.size <= maxInlineWavPayloadBytes;
    const hasBeenModifiedFromRaw =
      snapshot.workingTrack !== snapshot.rawTrack ||
      snapshot.trimStartSec > DEFAULT_TRIM_EPSILON_SEC ||
      snapshot.rawTrack.durationSec - snapshot.trimEndSec > DEFAULT_TRIM_EPSILON_SEC;

    const uploadSourceFile = canSendSlicedWav
      ? new File([slicedWavBlob], `${snapshot.sourceFilenameStem}.wav`, {
          type: QUESTION_AUDIO_EXPORT_FORMATS.wav.mimeType,
        })
      : new File([snapshot.rawBlob], `${snapshot.sourceFilenameStem}.webm`, {
          type: snapshot.rawBlob.type || 'audio/webm',
        });

    const preprocessed = await this.exportGateway.preprocess({
      file: uploadSourceFile,
      questionId: input.questionId,
      interviewId: input.interviewId,
      format,
      disposition: input.disposition ?? 'inline',
      normalizeLoudness,
      ...(canSendSlicedWav || !hasBeenModifiedFromRaw
        ? {}
        : {
            trimStartMs: Math.round(snapshot.trimStartSec * 1000),
            trimEndMs: Math.round(snapshot.trimEndSec * 1000),
          }),
      signal: input.signal,
    });

    if (
      input.disposition !== 'attachment' &&
      preprocessed.blob.size > QUESTION_AUDIO_CONFIG.MAX_BYTES
    ) {
      throw new Error(
        'Hasil audio melebihi batas 4 MB untuk Google Drive. Potong durasi atau pilih format MP3.',
      );
    }

    return {
      file: new File([preprocessed.blob], filename, { type: formatSpec.mimeType }),
      durationMs: preprocessed.durationMs || Math.round(trimmedTrack.durationSec * 1000),
    };
  }
}
