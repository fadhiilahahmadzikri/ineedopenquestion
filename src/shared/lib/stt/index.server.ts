import 'server-only';
import { getServerEnv } from '@/shared/lib/env-server';
import { hasTenantGroqConnectors } from './groq-pool.server';
import type { SttProvider } from './provider';
import { ClaudeWsSttProvider } from './providers/claude-ws';
import { DeepgramSttProvider } from './providers/deepgram';
import { GroqSrtProvider } from './providers/groq-srt';
import { GroqWhisperSttProvider } from './providers/groq-whisper-stt';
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
export {
  createSttConnector,
  deleteSttConnector,
  listTenantSttOverview,
  testGroqApiKeyConnectivity,
  testSavedSttConnector,
  updateSttConnector,
  updateTenantSttSettings,
  type GroqConnectivityTestResult,
} from './groq-connectors.repo.server';
export type {
  GroqBudgetOverview,
  MaskedSttConnector,
  SttConnectorHealth,
  SttConnectorProviderId,
  TenantSttConnectorsOverview,
} from './groq-types';

export function getSrtProvider(tenantId?: string): SrtGenerationProvider {
  return new GroqSrtProvider({ tenantId });
}

export function getSttProvider(tenantId?: string): SttProvider {
  const env = getServerEnv();
  switch (env.STT_PROVIDER) {
    case 'groq':
      return new GroqWhisperSttProvider(tenantId);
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

export async function resolveSttProviderForTenant(tenantId?: string): Promise<SttProvider> {
  if (tenantId && (await hasTenantGroqConnectors(tenantId))) {
    return new GroqWhisperSttProvider(tenantId);
  }
  return getSttProvider(tenantId);
}
