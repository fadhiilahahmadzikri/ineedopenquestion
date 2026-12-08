import 'server-only';
import { getServerEnv } from '@/shared/lib/env-server';
import type { SttProvider } from './provider';
import { ClaudeWsSttProvider } from './providers/claude-ws';
import { DeepgramSttProvider } from './providers/deepgram';
import { GroqSrtProvider } from './providers/groq-srt';
import { NoneSttProvider } from './providers/none';
import { OpenAiSttProvider } from './providers/openai';
import type { SrtGenerationProvider } from './srt-provider';

export type { SttInput, SttOutput, SttProvider } from './provider';
export type { SrtGenerationInput, SrtGenerationOutput, SrtGenerationProvider } from './srt-provider';
export {
  exportCachedTranscriptService,
  generateSrtFromAudioService,
  type ExportedTranscriptArtifact,
  type GenerateSrtServiceInput,
} from './srt-service.server';
export {
  getCachedGroqTranscription,
  getGroqBudgetOverview,
} from './groq-budget.server';
export type { GroqBudgetOverview } from './groq-types';

export function getSrtProvider(): SrtGenerationProvider {
  const env = getServerEnv();
  return new GroqSrtProvider(env.GROQ_API_KEY);
}

export function getSttProvider(): SttProvider {
  const env = getServerEnv();
  switch (env.STT_PROVIDER) {
    case 'claude_ws':
      return new ClaudeWsSttProvider({
        organizationUuid: env.CLAUDE_ORGANIZATION_UUID,
        cookie: env.CLAUDE_COOKIE,
        userAgent: env.CLAUDE_USER_AGENT,
        language: env.CLAUDE_LANGUAGE,
        sttProvider: env.CLAUDE_STT_PROVIDER,
        endpointingMs: env.CLAUDE_ENDPOINTING_MS,
        utteranceEndMs: env.CLAUDE_UTTERANCE_END_MS,
      });
    case 'deepgram':
      return new DeepgramSttProvider(env.STT_API_KEY);
    case 'openai':
      return new OpenAiSttProvider(env.STT_API_KEY);
    case 'none':
    default:
      return new NoneSttProvider(env.NEXT_PUBLIC_E2E === '1');
  }
}
