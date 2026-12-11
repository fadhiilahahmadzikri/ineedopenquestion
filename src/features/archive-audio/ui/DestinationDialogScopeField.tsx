'use client';

import { useMemo, useState } from 'react';
import { InfoIcon, SearchIcon } from 'lucide-react';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import type { ArchiveOverviewData } from '../api/archive.client';

interface DestinationDialogScopeFieldProps {
  interviews: ArchiveOverviewData['interviews'];
  selectedIds: ReadonlySet<string>;
  onToggleInterview: (interviewId: string, checked: boolean) => void;
}

const SCOPE_INFO_TOOLTIP =
  'Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.';

/**
 * Compact multi-select interview scope checklist rendered inside the webhook Edit dialog.
 * Selecting zero items represents "Semua wawancara".
 */
export function DestinationDialogScopeField({
  interviews,
  selectedIds,
  onToggleInterview,
}: DestinationDialogScopeFieldProps) {
  const [query, setQuery] = useState('');
  const [tipOpen, setTipOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return interviews;
    return interviews.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q),
    );
  }, [interviews, query]);

  const summaryText =
    selectedIds.size === 0 ? 'Semua wawancara' : `${selectedIds.size} dipilih`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium text-foreground">Cakupan wawancara</span>
          <TooltipProvider delay={0}>
            <Tooltip open={tipOpen} onOpenChange={setTipOpen}>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label="Informasi cakupan wawancara"
                    onClick={() => setTipOpen((prev) => !prev)}
                    className="relative inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors after:absolute after:-inset-2 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                }
              >
                <InfoIcon className="size-3.5" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs leading-snug">
                {SCOPE_INFO_TOOLTIP}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <span className="text-xs text-muted-foreground">{summaryText}</span>
      </div>

      {interviews.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
          Belum ada wawancara. Saluran akan berlaku untuk semua wawancara yang dibuat nanti.
        </p>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 p-2.5">
          {interviews.length >= 4 ? (
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul wawancara"
                aria-label="Cari judul wawancara"
                className="h-8 pl-8 text-xs"
              />
            </div>
          ) : null}

          <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-2 py-2 text-xs text-muted-foreground">
                Tidak ada wawancara yang cocok.
              </p>
            ) : (
              filtered.map((interview) => {
                const checked = selectedIds.has(interview.id);
                return (
                  <label
                    key={interview.id}
                    className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(next) => onToggleInterview(interview.id, next === true)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-foreground">
                        {interview.title}
                      </span>
                      <span className="block truncate font-mono text-xs text-muted-foreground">
                        /{interview.slug}
                      </span>
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
