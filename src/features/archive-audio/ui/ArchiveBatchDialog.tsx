'use client';

import type { AudioStorageStats } from '@/entities/answer';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type { ArchiveOverviewData } from '../api/archive.client';
import type { MaskedDestination } from '../model/types';
import { ArchiveBatchRunner } from './ArchiveBatchRunner';

interface ArchiveBatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stats: AudioStorageStats;
  interviews: ArchiveOverviewData['interviews'];
  destinations: MaskedDestination[];
  interviewLinks: ArchiveOverviewData['interviewLinks'];
  onBatchFinished: () => Promise<void>;
}

export function ArchiveBatchDialog({
  open,
  onOpenChange,
  stats,
  interviews,
  destinations,
  interviewLinks,
  onBatchFinished,
}: ArchiveBatchDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Kirim Paket Arsip Audio</DialogTitle>
          <DialogDescription>
            Pilih wawancara dan saluran webhook tujuan. Rekaman asli baru dihapus setelah ZIP sukses
            diterima tujuan.
          </DialogDescription>
        </DialogHeader>

        <ArchiveBatchRunner
          stats={stats}
          interviews={interviews}
          destinations={destinations}
          interviewLinks={interviewLinks}
          onBatchFinished={onBatchFinished}
        />
      </DialogContent>
    </Dialog>
  );
}
