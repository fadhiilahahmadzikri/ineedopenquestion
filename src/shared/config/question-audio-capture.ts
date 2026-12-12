export type QuestionAudioExportFormat = 'mp3' | 'wav' | 'webm' | 'm4a' | 'ogg';

export type QuestionAudioVadEngineId = 'auto' | 'silero-vad-v5' | 'spectral-goertzel';

export type QuestionAudioCaptureSourceMode = 'tab' | 'mic';

export interface QuestionAudioExportFormatSpec {
  id: QuestionAudioExportFormat;
  label: string;
  extension: string;
  mimeType: string;
  bitrate?: string;
}

export const QUESTION_AUDIO_CAPTURE_CONFIG = {
  DEFAULT_SOURCE_MODE: 'tab' as QuestionAudioCaptureSourceMode,
  DEFAULT_VAD_ENGINE: 'auto' as QuestionAudioVadEngineId,
  DEFAULT_DRIVE_FORMAT: 'mp3' as QuestionAudioExportFormat,
  MAX_CAPTURE_SECONDS: 180,
  MAX_RAW_UPLOAD_BYTES: 10 * 1024 * 1024, // 10 MiB raw capture ceiling for server transcoding
  TARGET_SAMPLE_RATE: 16_000,
  SILERO_FRAME_SAMPLES: 512, // 32 ms per frame at 16 kHz for Silero VAD v5
  SILERO_CONTEXT_SAMPLES: 64,
  SILERO_MODEL_URL: '/vad/silero_vad_v5.onnx',
  ORT_WASM_BASE_PATH: '/vad/ort/',
  SILERO_POSITIVE_THRESHOLD: 0.45,
  SILERO_NEGATIVE_THRESHOLD: 0.30,
  SILERO_MIN_SPEECH_MS: 96,
  SILERO_REDEMPTION_MS: 220,
  SPECTRAL_FRAME_MS: 10,
  SPECTRAL_WINDOW_MS: 20,
  SPECTRAL_GOERTZEL_FREQS_HZ: [300, 600, 1000, 1600, 2400, 3200] as readonly number[],
  SPECTRAL_MIN_ACTIVE_FRAMES: 3, // >= 30 ms consecutive vocal energy avoids impulse mouse clicks
  SPECTRAL_ABS_MIN_RMS: 0.004,
  SPECTRAL_NOISE_PERCENTILE: 0.15,
  SPECTRAL_NOISE_MULTIPLIER: 3.2,
  PRE_ROLL_MS: 55,
  POST_ROLL_MS: 110,
  FADE_IN_MS: 6,
  FADE_OUT_MS: 12,
  CROSSFADE_MS: 12,
  MIN_KEPT_SEGMENT_MS: 120,
  WORKBENCH_BAR_COUNT: 96,
  NORMALIZE_FILTER: 'highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11',
  TRANSCODE_TIMEOUT_MS: 45_000,
} as const;

export const QUESTION_AUDIO_EXPORT_FORMATS: Record<
  QuestionAudioExportFormat,
  QuestionAudioExportFormatSpec
> = {
  mp3: {
    id: 'mp3',
    label: 'MP3',
    extension: 'mp3',
    mimeType: 'audio/mpeg',
    bitrate: '128k',
  },
  wav: {
    id: 'wav',
    label: 'WAV',
    extension: 'wav',
    mimeType: 'audio/wav',
  },
  webm: {
    id: 'webm',
    label: 'WebM',
    extension: 'webm',
    mimeType: 'audio/webm',
    bitrate: '96k',
  },
  m4a: {
    id: 'm4a',
    label: 'M4A',
    extension: 'm4a',
    mimeType: 'audio/mp4',
    bitrate: '128k',
  },
  ogg: {
    id: 'ogg',
    label: 'OGG',
    extension: 'ogg',
    mimeType: 'audio/ogg',
    bitrate: '96k',
  },
} as const;

export const QUESTION_AUDIO_EXPORT_FORMAT_LIST: readonly QuestionAudioExportFormatSpec[] = [
  QUESTION_AUDIO_EXPORT_FORMATS.mp3,
  QUESTION_AUDIO_EXPORT_FORMATS.wav,
  QUESTION_AUDIO_EXPORT_FORMATS.webm,
  QUESTION_AUDIO_EXPORT_FORMATS.m4a,
  QUESTION_AUDIO_EXPORT_FORMATS.ogg,
];
