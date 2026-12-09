import { toast } from 'sonner';

export function notifyStoragePurgeOutcome(
  res: {
    deletedCount: number;
    deletedOrphanCount: number;
    protectedActiveSessionsCount: number;
  },
  options?: {
    storageLabel?: string;
    mediaLabel?: string;
  },
): void {
  const storageLabel = options?.storageLabel ?? 'object storage';
  const mediaLabel = options?.mediaLabel ?? 'file audio';

  if (res.deletedCount === 0) {
    toast.info(
      res.protectedActiveSessionsCount > 0
        ? `Tidak ada ${mediaLabel} yang dihapus. ${res.protectedActiveSessionsCount} sesi masih aktif dibuka responden.`
        : `Tidak ada ${mediaLabel} atau file sisa yang perlu dihapus.`,
    );
    return;
  }

  const orphanNote =
    res.deletedOrphanCount > 0 ? ` (termasuk ${res.deletedOrphanCount} file sisa bucket)` : '';
  toast.success(
    `${res.deletedCount} ${mediaLabel} dibersihkan dari ${storageLabel}${orphanNote}. Transkrip tetap aman di database.`,
  );
}

export function notifySessionPurgeOutcome(res: {
  deletedSessions: number;
  deletedAnswers: number;
  deletedAudioFiles: number;
  protectedActiveSessionsCount: number;
}): void {
  if (res.deletedSessions === 0) {
    toast.info(
      res.protectedActiveSessionsCount > 0
        ? `0 sesi dihapus. ${res.protectedActiveSessionsCount} sesi masih sedang aktif dibuka responden dan dilindungi.`
        : 'Tidak ada sesi ter-backup atau sesi kosong yang memenuhi syarat purge.',
    );
    return;
  }

  toast.success(
    `Berhasil purge ${res.deletedSessions} sesi (${res.deletedAnswers} jawaban, ${res.deletedAudioFiles} file audio) dari Supabase.`,
  );
}
