'use client';

import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';

interface SessionSelfieModalTriggerProps {
  selfieUrl: string;
  alt: string;
  label?: string;
}

/** Minimalist image icon trigger at the bottom of Admin Detail Jawaban that opens a bare image modal. */
export function SessionSelfieModalTrigger({
  selfieUrl,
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
        <DialogContent className="max-w-lg overflow-hidden p-2 sm:p-3">
          <DialogTitle className="sr-only">{label}</DialogTitle>
          {/* Authenticated admin proxy endpoint serving private R2/Supabase image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={selfieUrl}
            alt={alt}
            className="max-h-[82dvh] w-full rounded-lg bg-muted object-contain"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
