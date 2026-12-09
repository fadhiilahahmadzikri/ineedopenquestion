'use client';

import { BellRingIcon } from 'lucide-react';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Switch } from '@/shared/ui/switch';

export interface SelectableWebhookDestination {
  id: string;
  name: string;
  platform: 'discord_webhook' | 'telegram_bot' | 'generic_webhook' | 'google_drive';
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
      description="Pilih Discord Webhook atau Bot Telegram untuk menerima arsip rekaman dari wawancara ini."
    >
      {availableDestinations.length === 0 ? (
        <GroupedList>
          <GroupedListItem>
            <p className="text-sm text-muted-foreground">
              Belum ada webhook atau Bot Telegram yang ditambahkan. Anda bisa menambahkannya nanti
              di menu Integrasi Webhook.
            </p>
          </GroupedListItem>
        </GroupedList>
      ) : (
        <GroupedList>
          {availableDestinations.map((dest) => (
            <GroupedListItem
              key={dest.id}
              interactive
              className="flex items-center justify-between gap-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <SkeuomorphicShelter
                  size="sm"
                  tone={linkedDestinationIds.includes(dest.id) ? 'success' : 'neutral'}
                >
                  <BellRingIcon className="size-4" aria-hidden="true" />
                </SkeuomorphicShelter>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{dest.name}</span>
                    <Badge variant="squircleNeutral">
                      {formatArchivePlatformLabel(dest.platform)}
                    </Badge>
                    {!dest.isEnabled ? <Badge variant="squircleAmber">Nonaktif</Badge> : null}
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {dest.maskedTarget}
                  </p>
                </div>
              </div>
              <Switch
                checked={linkedDestinationIds.includes(dest.id)}
                aria-label={`Hubungkan ke ${dest.name}`}
                onCheckedChange={(checked) => onToggleDestination(dest.id, checked)}
              />
            </GroupedListItem>
          ))}
        </GroupedList>
      )}
    </GroupedSection>
  );
}
