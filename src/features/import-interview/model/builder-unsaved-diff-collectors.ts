import {
  normalizeFlowchartEdgeColors,
  normalizeFlowchartPositions,
} from './builder-mutations';
import type { InterviewBuilderDraft } from './builder';
import type { BuilderUnsavedChangeDetail } from './builder-unsaved-diff';
import {
  areDiffValuesEqual,
  summarizeAudioUrlChange,
  summarizeSrtChange,
  summarizeTextChange,
} from './builder-unsaved-diff-question';

const LOCALE_LABELS: Record<InterviewBuilderDraft['locale'], string> = {
  'id-ID': 'Bahasa Indonesia',
  'en-US': 'English',
};

const SKEPTICISM_LABELS: Record<InterviewBuilderDraft['skepticismMode'], string> = {
  off: 'Nonaktif',
  global: 'Semua pertanyaan',
  per_question: 'Atur per pertanyaan',
};

const OPEN_INPUT_MODE_LABELS: Record<InterviewBuilderDraft['openInputMode'], string> = {
  voice_only: 'Suara saja',
  text_only: 'Teks saja',
  per_question: 'Pilih per pertanyaan',
};

const SELFIE_LABELS: Record<InterviewBuilderDraft['selfieMode'], string> = {
  disabled: 'Nonaktif',
  optional: 'Opsional',
  required: 'Wajib',
};

export function collectGeneralDetails(
  base: InterviewBuilderDraft,
  curr: InterviewBuilderDraft,
): BuilderUnsavedChangeDetail[] {
  const out: BuilderUnsavedChangeDetail[] = [];
  const pushAnchor = (
    id: string,
    fieldLabel: string,
    changeSummary: string,
    anchorId: string,
  ) => {
    out.push({ id, fieldLabel, changeSummary, target: { kind: 'anchor', tab: 'general', anchorId } });
  };

  if (!areDiffValuesEqual(base.title, curr.title)) {
    pushAnchor('general:title', 'Judul wawancara', summarizeTextChange(base.title, curr.title), 'iv-title');
  }
  if (!areDiffValuesEqual(base.description, curr.description)) {
    pushAnchor(
      'general:description',
      'Deskripsi singkat',
      summarizeTextChange(base.description, curr.description),
      'iv-desc',
    );
  }
  if (!areDiffValuesEqual(base.slug, curr.slug)) {
    pushAnchor(
      'general:slug',
      'Slug tautan narasumber',
      `Diubah ke /i/${curr.slug.trim() || 'otomatis'}`,
      'iv-slug',
    );
  }
  if (base.locale !== curr.locale) {
    pushAnchor(
      'general:locale',
      'Bahasa utama',
      `Diubah dari ${LOCALE_LABELS[base.locale]} ke ${LOCALE_LABELS[curr.locale]}`,
      'builder-pref-locale',
    );
  }
  if (
    base.durationMode !== curr.durationMode ||
    (curr.durationMode === 'manual' && base.manualMinutes !== curr.manualMinutes) ||
    (base.durationMode === 'manual' && curr.durationMode === 'auto')
  ) {
    pushAnchor(
      'general:duration',
      'Perkiraan durasi',
      curr.durationMode === 'manual'
        ? `Diatur manual menjadi ${curr.manualMinutes} menit`
        : 'Dikembalikan ke perkiraan otomatis',
      'builder-pref-duration',
    );
  }
  if (base.collectRespondentName !== curr.collectRespondentName) {
    pushAnchor(
      'general:respondentName',
      'Tanyakan nama narasumber',
      curr.collectRespondentName
        ? 'Diaktifkan di layar pembuka'
        : 'Dinonaktifkan dari layar pembuka',
      'builder-pref-name',
    );
  }
  if (base.collectRespondentAge !== curr.collectRespondentAge) {
    pushAnchor(
      'general:respondentAge',
      'Tanyakan umur narasumber',
      curr.collectRespondentAge
        ? 'Diaktifkan (opsional dalam tahun)'
        : 'Dinonaktifkan dari layar pembuka',
      'builder-pref-age',
    );
  }

  return out;
}

export function collectAdvancedDetails(
  base: InterviewBuilderDraft,
  curr: InterviewBuilderDraft,
): BuilderUnsavedChangeDetail[] {
  const out: BuilderUnsavedChangeDetail[] = [];
  const pushAdv = (
    id: string,
    fieldLabel: string,
    changeSummary: string,
    anchorId: string,
  ) => {
    out.push({ id, fieldLabel, changeSummary, target: { kind: 'anchor', tab: 'advanced', anchorId } });
  };
  const openingAnchor = (id: string) => (curr.openingEnabled ? id : 'builder-adv-opening');

  if (base.perAnswerConfirm !== curr.perAnswerConfirm) {
    pushAdv(
      'adv:perAnswerConfirm',
      'Konfirmasi tiap jawaban',
      curr.perAnswerConfirm ? 'Diaktifkan' : 'Dinonaktifkan',
      'builder-adv-confirm',
    );
  }
  if (base.finalReview !== curr.finalReview) {
    pushAdv(
      'adv:finalReview',
      'Halaman ulasan akhir',
      curr.finalReview ? 'Diaktifkan' : 'Dinonaktifkan',
      'builder-adv-review',
    );
  }
  if (base.intentTransition !== curr.intentTransition) {
    pushAdv(
      'adv:intentTransition',
      'Animasi transisi intent',
      curr.intentTransition ? 'Diaktifkan di tampilan responden' : 'Dinonaktifkan',
      'builder-adv-intent-transition',
    );
  }
  if (base.skepticismMode !== curr.skepticismMode) {
    pushAdv(
      'adv:skepticismMode',
      'Cek jawaban sebelumnya',
      `Diubah dari "${SKEPTICISM_LABELS[base.skepticismMode]}" ke "${SKEPTICISM_LABELS[curr.skepticismMode]}"`,
      'builder-adv-skepticism',
    );
  }
  if (base.openInputMode !== curr.openInputMode) {
    pushAdv(
      'adv:openInputMode',
      'Metode input jawaban',
      `Diubah dari "${OPEN_INPUT_MODE_LABELS[base.openInputMode]}" ke "${OPEN_INPUT_MODE_LABELS[curr.openInputMode]}"`,
      'builder-adv-open-input',
    );
  }
  if (base.defaultMaxAnswerSeconds !== curr.defaultMaxAnswerSeconds) {
    pushAdv(
      'adv:defaultMaxAnswerSeconds',
      'Batas waktu rekam bawaan',
      `Diubah dari ${base.defaultMaxAnswerSeconds} dtk menjadi ${curr.defaultMaxAnswerSeconds} dtk`,
      'builder-adv-max-sec',
    );
  }
  if (base.retentionDays !== curr.retentionDays) {
    pushAdv(
      'adv:retentionDays',
      'Masa simpan data',
      `Diubah dari ${base.retentionDays} hari menjadi ${curr.retentionDays} hari`,
      'builder-adv-retention',
    );
  }
  if (base.selfieMode !== curr.selfieMode) {
    pushAdv(
      'adv:selfieMode',
      'Dokumentasi foto selfie',
      `Diubah dari "${SELFIE_LABELS[base.selfieMode]}" ke "${SELFIE_LABELS[curr.selfieMode]}"`,
      'builder-adv-selfie',
    );
  }
  if (
    base.selfieAspectRatio !== curr.selfieAspectRatio ||
    base.selfieCustomWidth !== curr.selfieCustomWidth ||
    base.selfieCustomHeight !== curr.selfieCustomHeight
  ) {
    const ratioDesc =
      curr.selfieAspectRatio === 'custom'
        ? `Rasio kustom ${curr.selfieCustomWidth}:${curr.selfieCustomHeight}`
        : `Rasio ${curr.selfieAspectRatio}`;
    pushAdv('adv:selfieRatio', 'Rasio bingkai kamera selfie', `Diubah menjadi ${ratioDesc}`, 'builder-adv-selfie');
  }
  if (base.openingEnabled !== curr.openingEnabled) {
    pushAdv(
      'adv:openingEnabled',
      'Sambutan pembuka',
      curr.openingEnabled ? 'Diaktifkan sebelum Pertanyaan #1' : 'Dinonaktifkan',
      'builder-adv-opening',
    );
  }
  if (!areDiffValuesEqual(base.openingTitle, curr.openingTitle)) {
    pushAdv(
      'adv:openingTitle',
      'Judul sambutan pembuka',
      summarizeTextChange(base.openingTitle, curr.openingTitle),
      openingAnchor('builder-adv-opening-title'),
    );
  }
  if (!areDiffValuesEqual(base.openingMessage, curr.openingMessage)) {
    pushAdv(
      'adv:openingMessage',
      'Naskah sambutan pembuka',
      summarizeTextChange(base.openingMessage, curr.openingMessage),
      openingAnchor('builder-adv-opening-message'),
    );
  }
  if (!areDiffValuesEqual(base.openingAudioUrl, curr.openingAudioUrl)) {
    pushAdv(
      'adv:openingAudioUrl',
      'Suara sambutan pembuka',
      summarizeAudioUrlChange(base.openingAudioUrl, curr.openingAudioUrl),
      openingAnchor('builder-adv-opening-audio'),
    );
  }
  if (
    !areDiffValuesEqual(base.openingAudioSrt, curr.openingAudioSrt) ||
    !areDiffValuesEqual(base.openingAudioCacheKey, curr.openingAudioCacheKey)
  ) {
    pushAdv(
      'adv:openingAudioSrt',
      'Teks SRT suara pembuka',
      summarizeSrtChange(base.openingAudioSrt, curr.openingAudioSrt),
      openingAnchor('builder-adv-opening-audio'),
    );
  }
  if (!areDiffValuesEqual(base.consentVersion, curr.consentVersion)) {
    pushAdv(
      'adv:consentVersion',
      'Versi layar persetujuan',
      `Diubah ke versi ${curr.consentVersion.trim() || 'v1'}`,
      'builder-adv-consent-title',
    );
  }
  if (!areDiffValuesEqual(base.consentTitle, curr.consentTitle)) {
    pushAdv(
      'adv:consentTitle',
      'Judul layar persetujuan',
      summarizeTextChange(base.consentTitle, curr.consentTitle),
      'builder-adv-consent-title',
    );
  }
  if (!areDiffValuesEqual(base.consentBody, curr.consentBody)) {
    pushAdv(
      'adv:consentBody',
      'Teks persetujuan perekaman',
      summarizeTextChange(base.consentBody, curr.consentBody),
      'builder-adv-consent-body',
    );
  }
  if (base.endId !== curr.endId || !areDiffValuesEqual(base.endTitle, curr.endTitle)) {
    pushAdv(
      'adv:endTitle',
      'Header halaman terima kasih',
      summarizeTextChange(base.endTitle, curr.endTitle),
      'builder-adv-end-title',
    );
  }
  if (!areDiffValuesEqual(base.endMessage, curr.endMessage)) {
    pushAdv(
      'adv:endMessage',
      'Subtitle halaman terima kasih',
      summarizeTextChange(base.endMessage, curr.endMessage),
      'builder-adv-end-msg',
    );
  }
  if (!areDiffValuesEqual(base.endActionLabel, curr.endActionLabel)) {
    pushAdv(
      'adv:endActionLabel',
      'Label tombol aksi penutup',
      summarizeTextChange(base.endActionLabel, curr.endActionLabel),
      'builder-adv-end-action',
    );
  }
  if (!areDiffValuesEqual(base.endActionUrl, curr.endActionUrl)) {
    pushAdv(
      'adv:endActionUrl',
      'URL tombol aksi penutup',
      summarizeTextChange(base.endActionUrl, curr.endActionUrl),
      'builder-adv-end-action',
    );
  }
  if (!areDiffValuesEqual(base.endAudioUrl, curr.endAudioUrl)) {
    pushAdv(
      'adv:endAudioUrl',
      'Suara maskot penutup',
      summarizeAudioUrlChange(base.endAudioUrl, curr.endAudioUrl),
      'builder-adv-end-audio',
    );
  }
  if (
    !areDiffValuesEqual(base.endAudioSrt, curr.endAudioSrt) ||
    !areDiffValuesEqual(base.endAudioCacheKey, curr.endAudioCacheKey)
  ) {
    pushAdv(
      'adv:endAudioSrt',
      'Teks SRT suara penutup',
      summarizeSrtChange(base.endAudioSrt, curr.endAudioSrt),
      'builder-adv-end-audio',
    );
  }

  return out;
}

export function collectFlowchartDetails(
  base: InterviewBuilderDraft,
  curr: InterviewBuilderDraft,
): BuilderUnsavedChangeDetail[] {
  const out: BuilderUnsavedChangeDetail[] = [];
  const pushFlow = (id: string, fieldLabel: string, changeSummary: string) => {
    out.push({ id, fieldLabel, changeSummary, target: { kind: 'flowchart_studio' } });
  };

  if (
    !areDiffValuesEqual(
      normalizeFlowchartPositions(base.flowchartPositions),
      normalizeFlowchartPositions(curr.flowchartPositions),
    )
  ) {
    pushFlow('flowchart:positions', 'Tata letak posisi node', 'Posisi kartu pertanyaan di kanvas diperbarui');
  }
  if (base.flowchartOrientation !== curr.flowchartOrientation) {
    pushFlow(
      'flowchart:orientation',
      'Orientasi diagram',
      curr.flowchartOrientation === 'horizontal' ? 'Diubah ke arah mendatar' : 'Diubah ke arah menurun',
    );
  }
  if (base.flowchartArrowStyle !== curr.flowchartArrowStyle) {
    pushFlow('flowchart:arrowStyle', 'Gaya panah alur', 'Bentuk garis penghubung diperbarui');
  }
  if (base.flowchartEdgePattern !== curr.flowchartEdgePattern) {
    pushFlow('flowchart:edgePattern', 'Pola garis alur', 'Pola solid / putus-putus garis diperbarui');
  }
  if (base.flowchartAnimateEdges !== curr.flowchartAnimateEdges) {
    pushFlow(
      'flowchart:animateEdges',
      'Animasi garis alur',
      curr.flowchartAnimateEdges ? 'Animasi aliran diaktifkan' : 'Animasi aliran dimatikan',
    );
  }
  if (base.flowchartHighlightWidth !== curr.flowchartHighlightWidth) {
    pushFlow('flowchart:highlightWidth', 'Ketebalan sorotan alur', 'Ukuran sorotan garis simulasi diperbarui');
  }
  if (
    !areDiffValuesEqual(
      normalizeFlowchartEdgeColors(base.flowchartEdgeColors),
      normalizeFlowchartEdgeColors(curr.flowchartEdgeColors),
    )
  ) {
    pushFlow('flowchart:edgeColors', 'Palet warna garis alur', 'Warna jalur di mode flowchart diubah');
  }

  return out;
}
