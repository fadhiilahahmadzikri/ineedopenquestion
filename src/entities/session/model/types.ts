export type SessionStatus = 'in_progress' | 'completed' | 'abandoned';

export interface SessionSummary {
  id: string;
  interviewId: string;
  interviewSlug: string;
  interviewVersionId: string;
  status: SessionStatus;
  locale: string;
  consentTextVersion: string;
  consentedAt: string;
  startedAt: string;
  lastSeenAt: string;
  completedAt: string | null;
}
