import { getClientEnv } from '@/shared/config';
import { FakeSpeechEngine } from '@/shared/testing';
import { WebSpeechEngine, type SpeechEngine, type SpeechEvent } from './web-speech-engine';

let testSpeechFactory: ((lang: string, emit: (e: SpeechEvent) => void) => SpeechEngine) | null =
  null;

export function registerSpeechEngineForTest(
  factory: ((lang: string, emit: (e: SpeechEvent) => void) => SpeechEngine) | null,
): void {
  testSpeechFactory = factory;
}

export function isSpeechEngineAvailable(): boolean {
  if (testSpeechFactory) return true;
  if (getClientEnv().NEXT_PUBLIC_E2E === '1') return true;
  return WebSpeechEngine.isSupported();
}

export function createSpeechEngine(
  lang: string,
  emit: (event: SpeechEvent) => void,
): SpeechEngine {
  if (testSpeechFactory) return testSpeechFactory(lang, emit);
  if (getClientEnv().NEXT_PUBLIC_E2E === '1') {
    const scripted =
      typeof window !== 'undefined'
        ? (window as unknown as { __E2E_TRANSCRIPT__?: string }).__E2E_TRANSCRIPT__
        : undefined;
    return new FakeSpeechEngine(emit, scripted);
  }
  return new WebSpeechEngine(lang, emit);
}
