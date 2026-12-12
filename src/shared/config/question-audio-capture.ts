export type QuestionAudioExportFormat = 'mp3' | 'wav' | 'webm' | 'm4a' | 'ogg' | 'flac';

export type QuestionAudioVadEngineId = 'auto' | 'silero-vad-v5' | 'spectral-goertzel';

export type QuestionAudioVadMode = 'span' | 'multi';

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
  flac: {
    id: 'flac',
    label: 'FLAC',
    extension: 'flac',
    mimeType: 'audio/flac',
  },
} as const;

export const QUESTION_AUDIO_EXPORT_FORMAT_LIST: readonly QuestionAudioExportFormatSpec[] = [
  QUESTION_AUDIO_EXPORT_FORMATS.mp3,
  QUESTION_AUDIO_EXPORT_FORMATS.wav,
  QUESTION_AUDIO_EXPORT_FORMATS.webm,
  QUESTION_AUDIO_EXPORT_FORMATS.m4a,
  QUESTION_AUDIO_EXPORT_FORMATS.ogg,
  QUESTION_AUDIO_EXPORT_FORMATS.flac,
];

export const SOUND_STUDIO_LIMITS = {
  MIN_CLIP_SEC: 0.12,
  MERGE_GAP_THRESHOLD_SEC: 0.04,
  MIN_VISIBLE_WINDOW_SEC: 0.4,
  MAX_ZOOM_FACTOR: 32,
  ZOOM_STEP_MULTIPLIER: 1.35,
  ARROW_SEEK_STEP_SEC: 0.25,
  ARROW_SEEK_COARSE_SEC: 1.5,
  HEADROOM_CEILING_LINEAR: 0.95,
  DEFAULT_GAIN_SCALE: 1,
  MIN_GAIN_SCALE: 0.25,
  MAX_GAIN_SCALE: 1.5,
  DEFAULT_MP3_BITRATE_KBPS: 128,
  DEFAULT_CHANNEL_COUNT: 1 as 1 | 2,
  MP3_BITRATES: [96, 128, 160, 192, 256, 320] as const,
  CANVAS_WAVEFORM_BUCKETS: 160,
  MAX_HISTORY_ITEMS: 25,
  HISTORY_DB_KEY: 'oq_sound_studio_history_v1',
} as const;
