/**
 * Formats user-facing SRT generation status text for QuestionAudioField.
 */
export function formatSrtReadyStatusMessage(res: {
  cacheHit?: boolean;
  model?: string | null;
  savedToDb: boolean;
  seamWarnings?: string[];
}): string {
  const sourceNote = res.cacheHit
    ? ' dari cache IR (0 kuota)'
    : res.model
      ? ` via ${res.model}`
      : '';
  const seamNote =
    res.seamWarnings && res.seamWarnings.length > 0
      ? ` Peringatan sambungan: ${res.seamWarnings.join(', ')}.`
      : '';
  return res.savedToDb
    ? `SRT AI siap${sourceNote} dan tersimpan.${seamNote}`
    : `SRT AI siap${sourceNote}. Simpan perubahan wawancara untuk menetapkannya.${seamNote}`;
}
