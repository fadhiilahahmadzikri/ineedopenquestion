import { describe, expect, it } from 'vitest';
import {
  formatArchivePlatformLabel,
  formatArchiveStatusLabel,
  formatDurationHuman,
  formatInputMethodLabel,
  formatInterviewStatusLabel,
  formatInterviewVisibilityLabel,
  formatLocaleLabel,
  formatOutboxStatusLabel,
  formatPolarityLabel,
  formatSessionStatusLabel,
  formatShareStatusLabel,
  formatSupersededReasonLabel,
  formatTelegramChatTypeLabel,
  formatTranscriptSourceLabel,
} from './admin-labels';

describe('admin Indonesian label formatters', () => {
  it('maps technical enums into friendly Indonesian labels without leaking camelCase or snake_case', () => {
    expect(formatSessionStatusLabel('in_progress')).toBe('Belum selesai');
    expect(formatSessionStatusLabel('in_progress', { isLiveActive: true })).toBe('Sedang aktif');
    expect(formatSessionStatusLabel('completed')).toBe('Selesai');
    expect(formatSessionStatusLabel('abandoned')).toBe('Tidak dilanjutkan');
    expect(formatSessionStatusLabel('blocked')).toBe('Diblokir');

    expect(formatInterviewStatusLabel('published')).toBe('Aktif');
    expect(formatInterviewStatusLabel('archived')).toBe('Disembunyikan');
    expect(formatInterviewVisibilityLabel('public')).toBe('Publik');
    expect(formatInterviewVisibilityLabel('private')).toBe('Privat');
    expect(formatShareStatusLabel('invited')).toBe('Diundang');
    expect(formatShareStatusLabel('accepted')).toBe('Aktif');
    expect(formatShareStatusLabel('revoked')).toBe('Dicabut');
    expect(formatOutboxStatusLabel('sent')).toBe('Email terkirim');

    expect(formatInputMethodLabel('voice')).toBe('Rekaman suara');
    expect(formatInputMethodLabel('tap')).toBe('Pilihan tombol');
    expect(formatInputMethodLabel('skip')).toBe('Dilewati');
    expect(formatInputMethodLabel('skip', 'answered_previously')).toBe('Dijawab sebelumnya');

    expect(formatTranscriptSourceLabel('web_speech')).toBe('Suara langsung');
    expect(formatTranscriptSourceLabel('server_stt')).toBe('Transkrip server');

    expect(formatSupersededReasonLabel('replaced')).toBe('Diubah narasumber');
    expect(formatArchiveStatusLabel('completed')).toBe('Selesai');
    expect(formatArchivePlatformLabel('discord_webhook')).toBe('Discord Webhook');
    expect(formatTelegramChatTypeLabel('supergroup')).toBe('Supergrup');
    expect(formatPolarityLabel('yes')).toBe('Ya');
    expect(formatLocaleLabel('id')).toBe('Bahasa Indonesia');
  });

  it('formats audio millisecond durations into readable Indonesian units', () => {
    expect(formatDurationHuman(null)).toBe('-');
    expect(formatDurationHuman(4200)).toBe('4 detik');
    expect(formatDurationHuman(60_000)).toBe('1 menit');
    expect(formatDurationHuman(75_000)).toBe('1 menit 15 detik');
  });
});
