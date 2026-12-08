import 'server-only';
import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { STT_TIMEOUT_MS } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';
import type { SttInput, SttProvider } from '../provider';
import {
  buildClaudeWsUrl,
  chunkPcmBuffer,
  CLAUDE_PROTOCOL,
  CLAUDE_STT_ENDPOINTS,
  ClaudeTranscriptAccumulator,
  createCloseStreamFrame,
  parseClaudeServerMessage,
} from './claude-ws-protocol';
import { transcodeToLinear16Pcm } from './pcm-transcoder';

export interface ClaudeWsConfig {
  organizationUuid?: string;
  cookie?: string;
  userAgent: string;
  language: string;
  sttProvider: string;
  endpointingMs: number;
  utteranceEndMs: number;
}

export class ClaudeWsSttProvider implements SttProvider {
  readonly id = 'claude_ws';

  constructor(private readonly config: ClaudeWsConfig) {}

  async transcribe(input: SttInput) {
    if (
      !this.config.organizationUuid ||
      !this.config.cookie ||
      !this.config.cookie.includes('sessionKey')
    ) {
      return err(
        appError(
          ERROR_CODES.STT_UNCONFIGURED,
          'CLAUDE_ORGANIZATION_UUID and CLAUDE_COOKIE with sessionKey are required.',
          503,
        ),
      );
    }

    let pcm: Buffer;
    try {
      pcm = await transcodeToLinear16Pcm(input.audio, input.mime, input.signal);
    } catch (error) {
      return err(
        appError(
          ERROR_CODES.STT_FAILED,
          error instanceof Error ? error.message : 'Audio transcoding failed.',
          502,
        ),
      );
    }

    const chunks = chunkPcmBuffer(pcm);
    if (chunks.length === 0) {
      return ok({ text: '', confidence: null });
    }

    const wsUrl = buildClaudeWsUrl({
      organizationUuid: this.config.organizationUuid,
      conversationUuid: randomUUID(),
      language: input.locale || this.config.language,
      sttProvider: this.config.sttProvider,
      endpointingMs: this.config.endpointingMs,
      utteranceEndMs: this.config.utteranceEndMs,
    });

    return new Promise<Awaited<ReturnType<SttProvider['transcribe']>>>((resolve) => {
      const accumulator = new ClaudeTranscriptAccumulator();
      let settled = false;
      let closeStreamSent = false;
      let finishTimer: ReturnType<typeof setTimeout> | null = null;

      const scheduleIdleFinish = () => {
        if (settled) return;
        if (finishTimer) clearTimeout(finishTimer);
        finishTimer = setTimeout(finishWithOk, CLAUDE_PROTOCOL.IDLE_SETTLE_MS);
      };

      const ws = new WebSocket(wsUrl, {
        headers: {
          Origin: CLAUDE_STT_ENDPOINTS.BASE_ORIGIN,
          Cookie: this.config.cookie!,
          'User-Agent': this.config.userAgent,
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      const overallTimeout = input.signal
        ? null
        : setTimeout(() => {
            finishWithError(
              appError(ERROR_CODES.STT_TIMEOUT, 'Claude STT WebSocket timed out.', 504),
            );
          }, STT_TIMEOUT_MS);

      const cleanup = () => {
        if (overallTimeout) clearTimeout(overallTimeout);
        if (finishTimer) clearTimeout(finishTimer);
        input.signal?.removeEventListener('abort', onAbort);
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close();
          } catch {}
        }
      };

      const finishWithOk = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ok({ text: accumulator.getText(), confidence: null }));
      };

      const finishWithError = (failure: ReturnType<typeof appError>) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(err(failure));
      };

      const onAbort = () => {
        finishWithError(appError(ERROR_CODES.STT_TIMEOUT, 'Transcription aborted.', 504));
      };

      if (input.signal?.aborted) {
        onAbort();
        return;
      }
      input.signal?.addEventListener('abort', onAbort, { once: true });

      ws.on('open', () => {
        try {
          for (const chunk of chunks) {
            ws.send(chunk);
          }
          ws.send(createCloseStreamFrame());
          closeStreamSent = true;
          scheduleIdleFinish();
        } catch (error) {
          finishWithError(
            appError(
              ERROR_CODES.STT_FAILED,
              error instanceof Error ? error.message : 'Failed sending audio chunks.',
              502,
            ),
          );
        }
      });

      ws.on('message', (raw) => {
        const msg = parseClaudeServerMessage(raw.toString('utf8'));
        if (msg.type === CLAUDE_PROTOCOL.SERVER_ERROR) {
          finishWithError(
            appError(
              ERROR_CODES.STT_FAILED,
              msg.error ?? msg.message ?? 'Claude STT error.',
              502,
            ),
          );
          return;
        }
        if (msg.type === CLAUDE_PROTOCOL.SERVER_TRANSCRIPT_STREAM_END) {
          finishWithOk();
          return;
        }
        accumulator.apply(msg);
        if (closeStreamSent) {
          scheduleIdleFinish();
        }
      });

      ws.on('unexpected-response', (_req, res) => {
        const status = res.statusCode ?? 0;
        res.resume();
        finishWithError(
          appError(
            ERROR_CODES.STT_FAILED,
            `Claude STT WebSocket handshake rejected (HTTP ${status || 'unknown'}).`,
            502,
          ),
        );
      });

      ws.on('close', () => {
        finishWithOk();
      });

      ws.on('error', (error) => {
        finishWithError(
          appError(ERROR_CODES.STT_FAILED, error.message || 'WebSocket connection failed.', 502),
        );
      });
    });
  }
}
