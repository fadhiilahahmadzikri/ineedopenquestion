import { QUESTION_AUDIO_CAPTURE_CONFIG } from '@/shared/config';
import { extractWaveformPeaks } from './audio-buffer-analyzer';
import { getAudioContextConstructor } from './level-meter';

export interface PcmAudioTrack {
  sampleRate: number;
  durationSec: number;
  channels: readonly Float32Array[];
  mono: Float32Array;
  peaks: readonly number[];
}

/** Downmixes planar channels cleanly into a normalized mono Float32Array. */
export function mixChannelsToMono(channels: readonly Float32Array[]): Float32Array {
  const count = channels.length;
  const length = channels[0]?.length ?? 0;
  if (count === 0 || length === 0) return new Float32Array(0);
  if (count === 1) return channels[0]!.slice();

  const mono = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (let ch = 0; ch < count; ch++) {
      sum += channels[ch]?.[i] ?? 0;
    }
    mono[i] = sum / count;
  }
  return mono;
}

/** Builds a normalized PcmAudioTrack snapshot from raw planar PCM buffers and sample rate. */
export function createPcmAudioTrack(
  channels: readonly Float32Array[],
  sampleRate: number,
  barCount: number = QUESTION_AUDIO_CAPTURE_CONFIG.WORKBENCH_BAR_COUNT,
): PcmAudioTrack {
  const safeRate = Math.max(8_000, Math.round(sampleRate));
  const copied = channels.map((ch) => ch.slice());
  const sampleCount = copied[0]?.length ?? 0;
  const mono = mixChannelsToMono(copied);
  const peaks = extractWaveformPeaks(
    {
      numberOfChannels: Math.max(1, copied.length),
      length: sampleCount,
      getChannelData: (idx) => copied[idx] ?? new Float32Array(sampleCount),
    },
    barCount,
  );

  return {
    sampleRate: safeRate,
    durationSec: sampleCount / safeRate,
    channels: copied,
    mono,
    peaks,
  };
}

/**
 * Decodes a captured MediaRecorder Blob or uploaded audio File via Web Audio API
 * into immutable planar PCM channels + RMS waveform silhouette peaks.
 */
export async function parseAudioBlobToPcm(
  blob: Blob,
  externalCtx?: Pick<AudioContext, 'decodeAudioData'>,
): Promise<PcmAudioTrack> {
  const rawBuffer = await blob.arrayBuffer();
  if (rawBuffer.byteLength === 0) {
    throw new Error('Berkas audio kosong dan tidak dapat diurai.');
  }

  let ownCtx: AudioContext | null = null;
  const decodeCtx =
    externalCtx ??
    (() => {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) {
        throw new Error('Browser tidak mendukung Web Audio API untuk mengurai audio.');
      }
      ownCtx = new Ctor();
      return ownCtx;
    })();

  try {
    const decoded = await decodeCtx.decodeAudioData(rawBuffer.slice(0));
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0 || decoded.length <= 0) {
      throw new Error('Durasi audio hasil rekaman kosong.');
    }

    const channels: Float32Array[] = [];
    const chCount = Math.max(1, decoded.numberOfChannels);
    for (let c = 0; c < chCount; c++) {
      channels.push(decoded.getChannelData(c).slice());
    }

    return createPcmAudioTrack(channels, decoded.sampleRate);
  } finally {
    if (ownCtx) {
      try {
        await ownCtx.close();
      } catch {
        // Ignore cleanup failure on detached AudioContext.
      }
    }
  }
}

/**
 * Extracts `[startSec..endSec]` from an audio track and applies smooth anti-click cosine fades
 * at both cut boundaries.
 */
export function slicePcmAudioSegment(
  track: PcmAudioTrack,
  startSec: number,
  endSec: number,
): PcmAudioTrack {
  const totalSamples = track.channels[0]?.length ?? 0;
  const safeStartSec = Math.max(0, Math.min(startSec, track.durationSec));
  const safeEndSec = Math.max(safeStartSec, Math.min(endSec, track.durationSec));

  const startIdx = Math.max(0, Math.min(totalSamples - 1, Math.floor(safeStartSec * track.sampleRate)));
  const minSamples = Math.max(
    1,
    Math.round((QUESTION_AUDIO_CAPTURE_CONFIG.MIN_KEPT_SEGMENT_MS / 1000) * track.sampleRate),
  );
  const rawEndIdx = Math.max(startIdx + 1, Math.min(totalSamples, Math.ceil(safeEndSec * track.sampleRate)));
  const endIdx = Math.min(totalSamples, Math.max(rawEndIdx, Math.min(totalSamples, startIdx + minSamples)));

  const fadeInSamples = Math.min(
    Math.floor((endIdx - startIdx) / 3),
    Math.round((QUESTION_AUDIO_CAPTURE_CONFIG.FADE_IN_MS / 1000) * track.sampleRate),
  );
  const fadeOutSamples = Math.min(
    Math.floor((endIdx - startIdx) / 3),
    Math.round((QUESTION_AUDIO_CAPTURE_CONFIG.FADE_OUT_MS / 1000) * track.sampleRate),
  );

  const slicedChannels = track.channels.map((ch) => {
    const out = ch.slice(startIdx, endIdx);
    for (let i = 0; i < fadeInSamples; i++) {
      const gain = 0.5 * (1 - Math.cos((Math.PI * (i + 1)) / Math.max(1, fadeInSamples)));
      out[i] = (out[i] ?? 0) * gain;
    }
    for (let i = 0; i < fadeOutSamples; i++) {
      const idx = out.length - 1 - i;
      const gain = 0.5 * (1 - Math.cos((Math.PI * (i + 1)) / Math.max(1, fadeOutSamples)));
      if (idx >= 0) {
        out[idx] = (out[idx] ?? 0) * gain;
      }
    }
    return out;
  });

  return createPcmAudioTrack(slicedChannels, track.sampleRate);
}

/**
 * Excises an unwanted middle interval `[cutStartSec..cutEndSec]` and crossfades the stitch boundary
 * so removed pauses or misspoken sections remain seamless.
 */
export function excisePcmAudioRange(
  track: PcmAudioTrack,
  cutStartSec: number,
  cutEndSec: number,
): PcmAudioTrack {
  const totalSamples = track.channels[0]?.length ?? 0;
  const startIdx = Math.max(0, Math.min(totalSamples, Math.floor(cutStartSec * track.sampleRate)));
  const endIdx = Math.max(startIdx, Math.min(totalSamples, Math.ceil(cutEndSec * track.sampleRate)));

  if (endIdx <= startIdx || endIdx - startIdx >= totalSamples) {
    return track;
  }

  const crossSamples = Math.min(
    startIdx,
    totalSamples - endIdx,
    Math.round((QUESTION_AUDIO_CAPTURE_CONFIG.CROSSFADE_MS / 1000) * track.sampleRate),
  );

  const joinedChannels = track.channels.map((ch) => {
    const headLen = startIdx;
    const tailLen = totalSamples - endIdx;
    const out = new Float32Array(headLen + tailLen - crossSamples);
    out.set(ch.subarray(0, headLen - crossSamples), 0);

    const crossStart = headLen - crossSamples;
    for (let i = 0; i < crossSamples; i++) {
      const t = (i + 1) / Math.max(1, crossSamples);
      const headWeight = Math.cos(t * Math.PI * 0.5);
      const tailWeight = Math.sin(t * Math.PI * 0.5);
      const headSample = ch[crossStart + i] ?? 0;
      const tailSample = ch[endIdx + i] ?? 0;
      out[crossStart + i] = headSample * headWeight + tailSample * tailWeight;
    }

    out.set(ch.subarray(endIdx + crossSamples), headLen);
    return out;
  });

  return createPcmAudioTrack(joinedChannels, track.sampleRate);
}

/** Materializes a live Web Audio API AudioBuffer for instant trimmed playback preview. */
export function createWebAudioBufferFromTrack(
  ctx: Pick<AudioContext, 'createBuffer'>,
  track: PcmAudioTrack,
): AudioBuffer {
  const sampleCount = Math.max(1, track.channels[0]?.length ?? 1);
  const buffer = ctx.createBuffer(
    Math.max(1, track.channels.length),
    sampleCount,
    track.sampleRate,
  );
  track.channels.forEach((channel, idx) => {
    buffer.copyToChannel(new Float32Array(channel), idx);
  });
  return buffer;
}
