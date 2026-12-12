import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  type QuestionAudioVadEngineId,
} from '@/shared/config';

export type ResolvedVadEngineId = 'silero-vad-v5' | 'spectral-goertzel';

export interface SpeechSegment {
  startSec: number;
  endSec: number;
  avgProbability: number;
}

export interface SpeechBoundsDetectionResult {
  engineUsed: ResolvedVadEngineId;
  hasSpeech: boolean;
  trimStartSec: number;
  trimEndSec: number;
  totalDurationSec: number;
  speechSegments: readonly SpeechSegment[];
  frameProbabilities: readonly number[];
  frameStepSec: number;
}

export interface SpeechBoundsDetector {
  readonly engineId: ResolvedVadEngineId;
  detect(monoPcm: Float32Array, sampleRate: number): Promise<SpeechBoundsDetectionResult>;
}

/** Resamples a mono Float32 signal cleanly to any target sample rate via linear interpolation. */
export function resampleMonoPcm(
  samples: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  if (samples.length === 0 || fromRate <= 0 || toRate <= 0 || fromRate === toRate) {
    return samples;
  }
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const lo = Math.min(samples.length - 1, Math.floor(srcIdx));
    const hi = Math.min(samples.length - 1, lo + 1);
    const frac = srcIdx - lo;
    const v0 = samples[lo] ?? 0;
    const v1 = samples[hi] ?? v0;
    out[i] = v0 + (v1 - v0) * frac;
  }
  return out;
}

interface HysteresisBoundsOptions {
  engineUsed: ResolvedVadEngineId;
  frameStepSec: number;
  totalDurationSec: number;
  positiveThreshold: number;
  negativeThreshold: number;
  minSpeechMs: number;
  redemptionMs: number;
  preRollMs: number;
  postRollMs: number;
}

/**
 * Hysteresis speech-segment aggregator shared by neural Silero VAD and spectral energy engines
 * so start/end trim precision, anti-jitter redemption, and pre/post-roll behave uniformly.
 */
export function computeSpeechBoundsFromFrameScores(
  frameScores: Float32Array,
  opts: HysteresisBoundsOptions,
): SpeechBoundsDetectionResult {
  const totalSec = Math.max(0, opts.totalDurationSec);
  const frameMs = opts.frameStepSec * 1000;
  const minFrames = Math.max(1, Math.ceil(opts.minSpeechMs / frameMs));
  const maxSilentRedemptionFrames = Math.max(0, Math.round(opts.redemptionMs / frameMs));

  const segments: SpeechSegment[] = [];
  let inSpeech = false;
  let segStartFrame = 0;
  let lastPositiveFrame = 0;
  let silentStreak = 0;
  let probSum = 0;
  let activeFramesCount = 0;

  const finalizeSegment = (endFrameInclusive: number) => {
    const lengthFrames = endFrameInclusive - segStartFrame + 1;
    if (lengthFrames >= minFrames && activeFramesCount > 0) {
      segments.push({
        startSec: Number(Math.max(0, segStartFrame * opts.frameStepSec).toFixed(3)),
        endSec: Number(Math.min(totalSec, (endFrameInclusive + 1) * opts.frameStepSec).toFixed(3)),
        avgProbability: Number((probSum / lengthFrames).toFixed(3)),
      });
    }
    inSpeech = false;
    silentStreak = 0;
    probSum = 0;
    activeFramesCount = 0;
  };

  for (let i = 0; i < frameScores.length; i++) {
    const p = frameScores[i] ?? 0;
    if (!inSpeech) {
      if (p >= opts.positiveThreshold) {
        inSpeech = true;
        segStartFrame = i;
        lastPositiveFrame = i;
        silentStreak = 0;
        probSum = p;
        activeFramesCount = 1;
      }
      continue;
    }

    probSum += p;
    if (p >= opts.positiveThreshold) {
      lastPositiveFrame = i;
      silentStreak = 0;
      activeFramesCount++;
    } else if (p >= opts.negativeThreshold) {
      silentStreak = 0;
      activeFramesCount++;
    } else {
      silentStreak++;
      if (silentStreak > maxSilentRedemptionFrames) {
        finalizeSegment(lastPositiveFrame);
      }
    }
  }

  if (inSpeech) {
    finalizeSegment(lastPositiveFrame);
  }

  if (segments.length === 0) {
    return {
      engineUsed: opts.engineUsed,
      hasSpeech: false,
      trimStartSec: 0,
      trimEndSec: Number(totalSec.toFixed(3)),
      totalDurationSec: Number(totalSec.toFixed(3)),
      speechSegments: [],
      frameProbabilities: Array.from(frameScores),
      frameStepSec: opts.frameStepSec,
    };
  }

  const firstSeg = segments[0]!;
  const lastSeg = segments[segments.length - 1]!;
  const trimStartSec = Number(Math.max(0, firstSeg.startSec - opts.preRollMs / 1000).toFixed(3));
  const trimEndSec = Number(
    Math.min(totalSec, Math.max(trimStartSec + 0.05, lastSeg.endSec + opts.postRollMs / 1000)).toFixed(3),
  );

  return {
    engineUsed: opts.engineUsed,
    hasSpeech: true,
    trimStartSec,
    trimEndSec,
    totalDurationSec: Number(totalSec.toFixed(3)),
    speechSegments: segments,
    frameProbabilities: Array.from(frameScores),
    frameStepSec: opts.frameStepSec,
  };
}

/** Deterministic vocal-band Goertzel + adaptive RMS speech bounds detector (0-WASM fallback & unit engine). */
export class SpectralEnergySpeechDetector implements SpeechBoundsDetector {
  readonly engineId = 'spectral-goertzel' as const;

  detect(monoPcm: Float32Array, sampleRate: number): Promise<SpeechBoundsDetectionResult> {
    const safeRate = Math.max(8_000, sampleRate);
    const totalDurationSec = monoPcm.length / safeRate;
    const hopSamples = Math.max(
      1,
      Math.round((safeRate * QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_FRAME_MS) / 1000),
    );
    const windowSamples = Math.max(
      hopSamples,
      Math.round((safeRate * QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_WINDOW_MS) / 1000),
    );
    const frameStepSec = hopSamples / safeRate;
    const frameCount = Math.max(1, Math.ceil(monoPcm.length / hopSamples));

    const goertzelCoeffs = QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_GOERTZEL_FREQS_HZ.map((freq) => {
      const k = Math.round((windowSamples * freq) / safeRate);
      const omega = (2 * Math.PI * k) / windowSamples;
      return 2 * Math.cos(omega);
    });

    const rawStrengths = new Float32Array(frameCount);
    const sortedStrengths: number[] = [];

    for (let f = 0; f < frameCount; f++) {
      const start = f * hopSamples;
      const end = Math.min(monoPcm.length, start + windowSamples);
      const len = end - start;
      if (len <= 0) continue;

      let sumSq = 0;
      let dcSum = 0;
      for (let i = start; i < end; i++) {
        const s = monoPcm[i] ?? 0;
        dcSum += s;
      }
      const dcMean = dcSum / len;

      for (let i = start; i < end; i++) {
        const centered = (monoPcm[i] ?? 0) - dcMean;
        sumSq += centered * centered;
      }
      const rms = Math.sqrt(sumSq / len);

      let vocalEnergySum = 0;
      for (const coeff of goertzelCoeffs) {
        let q1 = 0;
        let q2 = 0;
        for (let i = 0; i < len; i++) {
          const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, len - 1)));
          const sample = ((monoPcm[start + i] ?? 0) - dcMean) * hann;
          const q0 = coeff * q1 - q2 + sample;
          q2 = q1;
          q1 = q0;
        }
        const power = Math.max(0, q1 * q1 + q2 * q2 - coeff * q1 * q2) / Math.max(1, len * len);
        vocalEnergySum += Math.sqrt(power);
      }

      const avgVocalMag = vocalEnergySum / Math.max(1, goertzelCoeffs.length);
      const combinedStrength = rms * 0.65 + avgVocalMag * 0.35;
      rawStrengths[f] = combinedStrength;
      sortedStrengths.push(combinedStrength);
    }

    sortedStrengths.sort((a, b) => a - b);
    const noiseIdx = Math.min(
      sortedStrengths.length - 1,
      Math.floor(sortedStrengths.length * QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_NOISE_PERCENTILE),
    );
    const noiseFloor = sortedStrengths[noiseIdx] ?? 0;
    const gateThreshold = Math.max(
      QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_ABS_MIN_RMS,
      noiseFloor * QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_NOISE_MULTIPLIER,
    );

    const frameScores = new Float32Array(frameCount);
    for (let f = 0; f < frameCount; f++) {
      const ratio = rawStrengths[f]! / Math.max(1e-6, gateThreshold);
      frameScores[f] = Math.min(1, Math.max(0, ratio * 0.5));
    }

    return Promise.resolve(
      computeSpeechBoundsFromFrameScores(frameScores, {
        engineUsed: this.engineId,
        frameStepSec,
        totalDurationSec,
        positiveThreshold: 0.5,
        negativeThreshold: 0.32,
        minSpeechMs:
          QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_MIN_ACTIVE_FRAMES *
          QUESTION_AUDIO_CAPTURE_CONFIG.SPECTRAL_FRAME_MS,
        redemptionMs: QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_REDEMPTION_MS,
        preRollMs: QUESTION_AUDIO_CAPTURE_CONFIG.PRE_ROLL_MS,
        postRollMs: QUESTION_AUDIO_CAPTURE_CONFIG.POST_ROLL_MS,
      }),
    );
  }
}

type OrtModuleType = typeof import('onnxruntime-web/wasm');
type OrtInferenceSession = import('onnxruntime-web/wasm').InferenceSession;

interface LoadedSileroSession {
  ort: OrtModuleType;
  session: OrtInferenceSession;
}

let cachedSileroPromise: Promise<LoadedSileroSession> | null = null;

async function getLazySileroSession(): Promise<LoadedSileroSession> {
  if (typeof window === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('Silero VAD hanya berjalan di lingkungan browser dengan WebAssembly.');
  }

  if (!cachedSileroPromise) {
    cachedSileroPromise = (async () => {
      const ort = await import('onnxruntime-web/wasm');
      ort.env.wasm.wasmPaths = QUESTION_AUDIO_CAPTURE_CONFIG.ORT_WASM_BASE_PATH;
      ort.env.wasm.numThreads = 1;

      const modelRes = await fetch(QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_MODEL_URL, {
        credentials: 'same-origin',
      });
      if (!modelRes.ok) {
        throw new Error(`Gagal memuat model Silero VAD (${modelRes.status}).`);
      }

      const modelBytes = new Uint8Array(await modelRes.arrayBuffer());
      const session = await ort.InferenceSession.create(modelBytes, {
        executionProviders: ['wasm'],
      });
      return { ort, session };
    })().catch((error) => {
      cachedSileroPromise = null;
      throw error;
    });
  }

  return cachedSileroPromise;
}

/** Lazy self-hosted Silero VAD v5 detector running 512-sample (32 ms) ONNX inference at 16 kHz. */
export class SileroVadSpeechDetector implements SpeechBoundsDetector {
  readonly engineId = 'silero-vad-v5' as const;

  async detect(monoPcm: Float32Array, sampleRate: number): Promise<SpeechBoundsDetectionResult> {
    const safeRate = Math.max(8_000, sampleRate);
    const totalDurationSec = monoPcm.length / safeRate;
    const resampled = resampleMonoPcm(
      monoPcm,
      safeRate,
      QUESTION_AUDIO_CAPTURE_CONFIG.TARGET_SAMPLE_RATE,
    );

    const frameSamples = QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_FRAME_SAMPLES;
    const contextSamples = QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_CONTEXT_SAMPLES;
    const frameStepSec = frameSamples / QUESTION_AUDIO_CAPTURE_CONFIG.TARGET_SAMPLE_RATE;

    const { ort, session } = await getLazySileroSession();
    const frameCount = Math.max(1, Math.ceil(resampled.length / frameSamples));
    const frameScores = new Float32Array(frameCount);

    let stateTensor: import('onnxruntime-web/wasm').Tensor = new ort.Tensor(
      'float32',
      new Float32Array(2 * 1 * 128),
      [2, 1, 128],
    );
    const srTensor = new ort.Tensor(
      'int64',
      BigInt64Array.from([BigInt(QUESTION_AUDIO_CAPTURE_CONFIG.TARGET_SAMPLE_RATE)]),
      [1],
    );
    let context = new Float32Array(contextSamples);

    try {
      for (let f = 0; f < frameCount; f++) {
        const offset = f * frameSamples;
        const frame = new Float32Array(frameSamples);
        const sliceEnd = Math.min(resampled.length, offset + frameSamples);
        if (sliceEnd > offset) {
          frame.set(resampled.subarray(offset, sliceEnd), 0);
        }

        const withContext = new Float32Array(contextSamples + frameSamples);
        withContext.set(context, 0);
        withContext.set(frame, contextSamples);
        context = frame.slice(-contextSamples);

        const inputTensor = new ort.Tensor('float32', withContext, [1, withContext.length]);
        const outputs = await session.run({
          input: inputTensor,
          state: stateTensor,
          sr: srTensor,
        });
        inputTensor.dispose();

        const nextState = outputs.stateN;
        const outputTensor = outputs.output;
        if (!nextState || !outputTensor?.data) {
          throw new Error('Output Silero VAD v5 tidak valid.');
        }

        stateTensor.dispose();
        stateTensor = nextState;
        const prob = Number(outputTensor.data[0] ?? 0);
        outputTensor.dispose();
        frameScores[f] = Number.isFinite(prob) ? prob : 0;
      }
    } finally {
      stateTensor.dispose();
      srTensor.dispose();
    }

    return computeSpeechBoundsFromFrameScores(frameScores, {
      engineUsed: this.engineId,
      frameStepSec,
      totalDurationSec,
      positiveThreshold: QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_POSITIVE_THRESHOLD,
      negativeThreshold: QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_NEGATIVE_THRESHOLD,
      minSpeechMs: QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_MIN_SPEECH_MS,
      redemptionMs: QUESTION_AUDIO_CAPTURE_CONFIG.SILERO_REDEMPTION_MS,
      preRollMs: QUESTION_AUDIO_CAPTURE_CONFIG.PRE_ROLL_MS,
      postRollMs: QUESTION_AUDIO_CAPTURE_CONFIG.POST_ROLL_MS,
    });
  }
}

const sileroDetector = new SileroVadSpeechDetector();
const spectralDetector = new SpectralEnergySpeechDetector();

/** Runs multi-engine VAD detection (`auto`, `silero-vad-v5`, or `spectral-goertzel`). */
export async function detectSpeechTrimBoundsWithVad(input: {
  monoPcm: Float32Array;
  sampleRate: number;
  engine?: QuestionAudioVadEngineId;
}): Promise<SpeechBoundsDetectionResult> {
  const mode = input.engine ?? QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_VAD_ENGINE;
  if (mode === 'spectral-goertzel') {
    return spectralDetector.detect(input.monoPcm, input.sampleRate);
  }
  if (mode === 'silero-vad-v5') {
    return sileroDetector.detect(input.monoPcm, input.sampleRate);
  }

  try {
    return await sileroDetector.detect(input.monoPcm, input.sampleRate);
  } catch {
    return spectralDetector.detect(input.monoPcm, input.sampleRate);
  }
}
