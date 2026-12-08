import type { IncomingMessage } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';
import { ClaudeWsSttProvider } from './claude-ws';
import {
  buildClaudeWsUrl,
  chunkPcmBuffer,
  CLAUDE_AUDIO_SPEC,
  CLAUDE_PROTOCOL,
  ClaudeTranscriptAccumulator,
  createCloseStreamFrame,
  parseClaudeServerMessage,
} from './claude-ws-protocol';

vi.mock('server-only', () => ({}));

const { mockWsInstances, transcodeMock } = vi.hoisted(() => ({
  mockWsInstances: [] as Array<{
    emit: (event: string | symbol, ...args: unknown[]) => boolean;
    send: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
    readyState: number;
  }>,
  transcodeMock: vi.fn(),
}));

vi.mock('./pcm-transcoder', () => ({
  transcodeToLinear16Pcm: (...args: unknown[]) => transcodeMock(...args),
}));

vi.mock('ws', async () => {
  const { EventEmitter } = await import('node:events');
  class MockWebSocket extends EventEmitter {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    readyState = MockWebSocket.OPEN;
    send = vi.fn();
    close = vi.fn(() => {
      this.readyState = 3;
      this.emit('close');
    });

    constructor() {
      super();
      mockWsInstances.push(this);
    }
  }
  return { default: MockWebSocket };
});

describe('Claude WS STT protocol (ported from antropic-mic)', () => {
  it('builds WebSocket URL with exact Deepgram Nova-3 & linear16 query params', () => {
    const url = new URL(
      buildClaudeWsUrl({
        organizationUuid: '5dbc4abd-4804-4c1d-b51a-257e1d57a111',
        conversationUuid: '7bfe1caa-d8e5-455c-9932-0f8bb309053d',
        language: 'id-ID',
        sttProvider: 'deepgram-nova3',
        endpointingMs: 300,
        utteranceEndMs: 1000,
      }),
    );

    expect(url.origin).toBe('wss://claude.ai');
    expect(url.searchParams.get('encoding')).toBe('linear16');
    expect(url.searchParams.get('sample_rate')).toBe('16000');
    expect(url.searchParams.get('channels')).toBe('1');
    expect(url.searchParams.get('language')).toBe('id');
    expect(url.searchParams.get('stt_provider')).toBe('deepgram-nova3');
    expect(url.searchParams.get('client_platform')).toBe('web_claude_ai');
  });

  it('chunks linear16 PCM buffer into 2720-byte frames with 2-byte alignment', () => {
    const pcm = Buffer.alloc(CLAUDE_AUDIO_SPEC.CHUNK_SIZE_BYTES * 2 + 11);
    const chunks = chunkPcmBuffer(pcm);
    expect(chunks).toHaveLength(3);
    expect(chunks[0]?.length).toBe(2720);
    expect(chunks[1]?.length).toBe(2720);
    expect(chunks[2]?.length).toBe(10); // 11 trimmed to 10 (even 16-bit PCM alignment)
  });

  it('parses server messages and accumulates TranscriptText / TranscriptEndpoint cleanly', () => {
    const acc = new ClaudeTranscriptAccumulator();
    acc.apply(parseClaudeServerMessage('{"type":"TranscriptText","data":"Halo"}'));
    acc.apply(parseClaudeServerMessage('{"type":"TranscriptText","data":"Halo nama saya"}'));
    acc.apply(parseClaudeServerMessage('{"type":"TranscriptEndpoint"}'));
    acc.apply(parseClaudeServerMessage('{"type":"TranscriptText","data":"Ahmad"}'));

    expect(acc.getText()).toBe('Halo nama saya Ahmad');
    expect(JSON.parse(createCloseStreamFrame())).toEqual({
      type: CLAUDE_PROTOCOL.CLIENT_CLOSE_STREAM,
    });
  });
});

describe('ClaudeWsSttProvider runtime behavior', () => {
  const baseConfig = {
    organizationUuid: '5dbc4abd-4804-4c1d-b51a-257e1d57a111',
    cookie: 'sessionKey=sk-ant-sid01-test',
    userAgent: 'Mozilla/5.0',
    language: 'id-ID',
    sttProvider: 'deepgram-nova3',
    endpointingMs: 300,
    utteranceEndMs: 1000,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockWsInstances.length = 0;
    transcodeMock.mockResolvedValue(Buffer.alloc(CLAUDE_AUDIO_SPEC.CHUNK_SIZE_BYTES));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns stt_unconfigured when organizationUuid or sessionKey cookie is missing', async () => {
    const provider = new ClaudeWsSttProvider({ ...baseConfig, cookie: 'cf_clearance=only' });
    const res = await provider.transcribe({
      audio: new ArrayBuffer(16),
      mime: 'audio/webm',
      locale: 'id-ID',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.STT_UNCONFIGURED);
      expect(res.error.status).toBe(503);
    }
  });

  it('surfaces HTTP status when handshake is rejected with unexpected-response', async () => {
    const provider = new ClaudeWsSttProvider(baseConfig);
    const pending = provider.transcribe({
      audio: new ArrayBuffer(64),
      mime: 'audio/webm',
      locale: 'id-ID',
    });

    await vi.waitFor(() => {
      expect(mockWsInstances).toHaveLength(1);
    });

    const fakeRes = { statusCode: 403, resume: vi.fn() } as unknown as IncomingMessage;
    mockWsInstances[0]!.emit('unexpected-response', {}, fakeRes);

    const res = await pending;
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.STT_FAILED);
      expect(res.error.message).toContain('HTTP 403');
    }
    expect(fakeRes.resume).toHaveBeenCalledTimes(1);
  });

  it('extends idle settle timer when transcript messages arrive after CloseStream', async () => {
    vi.useFakeTimers();
    const provider = new ClaudeWsSttProvider(baseConfig);
    const pending = provider.transcribe({
      audio: new ArrayBuffer(64),
      mime: 'audio/webm',
      locale: 'id-ID',
    });

    await vi.waitFor(() => {
      expect(mockWsInstances).toHaveLength(1);
    });

    const ws = mockWsInstances[0]!;
    ws.emit('open');

    // Advance 2000ms (< 2500ms), emit a late transcript chunk, which should reset the 2500ms idle timer
    await vi.advanceTimersByTimeAsync(2000);
    ws.emit('message', Buffer.from('{"type":"TranscriptText","data":"Halo"}'));
    await vi.advanceTimersByTimeAsync(1500);
    ws.emit('message', Buffer.from('{"type":"TranscriptEndpoint"}'));
    ws.emit('message', Buffer.from('{"type":"TranscriptText","data":"dunia"}'));
    await vi.advanceTimersByTimeAsync(CLAUDE_PROTOCOL.IDLE_SETTLE_MS);

    const res = await pending;
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.text).toBe('Halo dunia');
    }
  });

  it('settles immediately when TranscriptStreamEnd arrives', async () => {
    const provider = new ClaudeWsSttProvider(baseConfig);
    const pending = provider.transcribe({
      audio: new ArrayBuffer(64),
      mime: 'audio/webm',
      locale: 'id-ID',
    });

    await vi.waitFor(() => {
      expect(mockWsInstances).toHaveLength(1);
    });

    const ws = mockWsInstances[0]!;
    ws.emit('open');
    ws.emit('message', Buffer.from('{"type":"TranscriptText","data":"Langsung selesai"}'));
    ws.emit('message', Buffer.from('{"type":"TranscriptStreamEnd"}'));

    const res = await pending;
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.text).toBe('Langsung selesai');
    }
    expect(ws.close).toHaveBeenCalledTimes(1);
  });
});
