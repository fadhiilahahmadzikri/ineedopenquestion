'use client';

import { ArchiveIcon, PlusIcon, Share2Icon, WorkflowIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { ActionIconLink } from '@/shared/ui/action-icon-button';

interface AdminInterviewsActionsMenuProps {
  archivedCount?: number;
  archivedHref?: string;
  showingArchived?: boolean;
  backToActiveHref?: string;
}

/**
 * Direct icon-based header actions with descriptive tooltips for creating an
 * interview, opening visual Flowchart workspace, managing social links, and
 * conditionally toggling into archived interviews when archived items exist.
 */
export function AdminInterviewsActionsMenu({
  archivedCount = 0,
  archivedHref = `${PAGE_ROUTES.ADMIN_HOME}?status=archived`,
  showingArchived = false,
  backToActiveHref = PAGE_ROUTES.ADMIN_HOME,
}: AdminInterviewsActionsMenuProps) {
  const showArchiveToggle = archivedCount > 0 || showingArchived;

  return (
    <div className="flex shrink-0 items-center gap-2">
      <ActionIconLink
        href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW}
        prefetch={false}
        label="Buat Wawancara Baru"
        variant="outline"
        size="icon"
        icon={<PlusIcon aria-hidden="true" />}
      />
      <ActionIconLink
        href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW_FLOWCHART}
        prefetch={false}
        label="Buat Workspace Flowchart"
        variant="outline"
        size="icon"
        icon={<WorkflowIcon aria-hidden="true" />}
      />
      <ActionIconLink
        href={PAGE_ROUTES.ADMIN_SOCIALS}
        prefetch={false}
        label="Kelola Link Sosmed"
        variant="outline"
        size="icon"
        icon={<Share2Icon aria-hidden="true" />}
      />
      {showArchiveToggle ? (
        <ActionIconLink
          href={showingArchived ? backToActiveHref : archivedHref}
          prefetch={false}
          label={
            showingArchived
              ? 'Keluar dari Arsip'
              : `Arsip Wawancara (${archivedCount})`
          }
          variant={showingArchived ? 'secondary' : 'outline'}
          size="icon"
          icon={<ArchiveIcon aria-hidden="true" />}
        />
      ) : null}
    </div>
  );
}
