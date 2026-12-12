import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  QUESTION_AUDIO_CONFIG,
  QUESTION_AUDIO_EXPORT_FORMATS,
  SOUND_STUDIO_LIMITS,
  type QuestionAudioExportFormat,
  type QuestionAudioVadEngineId,
  type QuestionAudioVadMode,
} from '@/shared/config';
import {
  buildMergedRegionTimeline,
  computeTotalKeptDuration,
  createInitialRegionsState,
  createRegionsFromVadSegments,
  detectSpeechTrimBoundsWithVad,
  encodePcmChannelsToWav,
  excisePcmAudioRange,
  moveRegionEdge,
  parseAudioBlobToPcm,
  removeRegionById,
  shiftRegionWindow,
  splitRegionAtCursor,
  type AudioKeepRegion,
  type PcmAudioTrack,
  type ResolvedVadEngineId,
  type SpeechSegment,
} from '@/shared/lib/voice';

export interface PreprocessedAudioSnapshot {
  sourceFilenameStem: string;
  rawBlob: Blob;
  rawTrack: PcmAudioTrack;
  workingTrack: PcmAudioTrack;
  regions: readonly AudioKeepRegion[];
  activeRegionId: string;
  trimStartSec: number;
  trimEndSec: number;
  vadMode: QuestionAudioVadMode;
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
    bitrateKbps?: number;
    channelCount?: 1 | 2;
    gainLinear?: number;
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

function syncLegacyBoundsFromRegions(
  regions: readonly AudioKeepRegion[],
  activeRegionId: string,
  fallbackDurationSec: number,
): { trimStartSec: number; trimEndSec: number } {
  const active = regions.find((r) => r.id === activeRegionId) ?? regions[0];
  if (!active) {
    return { trimStartSec: 0, trimEndSec: Number(fallbackDurationSec.toFixed(3)) };
  }
  return { trimStartSec: active.startSec, trimEndSec: active.endSec };
}

/**
 * Pure TypeScript application service orchestrating audio parsing, single/multi-clip VAD
 * detection, timeline region manipulation, middle excision, and export preparation.
 */
export class QuestionAudioPreprocessService {
  constructor(private readonly exportGateway: AudioExportGateway) {}

  async analyzeBlob(input: {
    blob: Blob;
    questionId: string;
    vadEngine?: QuestionAudioVadEngineId;
    vadMode?: QuestionAudioVadMode;
    decodeCtx?: Pick<AudioContext, 'decodeAudioData'>;
  }): Promise<PreprocessedAudioSnapshot> {
    const rawTrack = await parseAudioBlobToPcm(input.blob, input.decodeCtx);
    const vadMode = input.vadMode ?? 'span';
    const vad = await detectSpeechTrimBoundsWithVad({
      monoPcm: rawTrack.mono,
      sampleRate: rawTrack.sampleRate,
      engine: input.vadEngine ?? QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_VAD_ENGINE,
    });

    const regionsState = createRegionsFromVadSegments(
      vad.speechSegments,
      rawTrack.durationSec,
      vadMode,
      vadMode === 'span' ? vad.trimStartSec : undefined,
      vadMode === 'span' ? vad.trimEndSec : undefined,
    );
    const keptSec = computeTotalKeptDuration(regionsState.regions);
    const savedSec = Number(Math.max(0, rawTrack.durationSec - keptSec).toFixed(2));
    const bounds = syncLegacyBoundsFromRegions(
      regionsState.regions,
      regionsState.activeRegionId,
      rawTrack.durationSec,
    );

    return {
      sourceFilenameStem: sanitizeFilenameStem(input.questionId),
      rawBlob: input.blob,
      rawTrack,
      workingTrack: rawTrack,
      regions: regionsState.regions,
      activeRegionId: regionsState.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
      vadMode,
      speechSegments: vad.speechSegments,
      vadEngineUsed: vad.engineUsed,
      hasSpeech: vad.hasSpeech,
      initialTrimmedSilenceSec: savedSec,
    };
  }

  async rerunVadOnWorkingTrack(
    snapshot: PreprocessedAudioSnapshot,
    vadEngine: QuestionAudioVadEngineId,
    vadMode: QuestionAudioVadMode = snapshot.vadMode,
  ): Promise<PreprocessedAudioSnapshot> {
    const vad = await detectSpeechTrimBoundsWithVad({
      monoPcm: snapshot.workingTrack.mono,
      sampleRate: snapshot.workingTrack.sampleRate,
      engine: vadEngine,
    });
    const regionsState = createRegionsFromVadSegments(
      vad.speechSegments,
      snapshot.workingTrack.durationSec,
      vadMode,
      vadMode === 'span' ? vad.trimStartSec : undefined,
      vadMode === 'span' ? vad.trimEndSec : undefined,
    );
    const keptSec = computeTotalKeptDuration(regionsState.regions);
    const bounds = syncLegacyBoundsFromRegions(
      regionsState.regions,
      regionsState.activeRegionId,
      snapshot.workingTrack.durationSec,
    );

    return {
      ...snapshot,
      regions: regionsState.regions,
      activeRegionId: regionsState.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
      vadMode,
      speechSegments: vad.speechSegments,
      vadEngineUsed: vad.engineUsed,
      hasSpeech: vad.hasSpeech,
      initialTrimmedSilenceSec: Number(
        Math.max(0, snapshot.workingTrack.durationSec - keptSec).toFixed(2),
      ),
    };
  }

  setManualTrimBounds(
    snapshot: PreprocessedAudioSnapshot,
    nextStartSec: number,
    nextEndSec: number,
  ): PreprocessedAudioSnapshot {
    const targetId = snapshot.activeRegionId || snapshot.regions[0]?.id || 'reg-1';
    const state = moveRegionEdge(
      moveRegionEdge(
        { regions: snapshot.regions, activeRegionId: targetId },
        targetId,
        'start',
        nextStartSec,
        snapshot.workingTrack.durationSec,
      ),
      targetId,
      'end',
      nextEndSec,
      snapshot.workingTrack.durationSec,
    );
    const bounds = syncLegacyBoundsFromRegions(
      state.regions,
      state.activeRegionId,
      snapshot.workingTrack.durationSec,
    );
    return {
      ...snapshot,
      regions: state.regions,
      activeRegionId: state.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
    };
  }

  updateRegionEdge(
    snapshot: PreprocessedAudioSnapshot,
    regionId: string,
    edge: 'start' | 'end',
    nextSec: number,
  ): PreprocessedAudioSnapshot {
    const state = moveRegionEdge(
      { regions: snapshot.regions, activeRegionId: snapshot.activeRegionId },
      regionId,
      edge,
      nextSec,
      snapshot.workingTrack.durationSec,
    );
    const bounds = syncLegacyBoundsFromRegions(
      state.regions,
      state.activeRegionId,
      snapshot.workingTrack.durationSec,
    );
    return {
      ...snapshot,
      regions: state.regions,
      activeRegionId: state.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
    };
  }

  shiftRegion(
    snapshot: PreprocessedAudioSnapshot,
    regionId: string,
    deltaSec: number,
  ): PreprocessedAudioSnapshot {
    const state = shiftRegionWindow(
      { regions: snapshot.regions, activeRegionId: snapshot.activeRegionId },
      regionId,
      deltaSec,
      snapshot.workingTrack.durationSec,
    );
    const bounds = syncLegacyBoundsFromRegions(
      state.regions,
      state.activeRegionId,
      snapshot.workingTrack.durationSec,
    );
    return {
      ...snapshot,
      regions: state.regions,
      activeRegionId: state.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
    };
  }

  splitAtCursor(
    snapshot: PreprocessedAudioSnapshot,
    cursorSec: number,
  ): PreprocessedAudioSnapshot {
    const state = splitRegionAtCursor(
      { regions: snapshot.regions, activeRegionId: snapshot.activeRegionId },
      cursorSec,
    );
    const bounds = syncLegacyBoundsFromRegions(
      state.regions,
      state.activeRegionId,
      snapshot.workingTrack.durationSec,
    );
    return {
      ...snapshot,
      regions: state.regions,
      activeRegionId: state.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
    };
  }

  removeRegion(snapshot: PreprocessedAudioSnapshot, regionId: string): PreprocessedAudioSnapshot {
    const state = removeRegionById(
      { regions: snapshot.regions, activeRegionId: snapshot.activeRegionId },
      regionId,
    );
    const bounds = syncLegacyBoundsFromRegions(
      state.regions,
      state.activeRegionId,
      snapshot.workingTrack.durationSec,
    );
    return {
      ...snapshot,
      regions: state.regions,
      activeRegionId: state.activeRegionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
    };
  }

  selectRegion(snapshot: PreprocessedAudioSnapshot, regionId: string): PreprocessedAudioSnapshot {
    if (!snapshot.regions.some((r) => r.id === regionId)) return snapshot;
    const bounds = syncLegacyBoundsFromRegions(
      snapshot.regions,
      regionId,
      snapshot.workingTrack.durationSec,
    );
    return {
      ...snapshot,
      activeRegionId: regionId,
      trimStartSec: bounds.trimStartSec,
      trimEndSec: bounds.trimEndSec,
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
      regions: [{ id: 'reg-1', startSec: trimStartSec, endSec: trimEndSec }],
      activeRegionId: 'reg-1',
      trimStartSec,
      trimEndSec,
      speechSegments: [],
    };
  }

  resetWorkingTrack(snapshot: PreprocessedAudioSnapshot): PreprocessedAudioSnapshot {
    const regionsState = createInitialRegionsState(snapshot.rawTrack.durationSec);
    return {
      ...snapshot,
      workingTrack: snapshot.rawTrack,
      regions: regionsState.regions,
      activeRegionId: regionsState.activeRegionId,
      trimStartSec: 0,
      trimEndSec: Number(snapshot.rawTrack.durationSec.toFixed(3)),
    };
  }

  buildPreviewTrack(
    snapshot: PreprocessedAudioSnapshot,
    gainScale: number = SOUND_STUDIO_LIMITS.DEFAULT_GAIN_SCALE,
  ): PcmAudioTrack {
    return buildMergedRegionTimeline(snapshot.workingTrack, snapshot.regions, {
      gainScale,
      ceilingLinear: SOUND_STUDIO_LIMITS.HEADROOM_CEILING_LINEAR,
    });
  }

  async prepareExportFile(input: {
    snapshot: PreprocessedAudioSnapshot;
    questionId: string;
    interviewId?: string;
    format: QuestionAudioExportFormat;
    normalizeLoudness: boolean;
    bitrateKbps?: number;
    channelCount?: 1 | 2;
    gainLinear?: number;
    disposition?: 'attachment' | 'inline';
    signal?: AbortSignal;
  }): Promise<{ file: File; durationMs: number }> {
    const { snapshot, format, normalizeLoudness } = input;
    const formatSpec = QUESTION_AUDIO_EXPORT_FORMATS[format];
    const trimmedTrack = this.buildPreviewTrack(snapshot, input.gainLinear);
    const slicedWavBlob = encodePcmChannelsToWav(trimmedTrack.channels, trimmedTrack.sampleRate);
    const filename = `${snapshot.sourceFilenameStem}-trimmed.${formatSpec.extension}`;

    const hasGainShift =
      input.gainLinear !== undefined && Math.abs(input.gainLinear - 1) > 0.01;
    const needsServerChannelConversion =
      input.channelCount !== undefined && input.channelCount !== trimmedTrack.channels.length;

    if (format === 'wav' && !normalizeLoudness && !hasGainShift && !needsServerChannelConversion) {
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
      snapshot.regions.length > 1 ||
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
      bitrateKbps: input.bitrateKbps,
      channelCount: input.channelCount,
      gainLinear: canSendSlicedWav ? undefined : input.gainLinear,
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
