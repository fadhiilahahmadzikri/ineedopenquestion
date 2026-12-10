'use client';

import { PlusIcon, Share2Icon, WorkflowIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { ActionIconLink } from '@/shared/ui/action-icon-button';

/**
 * Direct icon-based header actions with descriptive tooltips for creating an
 * interview, opening visual Flowchart workspace, or managing social links.
 */
export function AdminInterviewsActionsMenu() {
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
    </div>
  );
}
