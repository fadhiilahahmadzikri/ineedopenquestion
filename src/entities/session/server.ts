import 'server-only';
export {
  listLiveProtectedSessionIdsBestEffort,
  resolveProtectedLiveSessionIds,
} from './api/session-live.server';
export {
  invalidateLiveSessionCache,
  readSessionCookieForId,
  readSessionCookieForSlug,
  setSessionCookie,
} from './api/cookie.server';
export {
  listSessionsForAdmin,
  type AdminSessionListItem,
  type AdminSessionListResult,
} from './api/session-admin.repo.server';
export {
  appendSessionEvents,
  createSessionRecord,
  deleteSessionRow,
  deleteSessionRows,
  findExpiredSessionsForRetention,
  findSessionWithInterviewById,
  listAuthorizedSessionIds,
  listExportableSessionsByIds,
  listExportableSessionsPage,
  listInProgressSessionPresenceMap,
  markSessionCompleted,
  type ExportableSessionPageResult,
  type ExportableSessionRow,
  type SessionWithInterview,
} from './api/session.repo.server';
export {
  clearSessionSelfieReferencesByIds,
  clearSessionSelfieReferencesByPaths,
  findSessionSelfieRecord,
  listAllReferencedSelfiePaths,
  listProviderSessionSelfieRefs,
  listSelfieSourcesForSessionIds,
  listSelfiesForInterview,
  renameSessionSelfiePathForProvider,
  syncSessionSelfieMetadataByPath,
  updateSessionSelfieTx,
  type ProviderSessionSelfieRef,
  type SessionSelfieRecord,
  type SessionSelfieSource,
} from './api/session-selfie.repo.server';
export {
  buildAudioArchiveFilePath,
  buildSelfieArchiveFilePath,
  hydrateExportSessions,
  resolveExportAnswersWithDefinition,
  type HydratableSessionInput,
} from './lib/export-enrich';
export { buildExportExcelBytes } from './lib/export-xlsx';
export { buildStructuredExportSql } from './lib/export-sql';
export {
  mergeArchiveZips,
  type MergeArchiveBatchSummary,
  type MergeArchiveInput,
  type MergeArchiveReport,
  type MergeArchiveResult,
} from './lib/archive-merge';
export type {
  ExportAnswerRecord,
  ExportFormat,
  ExportSessionRecord,
  ExportSessionsPagePayload,
} from './lib/export-types';
export { buildExportWorkbookSheets, buildStructuredExportJson } from './lib/export-workbook';
