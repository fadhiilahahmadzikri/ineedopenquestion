import { fetchJson, uploadBlobWithInstruction, type StorageProviderId } from '@/shared/api';
import { API_ROUTES, HTTP_HEADERS, MIME_TYPES } from '@/shared/config';
import { baseMime } from '@/shared/lib/voice';
import {
  audioUploadResponseSchema,
  transcribeResponseSchema,
  type TranscribeResponse,
} from './contracts';

export async function uploadAnswerAudio(
  sessionId: string,
  answerId: string,
  blob: Blob,
  mime: string,
): Promise<{ provider: StorageProviderId; path: string; mime: string; sizeBytes: number }> {
  const normalizedMime = baseMime(mime || blob.type || 'audio/webm');
  const signed = await fetchJson(
    API_ROUTES.SESSION_AUDIO_UPLOAD(sessionId),
    audioUploadResponseSchema,
    {
      method: 'POST',
      body: JSON.stringify({
        answerId,
        mime: normalizedMime,
        sizeBytes: blob.size,
      }),
    },
  );

  await uploadBlobWithInstruction(signed, blob, normalizedMime);

  return {
    provider: signed.provider,
    path: signed.path,
    mime: mime || normalizedMime,
    sizeBytes: blob.size,
  };
}

export async function transcribeLiveAudioChunk(
  sessionId: string,
  wavBlob: Blob,
  signal?: AbortSignal,
): Promise<TranscribeResponse> {
  return fetchJson(API_ROUTES.SESSION_TRANSCRIBE_LIVE(sessionId), transcribeResponseSchema, {
    method: 'POST',
    headers: { [HTTP_HEADERS.CONTENT_TYPE]: MIME_TYPES.AUDIO_WAV },
    body: wavBlob,
    signal,
  });
}
