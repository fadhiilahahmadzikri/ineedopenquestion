import { formatArchivePlatformLabel } from '@/shared/i18n';
import { extractPlainTextFromSrt } from '@/shared/lib/stt';
import type { InterviewBuilderDraft } from './builder';
import { indexFlowchartQuestions } from './flowchart-search';
import type { SelectableWebhookDestination } from '../ui/InterviewDestinationsSection';
import type { BuilderSectionTab } from '../ui/InterviewStepperTabs';

export type BuilderSearchItemKind = 'question' | 'field' | 'setting' | 'destination';

export interface BuilderSearchItem {
  id: string;
  kind: BuilderSearchItemKind;
  tab: BuilderSectionTab;
  tabLabel: string;
  anchorId: string;
  questionId?: string;
  orderNumber?: number;
  title: string;
  subtitle: string;
  badgeLabel: string;
  disabled?: boolean;
  hasAudio?: boolean;
  hasSrt?: boolean;
  searchTokens: {
    exactIdLower: string;
    orderToken: string;
    titleLower: string;
    subtitleLower: string;
    extraLower: string;
  };
}

export const BUILDER_TAB_LABELS: Record<BuilderSectionTab, string> = {
  general: 'Informasi Umum',
  questions: 'Daftar Pertanyaan',
  advanced: 'Pengaturan Lanjutan',
  destinations: 'Backup Wawancara',
};

const BUILDER_TAB_ORDER: Record<BuilderSectionTab, number> = {
  general: 0,
  questions: 1,
  advanced: 2,
  destinations: 3,
};

function makeIndexedItem(
  base: Omit<BuilderSearchItem, 'searchTokens'>,
  extraKeywords: readonly string[],
): BuilderSearchItem {
  return {
    ...base,
    searchTokens: {
      exactIdLower: (base.questionId ?? base.anchorId).toLowerCase(),
      orderToken: base.orderNumber !== undefined ? String(base.orderNumber) : '',
      titleLower: base.title.toLowerCase(),
      subtitleLower: base.subtitle.toLowerCase(),
      extraLower: `${base.tabLabel} ${base.badgeLabel} ${extraKeywords.join(' ')}`.toLowerCase(),
    },
  };
}

function staticEntry(
  tab: BuilderSectionTab,
  kind: 'field' | 'setting' | 'destination',
  id: string,
  anchorId: string,
  title: string,
  subtitle: string,
  badgeLabel: string,
  keywords: readonly string[],
  extras?: { hasAudio?: boolean; hasSrt?: boolean },
): BuilderSearchItem {
  return makeIndexedItem(
    {
      id,
      kind,
      tab,
      tabLabel: BUILDER_TAB_LABELS[tab],
      anchorId,
      title,
      subtitle,
      badgeLabel,
      ...extras,
    },
    keywords,
  );
}

function buildStaticFieldItems(
  draft: InterviewBuilderDraft,
  autoMinutes: number,
  destCount: number,
): BuilderSearchItem[] {
  const durationSummary =
    draft.durationMode === 'manual'
      ? `Manual (${draft.manualMinutes} menit)`
      : `Otomatis (~${autoMinutes} menit)`;
  const localeLabel = draft.locale === 'en-US' ? 'English' : 'Bahasa Indonesia';
  const endSrtText = draft.endAudioSrt ? extractPlainTextFromSrt(draft.endAudioSrt) : '';

  return [
    staticEntry('general', 'field', 'field:iv-title', 'iv-title', 'Judul Wawancara', draft.title.trim() || 'Belum diisi', 'Umum', ['judul', 'title', 'nama wawancara']),
    staticEntry('general', 'field', 'field:iv-desc', 'iv-desc', 'Deskripsi Singkat', draft.description.trim() || 'Opsional, ringkasan wawancara', 'Umum', ['deskripsi', 'keterangan', 'description']),
    staticEntry('general', 'field', 'field:iv-slug', 'iv-slug', 'Slug Tautan Narasumber', `/i/${draft.slug || 'otomatis'}`, 'Umum', ['slug', 'link', 'tautan', 'url']),
    staticEntry('general', 'setting', 'setting:locale', 'builder-pref-locale', 'Bahasa Utama', localeLabel, 'Pengaturan', ['bahasa', 'locale', 'indonesia', 'english']),
    staticEntry('general', 'setting', 'setting:duration', 'builder-pref-duration', 'Perkiraan Durasi', durationSummary, 'Pengaturan', ['durasi', 'menit', 'estimasi', 'waktu']),
    staticEntry('general', 'setting', 'setting:respondent-name', 'builder-pref-name', 'Tanyakan nama narasumber', draft.collectRespondentName ? 'Aktif' : 'Nonaktif', 'Pengaturan', ['nama', 'responden', 'narasumber']),
    staticEntry('general', 'setting', 'setting:respondent-age', 'builder-pref-age', 'Tanyakan umur narasumber', draft.collectRespondentAge ? 'Aktif (tahun)' : 'Nonaktif', 'Pengaturan', ['umur', 'usia', 'tahun', 'responden', 'narasumber']),
    staticEntry('advanced', 'setting', 'setting:per-answer-confirm', 'builder-adv-confirm', 'Konfirmasi tiap jawaban sebelum lanjut', draft.perAnswerConfirm ? 'Aktif · Alur Jawaban' : 'Nonaktif · Alur Jawaban', 'Lanjutan', ['konfirmasi', 'transkrip', 'alur jawaban']),
    staticEntry('advanced', 'setting', 'setting:final-review', 'builder-adv-review', 'Tampilkan halaman ulasan akhir', draft.finalReview ? 'Aktif · Alur Jawaban' : 'Nonaktif · Alur Jawaban', 'Lanjutan', ['ulasan', 'review', 'akhir']),
    staticEntry('advanced', 'setting', 'setting:intent-transition', 'builder-adv-intent-transition', 'Animasi transisi intent', draft.intentTransition ? 'Aktif · Tema Biru' : 'Nonaktif · Minimalis', 'Lanjutan', ['transisi', 'intent', 'animasi', 'efek', 'komet', 'biru']),
    staticEntry('advanced', 'setting', 'setting:skepticism', 'builder-adv-skepticism', 'Cek jawaban sebelumnya', `Mode: ${draft.skepticismMode}`, 'Lanjutan', ['skeptic', 'cek jawaban', 'sebelumnya']),
    staticEntry('advanced', 'setting', 'setting:open-input', 'builder-adv-open-input', 'Metode input jawaban', `Mode: ${draft.openInputMode}`, 'Lanjutan', ['input', 'teks', 'ketik', 'suara', 'audio', 'nulis']),
    staticEntry('advanced', 'setting', 'setting:max-seconds', 'builder-adv-max-sec', 'Batas waktu rekam', `${draft.defaultMaxAnswerSeconds} detik per pertanyaan`, 'Lanjutan', ['batas', 'rekam', 'durasi', 'detik', 'timer']),
    staticEntry('advanced', 'setting', 'setting:retention-days', 'builder-adv-retention', 'Masa simpan data', `${draft.retentionDays} hari di server`, 'Lanjutan', ['retensi', 'simpan', 'hari', 'server']),
    staticEntry('advanced', 'setting', 'setting:selfie', 'builder-adv-selfie', 'Kebutuhan Selfie & Rasio Kamera', `Mode selfie: ${draft.selfieMode}`, 'Lanjutan', ['foto', 'selfie', 'swafoto', 'kamera', 'rasio', 'bingkai']),
    staticEntry('advanced', 'setting', 'setting:opening-greeting', 'builder-adv-opening', 'Sambutan Pembuka & Suara Pembuka', draft.openingEnabled ? draft.openingTitle.trim() || draft.openingMessage.trim() || 'Aktif sebelum Pertanyaan #1' : 'Nonaktif', 'Lanjutan', ['sambutan', 'pembuka', 'intro', 'greeting', 'suara pembuka', draft.openingMessage], { hasAudio: Boolean(draft.openingAudioUrl.trim()), hasSrt: Boolean(draft.openingAudioUrl.trim() && draft.openingAudioSrt?.trim()) }),
    staticEntry('advanced', 'field', 'field:consent-title', 'builder-adv-consent-title', 'Judul Layar Pembuka', draft.consentTitle.trim() || 'Layar Persetujuan Awal', 'Lanjutan', ['persetujuan', 'consent', 'izin', 'pembuka']),
    staticEntry('advanced', 'field', 'field:consent-body', 'builder-adv-consent-body', 'Teks Persetujuan Perekaman', draft.consentBody.trim() || 'Layar Persetujuan Awal', 'Lanjutan', ['persetujuan', 'consent', 'syarat', 'izin']),
    staticEntry('advanced', 'field', 'field:end-title', 'builder-adv-end-title', 'Header Halaman Terima Kasih', draft.endTitle.trim() || 'Halaman Terima Kasih', 'Lanjutan', ['terima kasih', 'selesai', 'penutup', 'ending']),
    staticEntry('advanced', 'field', 'field:end-msg', 'builder-adv-end-msg', 'Subtitle / Transkrip Penutup', draft.endMessage.trim() || 'Halaman Terima Kasih', 'Lanjutan', ['pesan penutup', 'terima kasih', 'ending']),
    staticEntry('advanced', 'field', 'field:end-action', 'builder-adv-end-action', 'Tombol Aksi Penutup', draft.endActionLabel.trim() || draft.endActionUrl.trim() || 'Tautan CTA setelah selesai', 'Lanjutan', ['cta', 'tombol', 'url penutup', 'aksi']),
    staticEntry('advanced', 'field', 'field:end-audio', 'builder-adv-end-audio', 'Suara Maskot Penutup', draft.endAudioUrl.trim() ? 'Audio penutup terpasang' : 'Opsional audio penutup', 'Lanjutan', ['suara penutup', 'audio penutup', 'maskot', 'srt', endSrtText], { hasAudio: Boolean(draft.endAudioUrl.trim()), hasSrt: Boolean(draft.endAudioUrl.trim() && draft.endAudioSrt?.trim()) }),
    ...(destCount === 0
      ? [staticEntry('destinations', 'destination', 'field:destinations-empty', 'builder-dest-section', 'Integrasi Saluran Backup', 'Discord, Telegram, Google Drive, atau Webhook', 'Backup', ['webhook', 'discord', 'telegram', 'drive', 'cadangan'])]
      : []),
  ];
}

/**
 * Builds a single pre-normalized in-memory search index across all Interview Builder tabs
 * (General Info, Questions + SRT transcripts, Advanced Settings, and Backup Destinations).
 */
export function buildInterviewBuilderSearchIndex(params: {
  draft: InterviewBuilderDraft;
  availableDestinations: readonly SelectableWebhookDestination[];
  linkedDestIds: readonly string[];
  autoMinutes: number;
}): BuilderSearchItem[] {
  const { draft, availableDestinations, linkedDestIds, autoMinutes } = params;
  const linkedSet = new Set(linkedDestIds);

  const indexedQuestions = indexFlowchartQuestions(draft).map((item) => {
    const srtPlain = item.question.promptAudioSrt
      ? extractPlainTextFromSrt(item.question.promptAudioSrt)
      : '';
    const postMediaSrtPlain = item.question.promptMedia?.postMediaAudioSrt
      ? extractPlainTextFromSrt(item.question.promptMedia.postMediaAudioSrt)
      : '';
    const hasPostMediaAudio = Boolean(
      item.question.promptMedia?.url?.trim() &&
        item.question.promptMedia?.postMediaAudioUrl?.trim(),
    );
    const hasSrt = Boolean(
      (item.hasAudio && srtPlain) || (hasPostMediaAudio && postMediaSrtPlain),
    );
    const mediaUrl = item.question.promptMedia?.url?.trim() ?? '';
    const metaParts = [
      `#${item.orderNumber}`,
      item.id,
      item.branchHint,
      hasPostMediaAudio ? 'Media + Penutup' : mediaUrl ? 'Media' : null,
      item.question.helper.trim() || null,
    ].filter(Boolean);

    return makeIndexedItem(
      {
        id: `question:${item.id}`,
        kind: 'question',
        tab: 'questions',
        tabLabel: BUILDER_TAB_LABELS.questions,
        anchorId: `builder-question-${item.id}`,
        questionId: item.id,
        orderNumber: item.orderNumber,
        title: item.promptText,
        subtitle: metaParts.join(' · '),
        badgeLabel: item.typeLabel,
        disabled: item.disabled,
        hasAudio: item.hasAudio || hasPostMediaAudio,
        hasSrt,
      },
      [
        item.question.helper,
        item.branchHint ?? '',
        srtPlain,
        postMediaSrtPlain,
        mediaUrl ? `media video gambar lampiran ${mediaUrl}` : '',
        hasPostMediaAudio ? 'audio recording penutup media padding akhir' : '',
        item.hasAudio || hasPostMediaAudio ? 'audio suara' : 'tanpa audio',
        hasSrt ? 'srt subtitle transkrip' : '',
        item.disabled ? 'nonaktif' : 'aktif',
      ],
    );
  });

  const indexedDestinations = availableDestinations.map((dest) => {
    const isLinked = linkedSet.has(dest.id);
    const platformLabel = formatArchivePlatformLabel(dest.platform);
    return makeIndexedItem(
      {
        id: `dest:${dest.id}`,
        kind: 'destination',
        tab: 'destinations',
        tabLabel: BUILDER_TAB_LABELS.destinations,
        anchorId: `builder-dest-${dest.id}`,
        title: dest.name,
        subtitle: `${platformLabel} · ${dest.maskedTarget}`,
        badgeLabel: isLinked ? 'Terhubung' : 'Backup',
        disabled: !dest.isEnabled,
      },
      ['webhook', platformLabel, dest.platform, isLinked ? 'terhubung aktif' : 'belum terhubung'],
    );
  });

  return [
    ...indexedQuestions,
    ...buildStaticFieldItems(draft, autoMinutes, availableDestinations.length),
    ...indexedDestinations,
  ];
}

function scoreIndexedItem(item: BuilderSearchItem, tokens: readonly string[]): number {
  const { exactIdLower, orderToken, titleLower, subtitleLower, extraLower } = item.searchTokens;
  let totalScore = 0;

  for (const rawToken of tokens) {
    const numericToken = rawToken.replace(/^#/, '');
    if (orderToken && numericToken === orderToken) {
      totalScore += 100;
      continue;
    }
    if (rawToken === exactIdLower) {
      totalScore += 95;
      continue;
    }
    if (titleLower.startsWith(rawToken)) {
      totalScore += 80;
      continue;
    }
    if (orderToken && orderToken.startsWith(numericToken) && /^\d+$/.test(numericToken)) {
      totalScore += 72;
      continue;
    }
    if (titleLower.includes(rawToken)) {
      totalScore += 62;
      continue;
    }
    if (subtitleLower.includes(rawToken)) {
      totalScore += 45;
      continue;
    }
    if (extraLower.includes(rawToken)) {
      totalScore += 28;
      continue;
    }
    return 0;
  }

  return totalScore;
}

/**
 * Evaluates pre-indexed builder records using multi-token AND scoring so results
 * stay ordered cleanly across tabs, question sequence numbers, settings, and webhooks.
 */
export function filterBuilderSearchItems(
  items: readonly BuilderSearchItem[],
  query: string,
): BuilderSearchItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...items];
  }
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return [...items];
  }

  return items
    .map((item) => ({ item, score: scoreIndexedItem(item, tokens) }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        BUILDER_TAB_ORDER[a.item.tab] - BUILDER_TAB_ORDER[b.item.tab] ||
        (a.item.orderNumber ?? Number.MAX_SAFE_INTEGER) -
          (b.item.orderNumber ?? Number.MAX_SAFE_INTEGER),
    )
    .map((entry) => entry.item);
}
