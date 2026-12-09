import { z } from 'zod';
import { API_ROUTES, EXPORT_CONFIG } from '@/shared/config';
import type { ExportSessionsPagePayload } from '@/entities/session';
import { fetchJson, storageProviderSchema } from '@/shared/api';
import type {
  AdminSessionListResponse,
  AdminSessionsQueryParams,
  SessionAnswersResponse,
} from '../model/types';

const adminSessionItemSchema = z.object({
  id: z.string(),
  presenceKey: z.string(),
  tenantId: z.string().optional(),
  tenantName: z.string().optional(),
  interviewId: z.string(),
  interviewTitle: z.string(),
  interviewSlug: z.string(),
  status: z.string(),
  locale: z.string(),
  respondentName: z.string().nullable(),
  firstAnswerPreview: z.string().nullable(),
  startedAt: z.string(),
  lastSeenAt: z.string(),
  completedAt: z.string().nullable(),
  activeAnswerCount: z.number(),
});

const adminSessionListResponseSchema: z.ZodType<AdminSessionListResponse> = z.object({
  totalCount: z.number(),
  page: z.number(),
  pageSize: z.number(),
  totalPages: z.number(),
  items: z.array(adminSessionItemSchema),
});

const sessionAnswerItemSchema = z.object({
  id: z.string(),
  questionId: z.string(),
  inputMethod: z.enum(['voice', 'tap', 'skip']),
  polarity: z.enum(['positive', 'negative']).nullable(),
  transcript: z.string().nullable(),
  transcriptSource: z.enum(['web_speech', 'server_stt', 'none']),
  transcriptStatus: z.enum(['none', 'pending', 'done', 'failed']),
  transcriptError: z.string().nullable(),
  transcriptConfidence: z.number().nullable(),
  audioPath: z.string().nullable(),
  audioStorageProvider: storageProviderSchema.nullable(),
  audioMime: z.string().nullable(),
  audioDurationMs: z.number().nullable(),
  audioSizeBytes: z.number().nullable(),
  audioArchivedAt: z.string().nullable(),
  createdAt: z.string(),
  supersededAt: z.string().nullable(),
  supersededReason: z.enum(['replaced', 'branch_changed']).nullable(),
  questionNumber: z.number(),
  questionPrompt: z.string(),
  polarityLabel: z.string().nullable(),
  audioStreamUrl: z.string().nullable(),
  audioDownloadUrl: z.string().nullable(),
});

const sessionAnswersResponseSchema: z.ZodType<SessionAnswersResponse> = z.object({
  totalCount: z.number(),
  items: z.array(sessionAnswerItemSchema),
});

const exportAnswerRecordSchema = z.object({
  answerId: z.string(),
  questionNumber: z.number(),
  questionId: z.string(),
  questionPrompt: z.string(),
  inputMethod: z.enum(['voice', 'tap', 'skip']),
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
  status: z.string(),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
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
  if (params.status) qs.set('status', params.status);
  if (params.query?.trim()) qs.set('q', params.query.trim());
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  qs.set('pageSize', String(params.pageSize ?? EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE));

  return fetchJson(`${API_ROUTES.ADMIN_EXPORT}?${qs.toString()}`, exportSessionsPageResponseSchema, {
    signal,
  });
}

export function fetchAdminSessionsClient(
  params: AdminSessionsQueryParams,
  signal?: AbortSignal,
): Promise<AdminSessionListResponse> {
  const qs = new URLSearchParams();
  if (params.tenantId) qs.set('tenantId', params.tenantId);
  if (params.query?.trim()) qs.set('q', params.query.trim());
  if (params.status) qs.set('status', params.status);
  if (params.interviewId) qs.set('interviewId', params.interviewId);
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  if (params.page && params.page > 1) qs.set('page', String(params.page));

  const queryString = qs.toString();
  const url = queryString ? `${API_ROUTES.ADMIN_SESSIONS}?${queryString}` : API_ROUTES.ADMIN_SESSIONS;
  return fetchJson(url, adminSessionListResponseSchema, { signal });
}

export function fetchSessionAnswersClient(
  sessionId: string,
  query?: string,
  signal?: AbortSignal,
): Promise<SessionAnswersResponse> {
  const qs = new URLSearchParams();
  if (query?.trim()) qs.set('q', query.trim());
  const queryString = qs.toString();
  const baseUrl = API_ROUTES.ADMIN_SESSION_DETAIL(sessionId);
  const url = queryString ? `${baseUrl}?${queryString}` : baseUrl;
  return fetchJson(url, sessionAnswersResponseSchema, { signal });
}

const retryTranscribeResponseSchema = z.object({
  ok: z.literal(true),
  transcriptStatus: z.literal('pending'),
});

export function retryAnswerTranscriptionClient(sessionId: string, answerId: string) {
  return fetchJson(
    API_ROUTES.ADMIN_ANSWER_TRANSCRIBE(sessionId, answerId),
    retryTranscribeResponseSchema,
    { method: 'POST' },
  );
}
