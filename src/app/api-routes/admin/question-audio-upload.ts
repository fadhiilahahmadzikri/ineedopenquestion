import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  executePreparedGoogleDriveAudioUpload,
  prepareQuestionAudioGoogleDriveUploadUseCase,
} from '@/features/archive-audio/server';
import { HTTP_HEADERS, QUESTION_AUDIO_CONFIG, QUESTION_NODE_ID_MAX } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { formatFirstZodErrorId } from '@/shared/model';
import {
  getRequestId,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const uploadMetaSchema = z.object({
  questionId: z
    .string()
    .trim()
    .min(1, 'ID pertanyaan wajib diisi.')
    .max(QUESTION_NODE_ID_MAX)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Format ID pertanyaan tidak valid.'),
  destinationId: z.uuid('Format ID konektor Google Drive tidak valid.').optional(),
  interviewId: z.uuid('Format ID wawancara tidak valid.').optional(),
});

function readOptionalFormString(entry: FormDataEntryValue | null): string | undefined {
  if (typeof entry !== 'string') return undefined;
  const trimmed = entry.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function postAdminQuestionAudioUploadGdriveHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Permintaan upload multipart tidak valid.', 400),
      requestId,
    );
  }

  const fileEntry = formData.get('file');
  if (
    !fileEntry ||
    typeof fileEntry === 'string' ||
    typeof (fileEntry as Blob).arrayBuffer !== 'function'
  ) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'File audio wajib dipilih.', 400),
      requestId,
    );
  }

  const audioBlob = fileEntry as File;
  if (audioBlob.size > QUESTION_AUDIO_CONFIG.MAX_BYTES) {
    return problemResponse(
      appError(ERROR_CODES.TOO_LARGE, 'Ukuran file audio melebihi batas maksimal 4 MB.', 413),
      requestId,
    );
  }

  const parsedMeta = uploadMetaSchema.safeParse({
    questionId: readOptionalFormString(formData.get('questionId')) ?? '',
    destinationId: readOptionalFormString(formData.get('destinationId')),
    interviewId: readOptionalFormString(formData.get('interviewId')),
  });
  if (!parsedMeta.success) {
    return problemResponse(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        formatFirstZodErrorId(parsedMeta.error, 'Parameter upload audio tidak valid.'),
        400,
      ),
      requestId,
    );
  }

  const rawBytes = new Uint8Array(await audioBlob.arrayBuffer());
  const prepared = await prepareQuestionAudioGoogleDriveUploadUseCase({
    tenantId: admin.value.tenantId,
    isMasterAdmin: admin.value.isMasterAdmin,
    destinationId: parsedMeta.data.destinationId,
    interviewId: parsedMeta.data.interviewId,
    questionId: parsedMeta.data.questionId,
    bytes: rawBytes,
    declaredMimeType: audioBlob.type ?? '',
    originalFilename: typeof audioBlob.name === 'string' ? audioBlob.name : undefined,
  });

  if (!prepared.ok) {
    return problemResponse(prepared.error, requestId);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const writeEvent = (event: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // Consumer disconnected early.
        }
      };

      const uploadRes = await executePreparedGoogleDriveAudioUpload(
        prepared.value,
        (stage, message) => {
          writeEvent({ type: 'progress', stage, message });
        },
      );

      if (uploadRes.ok) {
        writeEvent({ type: 'done', data: uploadRes.value });
      } else {
        writeEvent({
          type: 'error',
          error: {
            code: uploadRes.error.code,
            message: uploadRes.error.message,
            status: uploadRes.error.status,
            ...(uploadRes.error.details !== undefined
              ? { details: uploadRes.error.details }
              : {}),
          },
        });
      }

      try {
        controller.close();
      } catch {
        // Already closed.
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      [HTTP_HEADERS.CONTENT_TYPE]: 'application/x-ndjson; charset=utf-8',
      [HTTP_HEADERS.CACHE_CONTROL]: 'no-store',
      [HTTP_HEADERS.X_REQUEST_ID]: requestId,
    },
  });
}
