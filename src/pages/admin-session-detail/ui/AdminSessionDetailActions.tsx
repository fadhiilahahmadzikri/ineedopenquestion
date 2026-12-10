'use client';

import { ImageIcon, MoreVerticalIcon, RefreshCwIcon } from 'lucide-react';
import { SessionActionsMenu } from '@/features/export-responses';
import { SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';
import { SessionSelfieModalTrigger } from './SessionSelfieModalTrigger';

interface AdminSessionDetailActionsProps {
  sessionId: string;
  interviewSlug?: string;
  respondentName?: string | null;
  selfie?: {
    selfieUrl: string;
    downloadUrl: string;
    alt: string;
    aspectRatio: number;
  };
  layout?: 'header' | 'snack-bar';
  syncing?: boolean;
  onSync?: () => void;
}

/**
 * Renders session detail utilities either inline beside desktop search or docked inside
 * the mobile SnackBar so search retains full width on Android.
 */
export function AdminSessionDetailActions({
  sessionId,
  interviewSlug,
  respondentName,
  selfie,
  layout = 'header',
  syncing = false,
  onSync,
}: AdminSessionDetailActionsProps) {
  if (layout === 'snack-bar') {
    return (
      <>
        {onSync ? (
          <SnackBarAction
            variant="secondary"
            disabled={syncing}
            onClick={onSync}
            aria-label={syncing ? 'Menyinkronkan data...' : 'Sinkronkan data'}
            title={syncing ? 'Menyinkronkan data...' : 'Sinkronkan data'}
          >
            <RefreshCwIcon
              className={syncing ? 'motion-safe:animate-spin' : undefined}
              aria-hidden="true"
            />
          </SnackBarAction>
        ) : null}

        {selfie ? (
          <SessionSelfieModalTrigger
            {...selfie}
            renderTrigger={(onOpen) => (
              <SnackBarAction
                variant="primary"
                fill
                onClick={onOpen}
                aria-label="Lihat foto selfie narasumber"
              >
                <ImageIcon aria-hidden="true" />
                <span>Lihat Selfie</span>
              </SnackBarAction>
            )}
          />
        ) : null}

        {selfie ? <SnackBarDivider /> : null}

        <SessionActionsMenu
          sessionId={sessionId}
          interviewSlug={interviewSlug}
          respondentName={respondentName}
          trigger={
            <SnackBarAction
              variant={selfie ? 'secondary' : 'primary'}
              fill={!selfie}
              aria-label="Menu aksi sesi"
            >
              <MoreVerticalIcon aria-hidden="true" />
              {!selfie ? <span>Aksi Sesi</span> : null}
            </SnackBarAction>
          }
        />
      </>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {selfie ? <SessionSelfieModalTrigger {...selfie} /> : null}
      <SessionActionsMenu
        sessionId={sessionId}
        interviewSlug={interviewSlug}
        respondentName={respondentName}
      />
    </div>
  );
}
