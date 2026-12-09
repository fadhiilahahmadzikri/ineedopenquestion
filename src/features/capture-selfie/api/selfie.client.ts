'use client';

import { fetchJson, uploadBlobWithInstruction } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import {
  selfieCommitResponseSchema,
  selfieUploadResponseSchema,
  type SelfieCommitResponse,
} from './contracts';

export async function uploadAndCommitSelfieClient(
  sessionId: string,
  blob: Blob,
  mime: 'image/webp' | 'image/jpeg' | 'image/png',
): Promise<SelfieCommitResponse> {
  const instruction = await fetchJson(
    API_ROUTES.SESSION_SELFIE_UPLOAD(sessionId),
    selfieUploadResponseSchema,
    {
      method: 'POST',
      body: JSON.stringify({
        mime,
        sizeBytes: blob.size,
      }),
    },
  );

  await uploadBlobWithInstruction(instruction, blob, mime);

  return fetchJson(API_ROUTES.SESSION_SELFIE(sessionId), selfieCommitResponseSchema, {
    method: 'POST',
    body: JSON.stringify({
      provider: instruction.provider,
      path: instruction.path,
    }),
  });
}
