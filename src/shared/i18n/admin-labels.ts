import {
  PREVIOUSLY_ANSWERED_CAPTURE_REASON,
  type ArchiveStageKey,
  type EmailOutboxStatus,
  type InterviewShareStatus,
  type InterviewVisibility,
  type SessionQuestionStage,
  type SessionStatus,
} from '@/shared/config';

const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  in_progress: 'Belum selesai',
  completed: 'Selesai',
  abandoned: 'Tidak dilanjutkan',
  blocked: 'Diblokir',
};

const INTERVIEW_VISIBILITY_LABELS: Record<InterviewVisibility, string> = {
  public: 'Publik',
  private: 'Privat',
};

const INTERVIEW_SHARE_STATUS_LABELS: Record<InterviewShareStatus, string> = {
  invited: 'Diundang',
  accepted: 'Aktif',
  revoked: 'Dicabut',
};

const EMAIL_OUTBOX_STATUS_LABELS: Record<EmailOutboxStatus, string> = {
  pending: 'Menunggu kirim',
  sending: 'Sedang mengirim',
  sent: 'Email terkirim',
  failed: 'Gagal mengirim',
  skipped: 'Dilewati',
};

const INTERVIEW_STATUS_LABELS: Record<'draft' | 'published' | 'archived', string> = {
  draft: 'Draf',
  published: 'Aktif',
  archived: 'Diarsipkan',
};

const INPUT_METHOD_LABELS: Record<'voice' | 'tap' | 'skip' | 'text', string> = {
  voice: 'Rekaman suara',
  tap: 'Pilihan tombol',
  skip: 'Dilewati',
  text: 'Ketik manual',
};

const TRANSCRIPT_SOURCE_LABELS: Record<'web_speech' | 'server_stt' | 'none', string> = {
  web_speech: 'Suara langsung',
  server_stt: 'Transkrip server',
  none: 'Belum ada teks',
};

const TRANSCRIPT_STATUS_LABELS: Record<'none' | 'pending' | 'done' | 'failed', string> = {
  none: 'Tanpa transkrip',
  pending: 'Sedang diproses',
  done: 'Selesai',
  failed: 'Gagal',
};

const SUPERSEDED_REASON_LABELS: Record<'replaced' | 'branch_changed', string> = {
  replaced: 'Diubah narasumber',
  branch_changed: 'Berubah mengikuti cabang',
};

const ARCHIVE_STATUS_LABELS: Record<'sending' | 'sent' | 'completed' | 'failed', string> = {
  sending: 'Sedang mengirim',
  sent: 'Terkirim',
  completed: 'Selesai',
  failed: 'Gagal',
};

const ARCHIVE_STAGE_LABELS: Record<ArchiveStageKey, string> = {
  queued: 'Menunggu proses',
  selecting_candidates: 'Memilih berkas audio',
  downloading_media: 'Mengunduh rekaman & swafoto',
  building_zip: 'Menyusun paket ZIP',
  uploading_destinations: 'Mengirim ke tujuan arsip',
  recording_receipts: 'Mencatat status arsip',
  cleaning_storage: 'Membersihkan storage sumber',
  completed: 'Selesai',
  failed: 'Gagal',
};

const ARCHIVE_PLATFORM_LABELS: Record<
  'discord_webhook' | 'telegram_bot' | 'generic_webhook' | 'google_drive',
  string
> = {
  discord_webhook: 'Discord Webhook',
  telegram_bot: 'Bot Telegram',
  generic_webhook: 'Webhook Custom',
  google_drive: 'Google Drive',
};

const TELEGRAM_CHAT_TYPE_LABELS: Record<
  'private' | 'group' | 'supergroup' | 'channel' | 'unknown',
  string
> = {
  private: 'Chat pribadi',
  group: 'Grup',
  supergroup: 'Supergrup',
  channel: 'Channel',
  unknown: 'Lainnya',
};

const POLARITY_LABELS: Record<'positive' | 'negative' | 'yes' | 'no' | 'uncertain', string> = {
  positive: 'Positif',
  negative: 'Negatif',
  yes: 'Ya',
  no: 'Tidak',
  uncertain: 'Kurang pasti',
};

const LOCALE_LABELS: Record<'id' | 'en', string> = {
  id: 'Bahasa Indonesia',
  en: 'Bahasa Inggris',
};

export function formatSessionStatusLabel(
  status: string,
  options?: { isLiveActive?: boolean },
): string {
  if (status === 'in_progress' && options?.isLiveActive) {
    return 'Sedang aktif';
  }
  return SESSION_STATUS_LABELS[status as keyof typeof SESSION_STATUS_LABELS] ?? status;
}

export function formatInterviewStatusLabel(status: string): string {
  return INTERVIEW_STATUS_LABELS[status as keyof typeof INTERVIEW_STATUS_LABELS] ?? status;
}

export function formatInterviewVisibilityLabel(visibility: string): string {
  return (
    INTERVIEW_VISIBILITY_LABELS[visibility as keyof typeof INTERVIEW_VISIBILITY_LABELS] ??
    visibility
  );
}

export function formatShareStatusLabel(status: string): string {
  return (
    INTERVIEW_SHARE_STATUS_LABELS[status as keyof typeof INTERVIEW_SHARE_STATUS_LABELS] ?? status
  );
}

export function formatOutboxStatusLabel(status: string): string {
  return (
    EMAIL_OUTBOX_STATUS_LABELS[status as keyof typeof EMAIL_OUTBOX_STATUS_LABELS] ?? status
  );
}

export function formatInputMethodLabel(method: string, degradedReason?: string | null): string {
  if (method === 'skip' && degradedReason === PREVIOUSLY_ANSWERED_CAPTURE_REASON) {
    return 'Dijawab sebelumnya';
  }
  return INPUT_METHOD_LABELS[method as keyof typeof INPUT_METHOD_LABELS] ?? method;
}

export function formatTranscriptSourceLabel(source: string): string {
  return TRANSCRIPT_SOURCE_LABELS[source as keyof typeof TRANSCRIPT_SOURCE_LABELS] ?? source;
}

export function formatTranscriptStatusLabel(status: string): string {
  return TRANSCRIPT_STATUS_LABELS[status as keyof typeof TRANSCRIPT_STATUS_LABELS] ?? status;
}

export function formatSupersededReasonLabel(reason: string): string {
  return SUPERSEDED_REASON_LABELS[reason as keyof typeof SUPERSEDED_REASON_LABELS] ?? reason;
}

export function formatArchiveStatusLabel(status: string): string {
  return ARCHIVE_STATUS_LABELS[status as keyof typeof ARCHIVE_STATUS_LABELS] ?? status;
}

export function formatArchiveStageLabel(stage: string): string {
  return ARCHIVE_STAGE_LABELS[stage as keyof typeof ARCHIVE_STAGE_LABELS] ?? stage;
}

export function formatArchivePlatformLabel(platform: string): string {
  return ARCHIVE_PLATFORM_LABELS[platform as keyof typeof ARCHIVE_PLATFORM_LABELS] ?? platform;
}

export function formatTelegramChatTypeLabel(chatType: string): string {
  return TELEGRAM_CHAT_TYPE_LABELS[chatType as keyof typeof TELEGRAM_CHAT_TYPE_LABELS] ?? chatType;
}

export function formatPolarityLabel(polarity: string): string {
  return POLARITY_LABELS[polarity as keyof typeof POLARITY_LABELS] ?? polarity;
}

export function formatLocaleLabel(locale: string): string {
  return LOCALE_LABELS[locale as keyof typeof LOCALE_LABELS] ?? locale;
}

export function formatDurationHuman(ms: number | null): string {
  if (ms === null || ms < 0) return '-';
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} detik`;
  const minutes = Math.floor(totalSeconds / 60);
  const remSeconds = totalSeconds % 60;
  return remSeconds === 0 ? `${minutes} menit` : `${minutes} menit ${remSeconds} detik`;
}

export function formatSessionQuestionPositionLabel(input: {
  stage: SessionQuestionStage;
  questionNumber: number | null;
}): string {
  if (input.stage === 'completed') return '-';
  if (input.stage === 'review') return 'Tahap akhir';
  if (typeof input.questionNumber === 'number' && input.questionNumber > 0) {
    return `Pertanyaan ${input.questionNumber}`;
  }
  return '-';
}
