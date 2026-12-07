'use client';

import { BellRingIcon, Trash2Icon } from 'lucide-react';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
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
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Switch
            checked={destination.isEnabled}
            disabled={busy}
            aria-label={`Aktifkan ${destination.name}`}
            onCheckedChange={(checked) => onToggleEnabled(checked)}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{destination.name}</span>
              <Badge variant="secondary">
                {formatArchivePlatformLabel(destination.platform)}
              </Badge>
              <Badge variant="outline">
                Batas file {formatBytes(ARCHIVE_LIMITS.PLATFORMS[destination.platform].maxPartBytes)}
              </Badge>
              {!destination.isEnabled ? <Badge variant="outline">Nonaktif</Badge> : null}
            </div>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
              {destination.maskedTarget}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onTest}>
            {busy ? <Spinner className="size-3.5" /> : <BellRingIcon data-icon="inline-start" />}
            Coba Kirim Pesan
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            aria-label={`Hapus ${destination.name}`}
            onClick={onDelete}
          >
            <Trash2Icon className="size-4 text-destructive" />
          </Button>
        </div>
      </div>

      {interviews.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-2.5 text-xs">
          <span className="text-muted-foreground">Dipakai untuk wawancara:</span>
          {interviews.map((interview) => {
            const isLinked = linkMap.get(interview.id) ?? false;
            return (
              <label
                key={interview.id}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-2.5 py-1"
              >
                <Switch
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
