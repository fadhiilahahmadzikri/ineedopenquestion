'use client';

import { PlusIcon, Share2Icon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { ActionIconLink } from '@/shared/ui/action-icon-button';

/**
 * Direct icon-based header actions with descriptive tooltips for creating an
 * interview or opening social links management.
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
