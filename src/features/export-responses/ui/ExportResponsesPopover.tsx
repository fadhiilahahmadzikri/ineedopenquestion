'use client';

import { DownloadIcon, FileSpreadsheetIcon, FileJsonIcon } from 'lucide-react';
import { API_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/shared/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

interface ExportResponsesPopoverProps {
  interviewId?: string;
}

export function ExportResponsesPopover({ interviewId }: ExportResponsesPopoverProps) {
  const queryPrefix = interviewId
    ? `${API_ROUTES.ADMIN_EXPORT}?interviewId=${encodeURIComponent(interviewId)}&`
    : `${API_ROUTES.ADMIN_EXPORT}?`;

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="max-md:size-11 md:size-9"
                  aria-label="Unduh data jawaban"
                />
              }
            />
          }
        >
          <DownloadIcon aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Unduh data jawaban</TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-56 p-2">
        <PopoverHeader className="px-2 py-1">
          <PopoverTitle className="text-xs font-medium text-muted-foreground">
            Pilih Format Unduhan
          </PopoverTitle>
        </PopoverHeader>
        <div className="flex flex-col gap-1 pt-1">
          <a
            href={`${queryPrefix}format=csv`}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <FileSpreadsheetIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-medium">Excel (.csv)</span>
              <span className="text-xs text-muted-foreground">Siap dibuka di Excel atau Sheets</span>
            </div>
          </a>
          <a
            href={`${queryPrefix}format=json`}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <FileJsonIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-medium">Data Mentah (.json)</span>
              <span className="text-xs text-muted-foreground">Struktur lengkap untuk olah data</span>
            </div>
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
}
