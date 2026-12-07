'use client';

import { useMemo, useState } from 'react';
import { ChevronDownIcon, SearchIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/shared/ui/popover';
import type { ArchiveOverviewData } from '../api/archive.client';

interface InterviewMultiSelectPopoverProps {
  interviews: ArchiveOverviewData['interviews'];
  linkedIds: ReadonlySet<string>;
  disabled?: boolean;
  onToggleInterviewLink: (interviewId: string, isActive: boolean) => void;
}

/**
 * Multi-select dropdown for linking one webhook destination to one or more interviews.
 */
export function InterviewMultiSelectPopover({
  interviews,
  linkedIds,
  disabled = false,
  onToggleInterviewLink,
}: InterviewMultiSelectPopoverProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedInterviews = useMemo(
    () => interviews.filter((item) => linkedIds.has(item.id)),
    [interviews, linkedIds],
  );

  const filteredInterviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return interviews;
    return interviews.filter(
      (item) => item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q),
    );
  }, [interviews, searchQuery]);

  const triggerLabel = useMemo(() => {
    if (selectedInterviews.length === 0) return 'Semua wawancara';
    if (selectedInterviews.length === 1) return selectedInterviews[0]?.title ?? '1 wawancara';
    return `${selectedInterviews.length} wawancara`;
  }, [selectedInterviews]);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearchQuery('');
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            aria-label="Cakupan wawancara"
            className="h-8 max-w-full justify-between gap-2 px-2.5 text-xs font-normal"
          />
        }
      >
        <span className="truncate text-foreground">{triggerLabel}</span>
        <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </PopoverTrigger>

      <PopoverContent align="start" className="w-80 p-2.5">
        <PopoverHeader className="px-1 pb-1">
          <PopoverTitle className="text-xs font-semibold">Cakupan Wawancara</PopoverTitle>
          <PopoverDescription className="text-[11px]">
            Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.
          </PopoverDescription>
        </PopoverHeader>

        {interviews.length > 3 ? (
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul wawancara…"
              className="h-8 pl-8 text-xs"
            />
          </div>
        ) : null}

        <div className="flex max-h-56 flex-col gap-1 overflow-y-auto pr-0.5">
          {filteredInterviews.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">
              Tidak ada wawancara yang cocok.
            </p>
          ) : (
            filteredInterviews.map((interview) => {
              const checked = linkedIds.has(interview.id);
              return (
                <label
                  key={interview.id}
                  className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted/70"
                >
                  <Checkbox
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(nextChecked) =>
                      onToggleInterviewLink(interview.id, nextChecked === true)
                    }
                    className="mt-0.5"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">
                      {interview.title}
                    </span>
                    <span className="block truncate font-mono text-[11px] text-muted-foreground">
                      /{interview.slug}
                    </span>
                  </span>
                </label>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
