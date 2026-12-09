'use client';

import { useState } from 'react';
import { DownloadIcon, ImageIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { buttonVariants } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';

interface SessionSelfieModalTriggerProps {
  selfieUrl: string;
  downloadUrl: string;
  alt: string;
  label?: string;
}

/** Minimalist image icon trigger beside SessionActionsMenu that opens the selfie modal with download. */
export function SessionSelfieModalTrigger({
  selfieUrl,
  downloadUrl,
  alt,
  label = 'Lihat foto selfie narasumber',
}: SessionSelfieModalTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <ActionIconButton
        label={label}
        variant="outline"
        size="icon"
        className="max-md:size-11 md:size-9"
        onClick={() => setOpen(true)}
        icon={<ImageIcon className="size-4" aria-hidden="true" />}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" cardClassName="p-3 sm:p-4">
          <DialogTitle className="sr-only">{label}</DialogTitle>
          <div className="flex flex-col items-center gap-3 pb-1">
            {/* Authenticated admin proxy endpoint serving private R2/Supabase image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selfieUrl}
              alt={alt}
              className="max-h-[75dvh] w-full rounded-lg bg-muted object-contain"
            />
            <a
              href={downloadUrl}
              download
              className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'min-h-11 gap-2 rounded-xl px-5')}
            >
              <DownloadIcon className="size-4" aria-hidden="true" />
              Unduh Foto
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
