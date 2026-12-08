import { describe, expect, it } from 'vitest';
import { resolveDefaultCaptureStrategy } from './voice-capability-matrix';

describe('resolveDefaultCaptureStrategy', () => {
  it('uses server-STT audio_only strategy across android, ios, and desktop', () => {
    expect(resolveDefaultCaptureStrategy('android', true)).toBe('audio_only');
    expect(resolveDefaultCaptureStrategy('android', false)).toBe('audio_only');
    expect(resolveDefaultCaptureStrategy('ios', true)).toBe('audio_only');
    expect(resolveDefaultCaptureStrategy('ios', false)).toBe('audio_only');
    expect(resolveDefaultCaptureStrategy('desktop', true)).toBe('audio_only');
    expect(resolveDefaultCaptureStrategy('desktop', false)).toBe('audio_only');
  });

  it('allows explicit overrideStrategy (used by E2E FakeSpeechEngine)', () => {
    expect(resolveDefaultCaptureStrategy('android', true, 'concurrent')).toBe('concurrent');
  });
});
