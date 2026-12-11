'use client';

import { useState, type ReactElement } from 'react';
import {
  DownloadIcon,
  FileArchiveIcon,
  FileJsonIcon,
  FileSpreadsheetIcon,
  ImageIcon,
} from 'lucide-react';
import { EXPORT_CONFIG } from '@/shared/config';
import type { ExportFormat } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useExportJobs } from '../model/export-jobs-provider';

interface ExportResponsesPopoverProps {
  tenantId?: string;
  interviewId?: string;
  interviewSlug?: string;
  status?: string;
  query?: string;
  trigger?: ReactElement;
}

const EXPORT_FORMAT_ITEMS: ReadonlyArray<{
  format: ExportFormat;
  label: string;
  icon: typeof FileSpreadsheetIcon;
}> = [
  { format: 'xlsx', label: 'Excel (.xlsx)', icon: FileSpreadsheetIcon },
  { format: 'json', label: 'JSON (.json)', icon: FileJsonIcon },
  { format: 'zip', label: 'ZIP + Audio (.zip)', icon: FileArchiveIcon },
  { format: 'selfies_zip', label: 'Foto Selfie (.zip)', icon: ImageIcon },
];

export function ExportResponsesPopover({
  tenantId,
  interviewId,
  interviewSlug,
  status,
  query,
  trigger,
}: ExportResponsesPopoverProps) {
  const [open, setOpen] = useState(false);
  const { startExportJob } = useExportJobs();

  const answerFilenamePrefix = interviewSlug
    ? `jawaban-${interviewSlug}`
    : interviewId
      ? `jawaban-${interviewId.slice(0, 8)}`
      : 'semua-jawaban-wawancara';
  const selfieFilenamePrefix = interviewSlug
    ? `${EXPORT_CONFIG.SELFIE_ZIP_FILENAME_PREFIX}-${interviewSlug}`
    : interviewId
      ? `${EXPORT_CONFIG.SELFIE_ZIP_FILENAME_PREFIX}-${interviewId.slice(0, 8)}`
      : `semua-${EXPORT_CONFIG.SELFIE_ZIP_FILENAME_PREFIX}`;

  function handleSelectFormat(format: ExportFormat) {
    setOpen(false);
    const isSelfieZip = format === 'selfies_zip';
    startExportJob({
      format,
      title: isSelfieZip
        ? interviewSlug
          ? `Foto Selfie ${interviewSlug}`
          : 'Ekspor Foto Selfie'
        : interviewSlug
          ? `Ekspor ${interviewSlug}`
          : 'Ekspor Jawaban',
      tenantId,
      interviewId,
      status,
      query,
      filenamePrefix: isSelfieZip ? selfieFilenamePrefix : answerFilenamePrefix,
    });
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                trigger ?? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Unduh data jawaban"
                  />
                )
              }
            />
          }
        >
          <DownloadIcon aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Unduh data jawaban</TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-52 p-1.5">
        <div className="flex flex-col gap-0.5">
          {EXPORT_FORMAT_ITEMS.map(({ format, label, icon: Icon }) => (
            <button
              key={format}
              type="button"
              onClick={() => handleSelectFormat(format)}
              className="flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium transition-colors max-md:min-h-11 hover:bg-accent hover:text-accent-foreground"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
