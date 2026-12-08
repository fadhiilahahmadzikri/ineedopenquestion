const SESSION_STATUS_LABELS: Record<'in_progress' | 'completed' | 'abandoned', string> = {
  in_progress: 'Belum selesai',
  completed: 'Selesai',
  abandoned: 'Tidak dilanjutkan',
};

const INTERVIEW_STATUS_LABELS: Record<'draft' | 'published' | 'archived', string> = {
  draft: 'Draf',
  published: 'Aktif (Publik)',
  archived: 'Disembunyikan',
};

const INPUT_METHOD_LABELS: Record<'voice' | 'tap' | 'skip', string> = {
  voice: 'Rekaman suara',
  tap: 'Pilihan tombol',
  skip: 'Dilewati',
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

export function formatInputMethodLabel(method: string): string {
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
