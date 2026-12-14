import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES, EXPORT_CONFIG, INPUT_METHOD_VALUES } from '@/shared/config';
import type { ExportSessionsPagePayload } from '../lib/export-types';

const exportAnswerRecordSchema = z.object({
  answerId: z.string(),
  questionNumber: z.number(),
  questionId: z.string(),
  questionPrompt: z.string(),
  inputMethod: z.enum(INPUT_METHOD_VALUES),
  polarity: z.enum(['positive', 'negative']).nullable(),
  polarityLabel: z.string().nullable(),
  transcript: z.string().nullable(),
  transcriptSource: z.enum(['web_speech', 'server_stt', 'none']),
  transcriptStatus: z.enum(['none', 'pending', 'done', 'failed']).optional(),
  audioDurationMs: z.number().nullable(),
  audioMime: z.string().nullable(),
  audioSizeBytes: z.number().nullable(),
  audioArchivedAt: z.string().nullable(),
  audioStreamUrl: z.string().nullable(),
  audioDownloadUrl: z.string().nullable(),
  audioFile: z.string().nullable(),
  supersededAt: z.string().nullable(),
  supersededReason: z.enum(['replaced', 'branch_changed']).nullable(),
  createdAt: z.string(),
});

const exportSessionRecordSchema = z.object({
  sessionId: z.string(),
  interviewId: z.string(),
  interviewTitle: z.string(),
  interviewSlug: z.string(),
  respondentName: z.string().nullable(),
  respondentAge: z.number().int().nullable().optional(),
  status: z.string(),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
  selfieFile: z.string().nullish(),
  selfieUrl: z.string().nullish(),
  selfieCapturedAt: z.string().nullish(),
  selfieMode: z.enum(['disabled', 'optional', 'required']).optional(),
  answers: z.array(exportAnswerRecordSchema),
});

const exportSessionsPageResponseSchema: z.ZodType<ExportSessionsPagePayload> = z.object({
  page: z.number(),
  pageSize: z.number(),
  totalSessions: z.number(),
  totalPages: z.number(),
  hasNextPage: z.boolean(),
  sessions: z.array(exportSessionRecordSchema),
});

export interface ExportQueryParams {
  tenantId?: string;
  interviewId?: string;
  sessionId?: string;
  sessionIds?: string[];
  status?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}

export function fetchExportSessionsPageClient(
  params: ExportQueryParams,
  signal?: AbortSignal,
): Promise<ExportSessionsPagePayload> {
  const qs = new URLSearchParams();
  if (params.tenantId) qs.set('tenantId', params.tenantId);
  if (params.interviewId) qs.set('interviewId', params.interviewId);
  if (params.sessionId) qs.set('sessionId', params.sessionId);
  if (params.sessionIds && params.sessionIds.length > 0) {
    qs.set('sessionIds', params.sessionIds.join(','));
  }
  if (params.status) qs.set('status', params.status);
  if (params.query?.trim()) qs.set('q', params.query.trim());
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  qs.set('pageSize', String(params.pageSize ?? EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE));

  return fetchJson(`${API_ROUTES.ADMIN_EXPORT}?${qs.toString()}`, exportSessionsPageResponseSchema, {
    signal,
  });
}
