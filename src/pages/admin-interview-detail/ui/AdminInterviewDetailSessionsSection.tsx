'use client';

import { DownloadIcon, RefreshCwIcon } from 'lucide-react';
import {
  ExportResponsesPopover,
  type AdminSessionListResponse,
  type AdminSessionsQueryParams,
} from '@/features/export-responses';
import type { InterviewVisibility } from '@/shared/config';
import { SnackBarAction } from '@/shared/ui/snack-bar';
import { AdminSessionsView } from '@/widgets/admin-sessions-table';
import { AdminInterviewDetailHeaderActions } from './AdminInterviewDetailHeaderActions';

interface AdminInterviewDetailSessionsSectionProps {
  interview: {
    id: string;
    slug: string;
    title: string;
    status: 'draft' | 'published' | 'archived';
    visibility: InterviewVisibility;
    activeShareCount: number;
  };
  totalSessionCount: number;
  initialData: AdminSessionListResponse;
  initialParams: AdminSessionsQueryParams;
  basePath: string;
}

export function AdminInterviewDetailSessionsSection({
  interview,
  totalSessionCount,
  initialData,
  initialParams,
  basePath,
}: AdminInterviewDetailSessionsSectionProps) {
  return (
    <AdminSessionsView
      initialData={initialData}
      initialParams={initialParams}
      basePath={basePath}
      lockedInterviewId={interview.id}
      showInterviewColumn={false}
      headerActions={({ onSelectAllMobile }) => (
        <div className="flex items-center gap-2">
          <ExportResponsesPopover interviewId={interview.id} interviewSlug={interview.slug} />
          <AdminInterviewDetailHeaderActions
            interviewId={interview.id}
            slug={interview.slug}
            title={interview.title}
            status={interview.status}
            visibility={interview.visibility}
            activeShareCount={interview.activeShareCount}
            sessionCount={totalSessionCount}
            onSelectAllSessions={onSelectAllMobile}
          />
        </div>
      )}
      mobileSnackBarActions={({ onSelectAllMobile, syncing, onSync }) => (
        <AdminInterviewDetailHeaderActions
          interviewId={interview.id}
          slug={interview.slug}
          title={interview.title}
          status={interview.status}
          visibility={interview.visibility}
          activeShareCount={interview.activeShareCount}
          sessionCount={totalSessionCount}
          onSelectAllSessions={onSelectAllMobile}
          layout="snack-bar"
          snackBarLeading={
            <>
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
              <ExportResponsesPopover
                interviewId={interview.id}
                interviewSlug={interview.slug}
                trigger={
                  <SnackBarAction variant="secondary" aria-label="Unduh data jawaban">
                    <DownloadIcon aria-hidden="true" />
                  </SnackBarAction>
                }
              />
            </>
          }
        />
      )}
      emptyMessage="Belum ada responden yang mengisi wawancara ini."
    />
  );
}
