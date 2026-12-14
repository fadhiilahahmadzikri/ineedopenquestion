import { formatQuestionTargetLabel, type BuilderBinaryQuestion, type BuilderOpenQuestion, type BuilderQuestion } from './builder';
import type { BuilderUnsavedChangeDetail, QuestionModalFieldKey } from './builder-unsaved-diff';

export function areDiffValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === undefined && b === '') return true;
  if (b === undefined && a === '') return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') {
    return false;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

export function truncateDiffText(raw: string, maxLen = 42): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (!clean) return '(kosong)';
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}...` : `"${clean}"`;
}

export function summarizeTextChange(prev: string | undefined, curr: string | undefined): string {
  const p = prev?.trim() ?? '';
  const c = curr?.trim() ?? '';
  if (!p && c) return `Ditambahkan: ${truncateDiffText(c)}`;
  if (p && !c) return `Dikosongkan dari ${truncateDiffText(p)}`;
  return `Diubah ke ${truncateDiffText(c)}`;
}

export function summarizeAudioUrlChange(prev: string | undefined, curr: string | undefined): string {
  const p = prev?.trim() ?? '';
  const c = curr?.trim() ?? '';
  if (!p && c) return 'Tautan audio suara ditambahkan';
  if (p && !c) return 'Tautan audio suara dihapus';
  return 'Tautan audio suara diperbarui';
}

export function summarizeSrtChange(prevSrt: string | undefined, currSrt: string | undefined): string {
  const p = prevSrt?.trim() ?? '';
  const c = currSrt?.trim() ?? '';
  if (!p && c) return 'Subtitle SRT dibuat atau ditambahkan';
  if (p && !c) return 'Subtitle SRT dihapus';
  return 'Subtitle SRT diperbarui';
}

/**
 * Extracts human-readable per-field changes for a single question record,
 * folding internal audio cache hashes into the SRT caption entry.
 */
export function collectQuestionFieldDetails(
  prev: BuilderQuestion,
  curr: BuilderQuestion,
  allCurrQuestions: readonly BuilderQuestion[],
): BuilderUnsavedChangeDetail[] {
  const out: BuilderUnsavedChangeDetail[] = [];
  const pushField = (
    suffix: string,
    fieldLabel: string,
    changeSummary: string,
    fieldKey: QuestionModalFieldKey,
  ) => {
    out.push({
      id: `q:${curr.id}:${suffix}`,
      fieldLabel,
      changeSummary,
      target: { kind: 'question_modal', questionId: curr.id, fieldKey },
    });
  };

  if (prev.type !== curr.type) {
    pushField(
      'type',
      'Jenis pertanyaan',
      curr.type === 'binary'
        ? 'Diubah ke pertanyaan pilihan (Ya/Tidak)'
        : 'Diubah ke pertanyaan jawaban suara',
      'prompt',
    );
    return out;
  }

  if (!areDiffValuesEqual(prev.prompt, curr.prompt)) {
    pushField('prompt', 'Teks pertanyaan', summarizeTextChange(prev.prompt, curr.prompt), 'prompt');
  }
  if (!areDiffValuesEqual(prev.helper, curr.helper)) {
    pushField('helper', 'Petunjuk singkat', summarizeTextChange(prev.helper, curr.helper), 'helper');
  }
  if (!areDiffValuesEqual(prev.promptAudioUrl, curr.promptAudioUrl)) {
    pushField(
      'promptAudioUrl',
      'Audio suara pertanyaan',
      summarizeAudioUrlChange(prev.promptAudioUrl, curr.promptAudioUrl),
      'promptAudioUrl',
    );
  }
  if (
    !areDiffValuesEqual(prev.promptAudioSrt, curr.promptAudioSrt) ||
    !areDiffValuesEqual(prev.promptAudioCacheKey, curr.promptAudioCacheKey)
  ) {
    pushField(
      'promptAudioSrt',
      'Teks subtitle SRT',
      summarizeSrtChange(prev.promptAudioSrt, curr.promptAudioSrt),
      'promptAudioUrl',
    );
  }
  if (!areDiffValuesEqual(prev.promptMedia, curr.promptMedia)) {
    const prevUrl = prev.promptMedia?.url.trim() ?? '';
    const currUrl = curr.promptMedia?.url.trim() ?? '';
    const prevPostAudio = prev.promptMedia?.postMediaAudioUrl?.trim() ?? '';
    const currPostAudio = curr.promptMedia?.postMediaAudioUrl?.trim() ?? '';
    const prevPostSrt = prev.promptMedia?.postMediaAudioSrt?.trim() ?? '';
    const currPostSrt = curr.promptMedia?.postMediaAudioSrt?.trim() ?? '';

    if (prevUrl === currUrl && prevPostAudio !== currPostAudio) {
      pushField(
        'promptMediaPostAudio',
        'Audio penutup media',
        summarizeAudioUrlChange(prevPostAudio, currPostAudio),
        'promptMediaUrl',
      );
    } else if (prevUrl === currUrl && prevPostSrt !== currPostSrt) {
      pushField(
        'promptMediaPostSrt',
        'Subtitle SRT penutup media',
        summarizeSrtChange(prevPostSrt, currPostSrt),
        'promptMediaUrl',
      );
    } else {
      const summary = !prevUrl && currUrl
        ? 'Media pendamping ditambahkan'
        : prevUrl && !currUrl
          ? 'Media pendamping dihapus'
          : 'Media pendamping diperbarui';
      pushField('promptMedia', 'Media pendamping', summary, 'promptMediaUrl');
    }
  }
  if (Boolean(prev.disabled) !== Boolean(curr.disabled)) {
    pushField(
      'disabled',
      'Status aktif pertanyaan',
      curr.disabled ? 'Dinonaktifkan sementara dari alur' : 'Diaktifkan kembali dalam alur',
      'disabled',
    );
  }
  if (prev.nodeColor !== curr.nodeColor || prev.nodeShape !== curr.nodeShape) {
    out.push({
      id: `q:${curr.id}:nodeStyle`,
      fieldLabel: 'Tampilan node diagram',
      changeSummary: 'Warna atau bentuk kartu di flowchart diperbarui',
      target: { kind: 'flowchart_studio' },
    });
  }

  if (curr.type === 'open') {
    const prevOpen = prev as BuilderOpenQuestion;
    if (prevOpen.optional !== curr.optional) {
      pushField(
        'optional',
        'Kewajiban menjawab',
        curr.optional ? 'Boleh dilewati narasumber' : 'Wajib dijawab narasumber',
        'optional',
      );
    }
    if (Boolean(prevOpen.skepticismEnabled) !== Boolean(curr.skepticismEnabled)) {
      pushField(
        'skepticismEnabled',
        'Cek jawaban sebelumnya',
        curr.skepticismEnabled ? 'Diaktifkan pada pertanyaan ini' : 'Dimatikan pada pertanyaan ini',
        'skepticismEnabled',
      );
    }
    if (prevOpen.maxAnswerSeconds !== curr.maxAnswerSeconds) {
      pushField(
        'maxAnswerSeconds',
        'Batas waktu rekam',
        `Diubah dari ${prevOpen.maxAnswerSeconds} dtk menjadi ${curr.maxAnswerSeconds} dtk`,
        'maxAnswerSeconds',
      );
    }
    if (prevOpen.next !== curr.next) {
      pushField(
        'next',
        'Tujuan langkah berikutnya',
        `Diarahkan ke "${formatQuestionTargetLabel(allCurrQuestions, curr.next)}"`,
        'next',
      );
    }
  } else {
    const prevBin = prev as BuilderBinaryQuestion;
    if (!areDiffValuesEqual(prevBin.positiveLabel, curr.positiveLabel)) {
      pushField('positiveLabel', 'Label tombol pilihan 1', `Diubah ke "${curr.positiveLabel}"`, 'positiveLabel');
    }
    if (prevBin.positiveNext !== curr.positiveNext) {
      pushField(
        'positiveNext',
        'Tujuan tombol pilihan 1',
        `Diarahkan ke "${formatQuestionTargetLabel(allCurrQuestions, curr.positiveNext)}"`,
        'positiveNext',
      );
    }
    if (!areDiffValuesEqual(prevBin.negativeLabel, curr.negativeLabel)) {
      pushField('negativeLabel', 'Label tombol pilihan 2', `Diubah ke "${curr.negativeLabel}"`, 'negativeLabel');
    }
    if (prevBin.negativeNext !== curr.negativeNext) {
      pushField(
        'negativeNext',
        'Tujuan tombol pilihan 2',
        `Diarahkan ke "${formatQuestionTargetLabel(allCurrQuestions, curr.negativeNext)}"`,
        'negativeNext',
      );
    }
  }

  return out;
}
