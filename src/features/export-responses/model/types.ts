import type { AnswerAttemptRecord } from '@/entities/answer';
import type { SessionQuestionStage } from '@/shared/config';

export interface SessionAnswerItem extends AnswerAttemptRecord {
  questionNumber: number;
  questionPrompt: string;
  polarityLabel: string | null;
  audioStreamUrl: string | null;
  audioDownloadUrl: string | null;
}

export interface SessionAnswersResponse {
  totalCount: number;
  items: SessionAnswerItem[];
}

export interface AdminSessionListItemDto {
  id: string;
  presenceKey: string;
  tenantId?: string;
  tenantName?: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  status: string;
  locale: string;
  respondentName: string | null;
  respondentAge?: number | null;
  firstAnswerPreview: string | null;
  startedAt: string;
  lastSeenAt: string;
  completedAt: string | null;
  activeAnswerCount: number;
  currentQuestionStage: SessionQuestionStage;
  currentQuestionNumber: number | null;
  currentQuestionId: string | null;
  currentQuestionPrompt: string | null;
}

export interface AdminSessionListResponse {
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: AdminSessionListItemDto[];
}

export interface AdminSessionsQueryParams {
  tenantId?: string;
  interviewId?: string;
  status?: string;
  query?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
}
