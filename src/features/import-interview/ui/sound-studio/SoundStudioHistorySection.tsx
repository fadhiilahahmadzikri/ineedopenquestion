'use client';

import { useState } from 'react';
import { PinIcon, PlayIcon, SearchIcon, Trash2Icon } from 'lucide-react';
import { formatBytes } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import type { SoundStudioHistoryItem } from '../../model/sound-studio-history';

interface SoundStudioHistorySectionProps {
  historyItems: readonly SoundStudioHistoryItem[];
  onLoadTake: (id: string) => void;
  onTogglePinTake: (id: string) => void;
  onDeleteTake: (id: string) => void;
  onAfterLoad?: () => void;
}

/** IndexedDB take history list rendered cleanly inside Pengaturan Lanjutan Topper. */
export function SoundStudioHistorySection({
  historyItems,
  onLoadTake,
  onTogglePinTake,
  onDeleteTake,
  onAfterLoad,
}: SoundStudioHistorySectionProps) {
  const [historyQuery, setHistoryQuery] = useState('');

  const filteredHistory = historyQuery.trim()
    ? historyItems.filter((item) =>
        item.title.toLowerCase().includes(historyQuery.trim().toLowerCase()),
      )
    : historyItems;

  return (
    <GroupedSection title={`Riwayat Rekaman Lokal (${historyItems.length})`}>
      {historyItems.length > 3 ? (
        <div className="relative mb-2">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            placeholder="Cari rekaman lokal..."
            aria-label="Cari riwayat rekaman"
            className="h-9 pl-8 text-xs"
          />
        </div>
      ) : null}

      <GroupedList>
        {filteredHistory.length === 0 ? (
          <GroupedListItem>
            <p className="text-center text-xs text-muted-foreground">
              Belum ada rekaman tersimpan di perangkat ini.
            </p>
          </GroupedListItem>
        ) : (
          filteredHistory.map((item) => (
            <GroupedListItem
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate text-xs font-medium text-foreground">{item.title}</p>
                <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {item.durationSec.toFixed(1)}d · {formatBytes(item.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant={item.pinned ? 'secondary' : 'ghost'}
                  size="icon-xs"
                  aria-label={item.pinned ? 'Lepas pin rekaman' : 'Pin rekaman'}
                  onClick={() => onTogglePinTake(item.id)}
                >
                  <PinIcon className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    onLoadTake(item.id);
                    onAfterLoad?.();
                  }}
                  className="max-md:h-11"
                >
                  <PlayIcon data-icon="inline-start" aria-hidden="true" />
                  <span>Muat ke Studio</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Hapus ${item.title}`}
                  onClick={() => onDeleteTake(item.id)}
                >
                  <Trash2Icon className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </GroupedListItem>
          ))
        )}
      </GroupedList>
    </GroupedSection>
  );
}
