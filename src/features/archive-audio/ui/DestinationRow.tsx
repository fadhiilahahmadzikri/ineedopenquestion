'use client';

import { BellRingIcon, Trash2Icon } from 'lucide-react';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import type { ArchiveOverviewData } from '../api/archive.client';
import type { MaskedDestination } from '../model/types';

interface DestinationRowProps {
  destination: MaskedDestination;
  interviews: ArchiveOverviewData['interviews'];
  interviewLinks: ArchiveOverviewData['interviewLinks'];
  busy: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onToggleInterviewLink: (interviewId: string, isActive: boolean) => void;
  onTest: () => void;
  onDelete: () => void;
}

export function DestinationRow({
  destination,
  interviews,
  interviewLinks,
  busy,
  onToggleEnabled,
  onToggleInterviewLink,
  onTest,
  onDelete,
}: DestinationRowProps) {
  const linkMap = new Map(
    interviewLinks
      .filter((link) => link.destinationId === destination.id)
      .map((link) => [link.interviewId, link.isActive]),
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex items-center" />}>
              <Switch
                checked={destination.isEnabled}
                disabled={busy}
                aria-label={`Aktifkan atau matikan ${destination.name}`}
                onCheckedChange={(checked) => onToggleEnabled(checked)}
              />
            </TooltipTrigger>
            <TooltipContent>
              {destination.isEnabled ? 'Aktif (klik untuk nonaktifkan)' : 'Nonaktif'}
            </TooltipContent>
          </Tooltip>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{destination.name}</span>
              <Badge variant="secondary">{formatArchivePlatformLabel(destination.platform)}</Badge>
              <Badge variant="outline">
                Maks {formatBytes(ARCHIVE_LIMITS.PLATFORMS[destination.platform].maxPartBytes)}
              </Badge>
            </div>
            <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
              {destination.maskedTarget}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="max-md:size-11 md:size-8"
                  disabled={busy}
                  aria-label={`Coba kirim pesan uji ke ${destination.name}`}
                  onClick={onTest}
                />
              }
            >
              {busy ? (
                <Spinner className="size-4" />
              ) : (
                <BellRingIcon aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>Coba kirim pesan uji</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="max-md:size-11 md:size-8"
                  disabled={busy}
                  aria-label={`Hapus ${destination.name}`}
                  onClick={onDelete}
                />
              }
            >
              <Trash2Icon className="text-destructive" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>Hapus saluran</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {interviews.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-border/70 pt-3 text-xs">
          <span className="text-muted-foreground">Dipakai untuk wawancara:</span>
          {interviews.map((interview) => {
            const isLinked = linkMap.get(interview.id) ?? false;
            return (
              <label
                key={interview.id}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 py-1.5"
              >
                <Switch
                  size="sm"
                  checked={isLinked}
                  disabled={busy || !destination.isEnabled}
                  onCheckedChange={(checked) => onToggleInterviewLink(interview.id, checked)}
                />
                <span className={destination.isEnabled ? 'text-foreground' : 'text-muted-foreground'}>
                  {interview.title}
                </span>
              </label>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
