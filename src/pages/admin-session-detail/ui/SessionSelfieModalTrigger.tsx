'use client';

import { useState, type ReactElement } from 'react';
import { DownloadIcon, ImageIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { buttonVariants } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { ShimmerImage } from '@/shared/ui/shimmer-image';

interface SessionSelfieModalTriggerProps {
  selfieUrl: string;
  downloadUrl: string;
  alt: string;
  aspectRatio?: number;
  label?: string;
  renderTrigger?: (onOpen: () => void) => ReactElement;
}

/** Minimalist image icon trigger beside SessionActionsMenu that opens the selfie modal with download. */
export function SessionSelfieModalTrigger({
  selfieUrl,
  downloadUrl,
  alt,
  aspectRatio = 1,
  label = 'Lihat foto selfie narasumber',
  renderTrigger,
}: SessionSelfieModalTriggerProps) {
  const [open, setOpen] = useState(false);
  const safeRatio = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1;

  return (
    <>
      {renderTrigger ? (
        renderTrigger(() => setOpen(true))
      ) : (
        <ActionIconButton
          label={label}
          variant="outline"
          size="icon"
          className="max-md:size-11 md:size-9"
          onClick={() => setOpen(true)}
          icon={<ImageIcon className="size-4" aria-hidden="true" />}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" cardClassName="p-3 sm:p-4">
          <DialogTitle className="sr-only">{label}</DialogTitle>
          <div className="flex flex-col items-center gap-3 pb-1">
            <ShimmerImage
              src={selfieUrl}
              alt={alt}
              aspectRatio={safeRatio}
              containerStyle={{
                width: `min(100%, calc(70dvh * ${safeRatio}))`,
              }}
              className="rounded-lg bg-muted"
              imgClassName="object-contain"
              errorLabel="Foto selfie gagal dimuat."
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
