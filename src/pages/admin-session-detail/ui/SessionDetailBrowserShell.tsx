'use client';

import type { SessionAnswersResponse } from '@/features/export-responses';
import { SessionAnswersBrowser } from '@/widgets/admin-session-viewer';
import { AdminSessionDetailActions } from './AdminSessionDetailActions';

interface SessionDetailBrowserShellProps {
  sessionId: string;
  interviewSlug?: string;
  respondentName: string | null;
  initialQuery: string;
  initialData: SessionAnswersResponse;
  selfie?: {
    selfieUrl: string;
    downloadUrl: string;
    alt: string;
    aspectRatio: number;
  };
}

/**
 * Coordinates desktop header action buttons and mobile bottom SnackBar controls for
 * session answer timelines.
 */
export function SessionDetailBrowserShell({
  sessionId,
  interviewSlug,
  respondentName,
  initialQuery,
  initialData,
  selfie,
}: SessionDetailBrowserShellProps) {
  return (
    <SessionAnswersBrowser
      sessionId={sessionId}
      initialQuery={initialQuery}
      initialData={initialData}
      headerActions={
        <AdminSessionDetailActions
          sessionId={sessionId}
          interviewSlug={interviewSlug}
          respondentName={respondentName}
          selfie={selfie}
          layout="header"
        />
      }
      mobileSnackBarActions={({ syncing, onSync }) => (
        <AdminSessionDetailActions
          sessionId={sessionId}
          interviewSlug={interviewSlug}
          respondentName={respondentName}
          selfie={selfie}
          layout="snack-bar"
          syncing={syncing}
          onSync={onSync}
        />
      )}
    />
  );
}
