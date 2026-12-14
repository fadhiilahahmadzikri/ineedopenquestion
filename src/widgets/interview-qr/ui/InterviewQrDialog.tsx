'use client';

import Link from 'next/link';
import { ExternalLinkIcon, Settings2Icon } from 'lucide-react';
import { useStudioQrConfig } from '@/entities/studio-appearance';
import { PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { CopyClipboardButton } from '@/shared/ui/copy-clipboard-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { buildInterviewQrTargetUrl } from '../lib/resolve-qr-backdrop';
import { InterviewQrPosterCard } from './InterviewQrPosterCard';

export interface InterviewQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  interviewTitle: string;
  status?: 'draft' | 'published' | 'archived';
  visibility?: InterviewVisibility;
}

/**
 * Admin-accessible modal rendering the portrait QR poster with copy link, fullscreen kiosk link,
 * and quick shortcut to QR Studio customization.
 */
export function InterviewQrDialog({
  open,
  onOpenChange,
  slug,
  interviewTitle,
  status,
  visibility,
}: InterviewQrDialogProps) {
  const qrConfig = useStudioQrConfig();
  const targetUrl = buildInterviewQrTargetUrl(slug);
  const notPublicWarning =
    status && status !== 'published'
      ? 'Wawancara ini masih berstatus draf atau arsip. Publikasikan dulu agar narasumber dapat memindai.'
      : visibility === 'private'
        ? 'Wawancara ini bersifat privat. Hanya akun yang diundang dapat mengakses setelah memindai QR.'
        : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>QR Konsen Wawancara</DialogTitle>
          <DialogDescription>
            Tampilkan atau unduh QR untuk diakses narasumber langsung lewat kamera ponsel.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3.5">
          {notPublicWarning ? (
            <Alert>
              <AlertDescription className="text-xs">{notPublicWarning}</AlertDescription>
            </Alert>
          ) : null}

          <InterviewQrPosterCard
            interviewTitle={interviewTitle}
            slug={slug}
            qrConfig={qrConfig}
            targetUrl={targetUrl}
          />

          <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-1.5">
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              {targetUrl}
            </span>
            <CopyClipboardButton
              value={targetUrl}
              label="Salin tautan wawancara"
              copiedLabel="Tautan tersalin"
              showToast
              variant="outline"
              size="icon-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              render={
                <Link
                  href={PAGE_ROUTES.INTERVIEW_QR(slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
              nativeButton={false}
              variant="outline"
              size="sm"
              className="min-h-11 sm:min-h-9"
            >
              <ExternalLinkIcon data-icon="inline-start" className="size-3.5" aria-hidden="true" />
              Layar Penuh
            </Button>
            <Button
              render={<Link href={PAGE_ROUTES.ADMIN_SETTINGS} />}
              nativeButton={false}
              variant="ghost"
              size="sm"
              className="min-h-11 sm:min-h-9"
            >
              <Settings2Icon data-icon="inline-start" className="size-3.5" aria-hidden="true" />
              Edit QR
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
