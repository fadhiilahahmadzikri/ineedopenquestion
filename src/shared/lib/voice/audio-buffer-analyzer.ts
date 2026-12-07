export const WAVEFORM_BAR_COUNT = 84;
const SILENT_BAR_HEIGHT = 0.14;

export interface DecodedAudioAnalysis {
  buffer: AudioBuffer;
  peaks: number[];
  duration: number;
}

/**
 * Extracts genuine per-slice RMS amplitude bars directly from decoded PCM samples.
 * Never fabricates synthetic noise when a recording or slice is silent.
 */
export function extractWaveformPeaks(
  buffer: Pick<AudioBuffer, 'numberOfChannels' | 'length' | 'getChannelData'>,
  barCount: number = WAVEFORM_BAR_COUNT,
): number[] {
  const safeCount = Math.max(1, Math.floor(barCount));
  const totalSamples = buffer.length;
  const channelCount = Math.max(1, buffer.numberOfChannels);

  if (totalSamples <= 0) {
    return Array.from({ length: safeCount }, () => SILENT_BAR_HEIGHT);
  }

  const channels: Float32Array[] = [];
  for (let c = 0; c < channelCount; c++) {
    channels.push(buffer.getChannelData(c));
  }

  const rawRms = new Float32Array(safeCount);
  let globalMax = 0;

  for (let idx = 0; idx < safeCount; idx++) {
    const startSample = Math.min(totalSamples - 1, Math.floor((idx * totalSamples) / safeCount));
    const endSample = Math.min(
      totalSamples,
      Math.max(startSample + 1, Math.floor(((idx + 1) * totalSamples) / safeCount)),
    );

    let sumSq = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((endSample - startSample) / 128));

    for (let s = startSample; s < endSample; s += step) {
      let mixedSample = 0;
      for (let c = 0; c < channelCount; c++) {
        mixedSample += channels[c]?.[s] ?? 0;
      }
      mixedSample /= channelCount;
      sumSq += mixedSample * mixedSample;
      count += 1;
    }

    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawRms[idx] = rms;
    if (rms > globalMax) globalMax = rms;
  }

  if (globalMax <= 1e-4) {
    return Array.from({ length: safeCount }, () => SILENT_BAR_HEIGHT);
  }

  const peaks: number[] = [];
  for (let idx = 0; idx < safeCount; idx++) {
    const norm = Math.max(0, Math.min(1, (rawRms[idx] ?? 0) / globalMax));
    const shaped = SILENT_BAR_HEIGHT + (1 - SILENT_BAR_HEIGHT) * Math.pow(norm, 0.72);
    peaks.push(Number(Math.min(1, Math.max(SILENT_BAR_HEIGHT, shaped)).toFixed(4)));
  }

  return peaks;
}

/**
 * Fetches same-origin audio bytes and decodes full PCM frames via Web Audio API,
 * yielding an exact finite duration even for unindexed MediaRecorder WebM streams.
 */
export async function decodeAudioTrack(
  audioUrl: string,
  ctx: Pick<AudioContext, 'decodeAudioData'>,
  signal?: AbortSignal,
): Promise<DecodedAudioAnalysis> {
  const response = await fetch(audioUrl, {
    credentials: 'same-origin',
    signal,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const rawBytes = await response.arrayBuffer();
  const decoded = await ctx.decodeAudioData(rawBytes.slice(0));
  if (!Number.isFinite(decoded.duration) || decoded.duration <= 0) {
    throw new Error('Decoded audio duration is empty.');
  }

  return {
    buffer: decoded,
    peaks: extractWaveformPeaks(decoded, WAVEFORM_BAR_COUNT),
    duration: decoded.duration,
  };
}
