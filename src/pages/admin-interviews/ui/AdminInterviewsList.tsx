'use client';

import { useState } from 'react';
import type { InterviewRespondentPreview } from '@/entities/interview/server';
import { InterviewRowActions } from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import { InterviewQrDialog } from '@/widgets/interview-qr';
import {
  ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  PAGE_ROUTES,
  type InterviewVisibility,
} from '@/shared/config';
import { formatSessionStatusLabel } from '@/shared/i18n';
import { useClientPagination } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { GlassFolder, type FolderFile, type GlassFolderLabels } from '@/shared/ui/glass-folder';
import { DataTablePagination } from '@/shared/ui/pagination';

export interface AdminInterviewListRowItem {
  id: string;
  tenantId?: string;
  tenantName?: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  visibility?: InterviewVisibility;
  activeShareCount?: number;
  sessionCount: number;
  previewSessions?: InterviewRespondentPreview[];
}

const INTERVIEW_FOLDER_LABELS: Partial<GlassFolderLabels> = {
  openVerb: 'Buka folder',
  closeVerb: 'Tutup folder',
  contentsSuffix: 'daftar narasumber',
  menuSuffix: 'aksi',
  itemSingular: 'narasumber',
  itemPlural: 'narasumber',
  emptyLabel: 'Belum ada narasumber',
};

function toRespondentFolderFiles(sessions: InterviewRespondentPreview[]): FolderFile[] {
  return sessions.slice(0, 4).map((session) => ({
    name: session.respondentName?.trim() || 'Narasumber',
    meta: formatSessionStatusLabel(session.status),
    href: PAGE_ROUTES.ADMIN_SESSION(session.id),
    art: session.hasPhoto ? 'glacier' : undefined,
  }));
}

export function AdminInterviewsList({
  interviews,
  showTenantBadge = false,
}: {
  interviews: AdminInterviewListRowItem[];
  showTenantBadge?: boolean;
}) {
  const [shareTarget, setShareTarget] = useState<AdminInterviewListRowItem | null>(null);
  const [qrTarget, setQrTarget] = useState<AdminInterviewListRowItem | null>(null);
  const pagination = useClientPagination(interviews, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  return (
    <div className="space-y-6">
      <div
        data-slot="interview-folder-grid"
        className="grid grid-cols-1 justify-items-start gap-x-8 gap-y-14 pt-6 pb-2 sm:grid-cols-2 lg:grid-cols-3"
      >
        {pagination.visibleItems.map((item) => {
          const isArchived = item.status === 'archived';
          const countText =
            item.sessionCount === 0 ? 'Belum ada narasumber' : `${item.sessionCount} narasumber`;
          const metaText =
            showTenantBadge && item.tenantName ? `${item.tenantName} · ${countText}` : countText;

          return (
            <div
              key={item.id}
              data-interview-id={item.id}
              data-archived={isArchived ? 'true' : undefined}
              className={cn(
                'flex w-full justify-start',
                isArchived && 'opacity-85 transition-opacity hover:opacity-100',
              )}
            >
              <GlassFolder
                label={item.title}
                meta={metaText}
                tone="auto"
                art="none"
                openMode="hover"
                href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                width={296}
                appear={false}
                files={toRespondentFolderFiles(item.previewSessions ?? [])}
                labels={INTERVIEW_FOLDER_LABELS}
                cornerSlot={
                  <InterviewRowActions
                    interviewId={item.id}
                    slug={item.slug}
                    title={item.title}
                    status={item.status}
                    visibility={item.visibility}
                    activeShareCount={item.activeShareCount}
                    sessionCount={item.sessionCount}
                    showManageLink={false}
                    triggerVariant="folder-key"
                    onOpenShareDialog={() => setShareTarget(item)}
                    onOpenQrDialog={() => setQrTarget(item)}
                  />
                }
              />
            </div>
          );
        })}
      </div>

      <DataTablePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="wawancara"
        onPageChange={pagination.setPage}
      />

      {shareTarget ? (
        <ShareInterviewDialog
          open={Boolean(shareTarget)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setShareTarget(null);
          }}
          interviewId={shareTarget.id}
          interviewTitle={shareTarget.title}
          slug={shareTarget.slug}
          initialVisibility={shareTarget.visibility ?? 'public'}
          onOpenQrDialog={() => setQrTarget(shareTarget)}
        />
      ) : null}

      {qrTarget ? (
        <InterviewQrDialog
          open={Boolean(qrTarget)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setQrTarget(null);
          }}
          slug={qrTarget.slug}
          interviewTitle={qrTarget.title}
          status={qrTarget.status}
          visibility={qrTarget.visibility}
        />
      ) : null}
    </div>
  );
}
