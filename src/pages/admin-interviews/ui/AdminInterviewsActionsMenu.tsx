'use client';

import Link from 'next/link';
import { ArchiveIcon, ArrowLeftIcon, PlusIcon, Share2Icon, WorkflowIcon } from 'lucide-react';
import { useArchivedInterviewsCountQuery } from '@/features/import-interview';
import { COUNTER_BADGE_LIMITS, PAGE_ROUTES } from '@/shared/config';
import { cn, formatCounterBadge } from '@/shared/lib/utils';
import { ActionIconLink } from '@/shared/ui/action-icon-button';
import { buttonVariants } from '@/shared/ui/button';
import { CounterBadgeAnchor } from '@/shared/ui/counter-badge';

interface AdminInterviewsActionsMenuProps {
  archivedCount?: number;
  archivedTenantScope?: string;
  archivedHref?: string;
  showingArchived?: boolean;
  backToActiveHref?: string;
}

/**
 * Direct icon-based header actions with descriptive tooltips for creating an
 * interview, opening visual Flowchart workspace, managing social links, and
 * conditionally toggling into archived interviews with a WhatsApp-style badge.
 */
export function AdminInterviewsActionsMenu({
  archivedCount = 0,
  archivedTenantScope,
  archivedHref = `${PAGE_ROUTES.ADMIN_HOME}?status=archived`,
  showingArchived = false,
  backToActiveHref = PAGE_ROUTES.ADMIN_HOME,
}: AdminInterviewsActionsMenuProps) {
  const { data: archivedSummary } = useArchivedInterviewsCountQuery({
    tenantId: archivedTenantScope,
    initialCount: archivedCount,
    enabled: !showingArchived,
  });
  const effectiveArchivedCount = archivedSummary?.count ?? archivedCount;
  const formattedBadge = formatCounterBadge(
    effectiveArchivedCount,
    COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT,
  );

  return (
    <div className="flex shrink-0 items-center gap-2">
      {showingArchived ? (
        <Link
          href={backToActiveHref}
          prefetch={false}
          className={cn(buttonVariants({ variant: 'outline', size: 'default' }), 'max-md:h-11')}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Daftar Aktif
        </Link>
      ) : formattedBadge.displayCount ? (
        <CounterBadgeAnchor
          count={formattedBadge.count}
          maxCount={COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT}
        >
          <ActionIconLink
            href={archivedHref}
            prefetch={false}
            label={`Arsip Wawancara (${formattedBadge.displayCount})`}
            variant="outline"
            size="icon"
            icon={<ArchiveIcon aria-hidden="true" />}
          />
        </CounterBadgeAnchor>
      ) : null}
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
