import { createSupabaseBrowserClient, fetchJson } from '@/shared/api';
import { API_ROUTES, AUDIO_BUCKET_NAME, HTTP_HEADERS, MIME_TYPES } from '@/shared/config';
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
): Promise<{ path: string; mime: string; sizeBytes: number }> {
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

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.storage
    .from(AUDIO_BUCKET_NAME)
    .uploadToSignedUrl(signed.path, signed.token, blob, {
      contentType: normalizedMime,
      upsert: true,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  return {
    path: signed.path,
    mime: mime || normalizedMime,
    sizeBytes: blob.size,
  };
}

export async function transcribeUploadedAudio(
  sessionId: string,
  input: { answerId: string; audioPath: string; questionId: string; mime?: string },
): Promise<TranscribeResponse> {
  return fetchJson(API_ROUTES.SESSION_TRANSCRIBE(sessionId), transcribeResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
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
