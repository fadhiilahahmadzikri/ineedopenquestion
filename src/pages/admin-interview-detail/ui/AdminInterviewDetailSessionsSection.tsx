'use client';

import {
  ExportResponsesPopover,
  type AdminSessionListResponse,
  type AdminSessionsQueryParams,
} from '@/features/export-responses';
import type { InterviewVisibility } from '@/shared/config';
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
      emptyMessage="Belum ada responden yang mengisi wawancara ini."
    />
  );
}
