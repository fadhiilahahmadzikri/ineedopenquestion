import { describe, expect, it } from 'vitest';
import {
  buildClaudeWsUrl,
  chunkPcmBuffer,
  CLAUDE_AUDIO_SPEC,
  CLAUDE_PROTOCOL,
  ClaudeTranscriptAccumulator,
  createCloseStreamFrame,
  parseClaudeServerMessage,
} from './claude-ws-protocol';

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
