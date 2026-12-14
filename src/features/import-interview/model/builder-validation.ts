import {
  estimateInterviewMinutes,
  validateInterview,
  validateQuestionAudioUrl,
  validateQuestionMediaUrl,
} from '@/entities/interview';
import {
  builderDraftToDefinition,
  resolveDraftStartId,
  type InterviewBuilderDraft,
} from './builder';

/**
 * Estimates total duration in minutes when durationMode is set to automatic.
 */
export function previewEstimatedMinutes(draft: InterviewBuilderDraft): number {
  const def = builderDraftToDefinition({ ...draft, durationMode: 'auto' });
  return estimateInterviewMinutes(def);
}

/**
 * Validates the complete builder draft and DAG topology with human-friendly Indonesian messages.
 */
export function validateBuilderDraftHuman(draft: InterviewBuilderDraft): string | null {
  if (!draft.title.trim()) {
    return 'Judul wawancara wajib diisi.';
  }
  const cleanSlug = draft.slug.trim();
  if (cleanSlug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(cleanSlug)) {
    return 'Ujung tautan (slug) hanya boleh huruf kecil, angka, dan tanda hubung di tengah.';
  }
  if (
    draft.openingEnabled &&
    !draft.openingMessage.trim() &&
    !draft.openingAudioUrl.trim()
  ) {
    return 'Isi naskah sambutan atau pasang suara pembuka saat sambutan diaktifkan.';
  }
  if (draft.openingAudioUrl.trim()) {
    const openingAudioRes = validateQuestionAudioUrl(draft.openingAudioUrl);
    if (!openingAudioRes.ok) {
      return `Link audio sambutan pembuka tidak valid (${openingAudioRes.error.message}).`;
    }
  }
  if (draft.questions.length === 0) {
    return 'Tambahkan minimal 1 pertanyaan.';
  }
  if (!resolveDraftStartId(draft)) {
    return 'Titik Mulai belum dihubungkan ke pertanyaan mana pun.';
  }
  for (let i = 0; i < draft.questions.length; i += 1) {
    const q = draft.questions[i];
    if (!q?.prompt.trim()) {
      return `Teks pertanyaan ke-${i + 1} belum diisi.`;
    }
    if (q.type === 'open' && !q.next.trim()) {
      return `Jalur keluar pertanyaan ke-${i + 1} belum terhubung.`;
    }
    if (q.type === 'binary' && (!q.positiveNext.trim() || !q.negativeNext.trim())) {
      return `Cabang jawaban pertanyaan ke-${i + 1} belum seluruhnya terhubung.`;
    }
    if (q.promptAudioUrl.trim()) {
      const audioRes = validateQuestionAudioUrl(q.promptAudioUrl);
      if (!audioRes.ok) {
        return `Link audio pertanyaan ke-${i + 1} tidak valid (${audioRes.error.message}).`;
      }
    }
    if (q.promptMedia?.url.trim()) {
      const mediaRes = validateQuestionMediaUrl(q.promptMedia.url);
      if (!mediaRes.ok) {
        return `Link media pertanyaan ke-${i + 1} tidak valid (${mediaRes.error.message}).`;
      }
    }
  }
  const def = builderDraftToDefinition(draft);
  const res = validateInterview(def);
  if (!res.ok) {
    const first = res.error[0];
    return first
      ? `Alur pertanyaan perlu diperbaiki (${first.message}).`
      : 'Alur pertanyaan tidak valid.';
  }
  return null;
}
