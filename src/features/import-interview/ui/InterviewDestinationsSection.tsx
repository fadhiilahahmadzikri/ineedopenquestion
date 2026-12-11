'use client';

import Link from 'next/link';
import { PAGE_ROUTES } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import {
  ArchivePlatformLogo,
  type ArchiveDestinationPlatform,
} from '@/shared/ui/archive-platform-logo';
import { Badge } from '@/shared/ui/badge';
import { buttonVariants } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Switch } from '@/shared/ui/switch';

export interface SelectableWebhookDestination {
  id: string;
  name: string;
  platform: ArchiveDestinationPlatform;
  maskedTarget: string;
  isEnabled: boolean;
}

interface InterviewDestinationsSectionProps {
  availableDestinations: SelectableWebhookDestination[];
  linkedDestinationIds: string[];
  onToggleDestination: (destinationId: string, checked: boolean) => void;
}

export function InterviewDestinationsSection({
  availableDestinations,
  linkedDestinationIds,
  onToggleDestination,
}: InterviewDestinationsSectionProps) {
  return (
    <GroupedSection
      title="Backup Wawancara"
      description="Pilih platform Discord, Telegram, Google Drive, atau Webhook untuk menyimpan salinan wawancara ini."
    >
      {availableDestinations.length === 0 ? (
        <GroupedList>
          <GroupedListItem className="px-0 py-0 sm:py-0">
            <Empty className="py-8 sm:py-10">
              <EmptyHeader>
                <EmptyMedia variant="emblem" emblemSize="sm" />
                <EmptyTitle>Belum ada saluran backup</EmptyTitle>
                <EmptyDescription>
                  Tambahkan saluran Discord, Telegram, Google Drive, atau Webhook agar salinan
                  wawancara dapat dicadangkan otomatis.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Link
                  href={PAGE_ROUTES.ADMIN_WEBHOOKS}
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'default' }),
                    'max-md:min-h-11',
                  )}
                >
                  Kelola Integrasi Webhook
                </Link>
              </EmptyContent>
            </Empty>
          </GroupedListItem>
        </GroupedList>
      ) : (
        <GroupedList>
          {availableDestinations.map((dest) => {
            const isLinked = linkedDestinationIds.includes(dest.id);
            return (
              <GroupedListItem
                key={dest.id}
                interactive
                className="flex items-center justify-between gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ArchivePlatformLogo
                    platform={dest.platform}
                    size="sm"
                    dimmed={!dest.isEnabled && !isLinked}
                    className={isLinked ? 'ring-emerald-500/45' : undefined}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{dest.name}</span>
                      <Badge variant="squircleNeutral">
                        {formatArchivePlatformLabel(dest.platform)}
                      </Badge>
                      {!dest.isEnabled ? <Badge variant="squircleAmber">Nonaktif</Badge> : null}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {dest.maskedTarget}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={isLinked}
                  aria-label={`Hubungkan ke ${dest.name}`}
                  onCheckedChange={(checked) => onToggleDestination(dest.id, checked)}
                />
              </GroupedListItem>
            );
          })}
        </GroupedList>
      )}
    </GroupedSection>
  );
}
