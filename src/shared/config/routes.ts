export const PAGE_ROUTES = {
  HOME: '/',
  INTERVIEW_LANDING: (slug: string) => `/i/${encodeURIComponent(slug)}`,
  INTERVIEW_QR: (slug: string) => `/i/${encodeURIComponent(slug)}/qr`,
  INTERVIEW_RUN: (slug: string) => `/i/${encodeURIComponent(slug)}/run`,
  INTERVIEW_DONE: (slug: string) => `/i/${encodeURIComponent(slug)}/done`,
  ADMIN_HOME: '/admin',
  ADMIN_WORKSPACE: '/admin/workspace',
  ADMIN_TENANTS: '/admin/tenants',
  ADMIN_INVITATIONS: '/admin/invitations',
  ADMIN_INTERVIEW_NEW: '/admin/interviews/new',
  ADMIN_INTERVIEW_NEW_FLOWCHART: '/admin/interviews/new?mode=flowchart',
  ADMIN_SESSIONS: '/admin/sessions',
  ADMIN_SOCIALS: '/admin/socials',
  ADMIN_CONNECTORS: '/admin/connectors',
  ADMIN_WEBHOOKS: '/admin/webhooks',
  ADMIN_ARCHIVE: '/admin/archive',
  ADMIN_SYSTEM: '/admin/system',
  ADMIN_SETTINGS: '/admin/settings',
  ADMIN_LOGIN: '/admin/login',
  SIGN_IN: '/sign-in',
  SIGN_UP: '/sign-up',
  SHARED: '/shared',
  PRIVACY: '/privacy',
  TERMS: '/terms',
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
  SESSION_SELFIE_UPLOAD: (sessionId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/selfie-upload`,
  SESSION_SELFIE: (sessionId: string) => `/api/sessions/${encodeURIComponent(sessionId)}/selfie`,
  SESSION_TRANSCRIBE: (sessionId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/transcribe`,
  SESSION_TRANSCRIBE_LIVE: (sessionId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/transcribe-live`,
  SESSION_ANSWERS: (sessionId: string) => `/api/sessions/${encodeURIComponent(sessionId)}/answers`,
  SESSION_ANSWER_AUDIO: (sessionId: string, answerId: string) =>
    `/api/sessions/${encodeURIComponent(sessionId)}/answers/${encodeURIComponent(answerId)}/audio`,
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
  ADMIN_SESSION_SELFIE: (sessionId: string, download?: boolean) =>
    `/api/admin/sessions/${encodeURIComponent(sessionId)}/selfie${download ? '?download=1' : ''}`,
  ADMIN_STORAGE_CONFIG: '/api/admin/storage/config',
  ADMIN_SETTINGS_MASCOT: '/api/admin/settings/mascot',
  ADMIN_SETTINGS_DITHER: '/api/admin/settings/dither',
  ADMIN_SETTINGS_QR: '/api/admin/settings/qr',
  ADMIN_STORAGE_OBJECTS: (provider: string) =>
    `/api/admin/storage/objects?provider=${encodeURIComponent(provider)}`,
  ADMIN_STORAGE_OBJECT_CONTENT: (
    provider: string,
    kind: 'audio' | 'image',
    key: string,
    download?: boolean,
  ) =>
    `/api/admin/storage/objects/content?provider=${encodeURIComponent(provider)}&kind=${encodeURIComponent(kind)}&key=${encodeURIComponent(key)}${download ? '&download=1' : ''}`,
  ADMIN_STORAGE_OBJECTS_UPLOAD_URL: '/api/admin/storage/objects/upload-url',
  ADMIN_STORAGE_OBJECTS_UPDATE: '/api/admin/storage/objects/update',
  ADMIN_STORAGE_OBJECTS_PURGE: '/api/admin/storage/objects/purge',
  ADMIN_DATABASE_TABLES: '/api/admin/database/tables',
  ADMIN_DATABASE_TABLE_ROWS: (table: string) =>
    `/api/admin/database/tables/${encodeURIComponent(table)}/rows`,
  ADMIN_DATABASE_TABLE_DELETE: (table: string) =>
    `/api/admin/database/tables/${encodeURIComponent(table)}/delete`,
  ADMIN_ANSWER_TRANSCRIBE: (sessionId: string, answerId: string) =>
    `/api/admin/sessions/${encodeURIComponent(sessionId)}/answers/${encodeURIComponent(answerId)}/transcribe`,
  ADMIN_INTERVIEWS_ARCHIVED_COUNT: (tenantId?: string) =>
    tenantId && tenantId.trim().length > 0
      ? `/api/admin/interviews/archived-count?tenantId=${encodeURIComponent(tenantId.trim())}`
      : '/api/admin/interviews/archived-count',
  ADMIN_INTERVIEWS_PUBLISH: '/api/admin/interviews/publish',
  ADMIN_INTERVIEW_DETAIL: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}`,
  ADMIN_INTERVIEW_STATUS: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/status`,
  ADMIN_INTERVIEW_DELETE: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}`,
  ADMIN_INTERVIEW_DESTINATIONS: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/destinations`,
  ADMIN_SESSION_DELETE: (sessionId: string) =>
    `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
  ADMIN_SESSIONS_BULK_DELETE: '/api/admin/sessions/delete',
  ADMIN_ARCHIVE_OVERVIEW: '/api/admin/archive/overview',
  ADMIN_ARCHIVE_DESTINATIONS: '/api/admin/archive/destinations',
  ADMIN_ARCHIVE_DESTINATION: (destinationId: string) =>
    `/api/admin/archive/destinations/${encodeURIComponent(destinationId)}`,
  ADMIN_ARCHIVE_DESTINATION_TEST: (destinationId: string) =>
    `/api/admin/archive/destinations/${encodeURIComponent(destinationId)}/test`,
  ADMIN_ARCHIVE_TELEGRAM_DISCOVER: '/api/admin/archive/telegram/discover',
  ADMIN_ARCHIVE_BATCHES: '/api/admin/archive/batches',
  ADMIN_ARCHIVE_PURGE: '/api/admin/archive/purge',
  ADMIN_ARCHIVE_PURGE_SESSIONS: '/api/admin/archive/purge-sessions',
  ADMIN_ARCHIVE_GDRIVE_AUTH: '/api/admin/archive/google-drive/auth',
  ADMIN_ARCHIVE_GDRIVE_CALLBACK: '/api/admin/archive/google-drive/callback',
  ADMIN_STT_CONNECTORS: '/api/admin/stt-connectors',
  ADMIN_STT_CONNECTOR: (connectorId: string) =>
    `/api/admin/stt-connectors/${encodeURIComponent(connectorId)}`,
  ADMIN_STT_CONNECTOR_TEST: (connectorId: string) =>
    `/api/admin/stt-connectors/${encodeURIComponent(connectorId)}/test`,
  ADMIN_STT_CONNECTOR_SETTINGS: '/api/admin/stt-connectors/settings',
  ADMIN_SYSTEM_STATUS: '/api/admin/system/status',
  ADMIN_TENANTS: '/api/admin/tenants',
  ADMIN_TENANT_STATUS: (tenantId: string) => `/api/admin/tenants/${encodeURIComponent(tenantId)}`,
  ADMIN_SOCIALS: '/api/admin/socials',
  ADMIN_SOCIAL: (socialId: string) => `/api/admin/socials/${encodeURIComponent(socialId)}`,
  ADMIN_SYSTEM_KEEPALIVE_PING: '/api/admin/system/keepalive/ping',
  ADMIN_SYSTEM_BACKUP_TRIGGER: '/api/admin/system/backup/trigger',
  BACKUP_REPORT: '/api/backup/report',
  PUBLIC_INTERVIEWS: '/api/public/interviews',
  PUBLIC_QUESTION_AUDIO: (slug: string, questionId: string) =>
    `/api/media/question-audio?slug=${encodeURIComponent(slug)}&questionId=${encodeURIComponent(questionId)}`,
  ADMIN_QUESTION_AUDIO_PREVIEW: (url: string) =>
    `/api/admin/media/question-audio?url=${encodeURIComponent(url)}`,
  PUBLIC_QUESTION_MEDIA: (slug: string, questionId: string) =>
    `/api/media/question-media?slug=${encodeURIComponent(slug)}&questionId=${encodeURIComponent(questionId)}`,
  ADMIN_QUESTION_MEDIA_PREVIEW: (url: string) =>
    `/api/admin/media/question-media/preview?url=${encodeURIComponent(url)}`,
  ADMIN_QUESTION_AUDIO_SRT: '/api/admin/media/question-audio/srt',
  ADMIN_QUESTION_AUDIO_SRT_CHECK: '/api/admin/media/question-audio/srt-check',
  ADMIN_QUESTION_AUDIO_PREPROCESS: '/api/admin/media/question-audio/preprocess',
  ADMIN_QUESTION_AUDIO_UPLOAD_GDRIVE: '/api/admin/media/question-audio/upload-gdrive',
  ADMIN_GROQ_CACHE_EXPORT: (
    cacheKey: string,
    format: 'srt' | 'vtt' | 'txt' | 'json',
    preset: 'mascot_bubble' | 'standard_subtitle' = 'standard_subtitle',
  ) =>
    `/api/admin/groq/cache/${encodeURIComponent(cacheKey)}/export?format=${encodeURIComponent(format)}&preset=${encodeURIComponent(preset)}`,
  ADMIN_INTERVIEW_VISIBILITY: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/visibility`,
  ADMIN_INTERVIEW_SHARES: (interviewId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/shares`,
  ADMIN_INTERVIEW_SHARE_DETAIL: (interviewId: string, shareId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/shares/${encodeURIComponent(shareId)}`,
  ADMIN_INTERVIEW_SHARE_RESEND: (interviewId: string, shareId: string) =>
    `/api/admin/interviews/${encodeURIComponent(interviewId)}/shares/${encodeURIComponent(shareId)}/resend`,
  CRON_RETENTION: '/api/cron/retention',
} as const;
