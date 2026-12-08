import { z } from 'zod';

export const CLAUDE_STT_ENDPOINTS = {
  BASE_ORIGIN: 'https://claude.ai',
  STT_WS_URL: 'wss://claude.ai/api/ws/speech_to_text/voice_stream',
} as const;

export const CLAUDE_AUDIO_SPEC = {
  SAMPLE_RATE: 16_000,
  CHANNELS: 1,
  BIT_DEPTH: 16,
  ENCODING: 'linear16',
  BYTES_PER_SAMPLE: 2,
  CHUNK_DURATION_MS: 85,
  CHUNK_SIZE_BYTES: 2720,
  FILTER_HIGHPASS_HZ: 75,
  FILTER_LOWPASS_HZ: 7800,
} as const;

export const CLAUDE_PROTOCOL = {
  CLIENT_PLATFORM: 'web_claude_ai',
  CLIENT_CLOSE_STREAM: 'CloseStream',
  SERVER_TRANSCRIPT_TEXT: 'TranscriptText',
  SERVER_TRANSCRIPT_ENDPOINT: 'TranscriptEndpoint',
  SERVER_TRANSCRIPT_STREAM_END: 'TranscriptStreamEnd',
  SERVER_ERROR: 'Error',
  IDLE_SETTLE_MS: 2500,
} as const;

const claudeServerMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(CLAUDE_PROTOCOL.SERVER_TRANSCRIPT_TEXT),
    data: z.string().default(''),
  }),
  z.object({
    type: z.literal(CLAUDE_PROTOCOL.SERVER_TRANSCRIPT_ENDPOINT),
  }),
  z.object({
    type: z.literal(CLAUDE_PROTOCOL.SERVER_TRANSCRIPT_STREAM_END),
  }),
  z.object({
    type: z.literal(CLAUDE_PROTOCOL.SERVER_ERROR),
    error: z.string().optional(),
    message: z.string().optional(),
  }),
]);

export type ClaudeServerMessage =
  | z.infer<typeof claudeServerMessageSchema>
  | { type: 'UNKNOWN'; data: string | null };

export function parseClaudeServerMessage(raw: string): ClaudeServerMessage {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { type: 'UNKNOWN', data: raw };
  }

  const parsed = claudeServerMessageSchema.safeParse(json);
  if (parsed.success) return parsed.data;
  return { type: 'UNKNOWN', data: null };
}

export function createCloseStreamFrame(): string {
  return JSON.stringify({ type: CLAUDE_PROTOCOL.CLIENT_CLOSE_STREAM });
}

export function normalizeClaudeLanguage(locale: string): string {
  if (locale === 'id-ID' || locale === 'id') return 'id';
  return locale;
}

export function buildClaudeWsUrl(params: {
  organizationUuid: string;
  conversationUuid: string;
  language: string;
  sttProvider: string;
  endpointingMs: number;
  utteranceEndMs: number;
}): string {
  const url = new URL(CLAUDE_STT_ENDPOINTS.STT_WS_URL);
  url.searchParams.set('encoding', CLAUDE_AUDIO_SPEC.ENCODING);
  url.searchParams.set('sample_rate', String(CLAUDE_AUDIO_SPEC.SAMPLE_RATE));
  url.searchParams.set('channels', String(CLAUDE_AUDIO_SPEC.CHANNELS));
  url.searchParams.set('endpointing_ms', String(params.endpointingMs));
  url.searchParams.set('utterance_end_ms', String(params.utteranceEndMs));
  url.searchParams.set('language', normalizeClaudeLanguage(params.language));
  url.searchParams.set('use_conversation_engine', 'true');
  url.searchParams.set('stt_provider', params.sttProvider);
  url.searchParams.set('client_platform', CLAUDE_PROTOCOL.CLIENT_PLATFORM);
  url.searchParams.set('conversation_uuid', params.conversationUuid);
  url.searchParams.set('organization_uuid', params.organizationUuid);
  return url.toString();
}

export function chunkPcmBuffer(pcm: Buffer): Buffer[] {
  const usableLength = pcm.length - (pcm.length % CLAUDE_AUDIO_SPEC.BYTES_PER_SAMPLE);
  if (usableLength <= 0) return [];

  const chunks: Buffer[] = [];
  for (let offset = 0; offset < usableLength; offset += CLAUDE_AUDIO_SPEC.CHUNK_SIZE_BYTES) {
    const end = Math.min(offset + CLAUDE_AUDIO_SPEC.CHUNK_SIZE_BYTES, usableLength);
    chunks.push(pcm.subarray(offset, end));
  }
  return chunks;
}

export class ClaudeTranscriptAccumulator {
  private committed = '';
  private current = '';

  apply(msg: ClaudeServerMessage): void {
    if (msg.type === CLAUDE_PROTOCOL.SERVER_TRANSCRIPT_TEXT) {
      this.current = msg.data;
    } else if (msg.type === CLAUDE_PROTOCOL.SERVER_TRANSCRIPT_ENDPOINT) {
      if (this.current) {
        this.committed = this.committed ? `${this.committed} ${this.current}` : this.current;
        this.current = '';
      }
    }
  }

  getText(): string {
    if (this.current) {
      return (this.committed ? `${this.committed} ${this.current}` : this.current).trim();
    }
    return this.committed.trim();
  }
}
