'use client';

import { formatArchivePlatformLabel } from '@/shared/i18n';
import {
  ArchivePlatformLogo,
  type ArchiveDestinationPlatform,
} from '@/shared/ui/archive-platform-logo';
import { Badge } from '@/shared/ui/badge';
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
      title="Tujuan Pengiriman Audio"
      description="Pilih Discord Webhook, Bot Telegram, atau Google Drive untuk menerima arsip rekaman dari wawancara ini."
    >
      {availableDestinations.length === 0 ? (
        <GroupedList>
          <GroupedListItem>
            <p className="text-sm text-muted-foreground">
              Belum ada saluran pengiriman yang ditambahkan. Anda bisa menambahkannya nanti di
              menu Integrasi Webhook.
            </p>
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
