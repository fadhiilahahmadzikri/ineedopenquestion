export const PAGE_ROUTES = {
  HOME: '/',
  INTERVIEW_LANDING: (slug: string) => `/i/${encodeURIComponent(slug)}`,
  INTERVIEW_RUN: (slug: string) => `/i/${encodeURIComponent(slug)}/run`,
  INTERVIEW_DONE: (slug: string) => `/i/${encodeURIComponent(slug)}/done`,
  ADMIN_HOME: '/admin',
  ADMIN_INTERVIEW_NEW: '/admin/interviews/new',
  ADMIN_SESSIONS: '/admin/sessions',
  ADMIN_WEBHOOKS: '/admin/webhooks',
  ADMIN_ARCHIVE: '/admin/archive',
  ADMIN_LOGIN: '/admin/login',
  ADMIN_INTERVIEW: (interviewId: string) => `/admin/interviews/${encodeURIComponent(interviewId)}`,
  ADMIN_SESSION: (sessionId: string) => `/admin/sessions/${encodeURIComponent(sessionId)}`,
  VOICE_LAB: '/lab/voice',
} as const;

export const API_ROUTES = {
  HEALTH: '/api/health',
  SESSIONS: '/api/sessions',
  SESSION_DETAIL: (sessionId: string) => `/api/sessions/${encodeURIComponent(sessionId)}`,
  SESSION_AUDIO_UPLOAD: (sessionId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/audio-upload`,
  SESSION_TRANSCRIBE: (sessionId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/transcribe`,
  SESSION_ANSWERS: (sessionId: string) => `/api/sessions/${encodeURIComponent(sessionId)}/answers`,
  SESSION_REVIEW: (sessionId: string) => `/api/sessions/${encodeURIComponent(sessionId)}/review`,
  SESSION_COMPLETE: (sessionId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/complete`,
  SESSION_EVENTS: (sessionId: string) => `/api/sessions/${encodeURIComponent(sessionId)}/events`,
  ADMIN_EXPORT: '/api/admin/export',
  ADMIN_SESSIONS: '/api/admin/sessions',
  ADMIN_SESSION_DETAIL: (sessionId: string) =>
    `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
  ADMIN_ANSWER_AUDIO: (sessionId: string, answerId: string, download?: boolean) =>
    `/api/admin/sessions/${encodeURIComponent(sessionId)}/answers/${encodeURIComponent(answerId)}/audio${download ? '?download=1' : ''}`,
  ADMIN_INTERVIEWS_PUBLISH: '/api/admin/interviews/publish',
  ADMIN_INTERVIEW_STATUS: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/status`,
  ADMIN_INTERVIEW_DELETE: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}`,
  ADMIN_INTERVIEW_DESTINATIONS: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/destinations`,
  ADMIN_SESSION_DELETE: (sessionId: string) =>
    `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
  ADMIN_ARCHIVE_OVERVIEW: '/api/admin/archive/overview',
  ADMIN_ARCHIVE_DESTINATIONS: '/api/admin/archive/destinations',
  ADMIN_ARCHIVE_DESTINATION: (destinationId: string) =>
    `/api/admin/archive/destinations/${encodeURIComponent(destinationId)}`,
  ADMIN_ARCHIVE_DESTINATION_TEST: (destinationId: string) =>
    `/api/admin/archive/destinations/${encodeURIComponent(destinationId)}/test`,
  ADMIN_ARCHIVE_TELEGRAM_DISCOVER: '/api/admin/archive/telegram/discover',
  ADMIN_ARCHIVE_BATCHES: '/api/admin/archive/batches',
  ADMIN_ARCHIVE_PURGE: '/api/admin/archive/purge',
  PUBLIC_QUESTION_AUDIO: (slug: string, questionId: string) =>
    `/api/media/question-audio?slug=${encodeURIComponent(slug)}&questionId=${encodeURIComponent(questionId)}`,
  ADMIN_QUESTION_AUDIO_PREVIEW: (url: string) =>
    `/api/admin/media/question-audio?url=${encodeURIComponent(url)}`,
  CRON_RETENTION: '/api/cron/retention',
} as const;
