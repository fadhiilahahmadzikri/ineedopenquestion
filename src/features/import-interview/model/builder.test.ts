import { describe, expect, it } from 'vitest';
import { validateInterview } from '@/entities/interview';
import {
  builderDraftToDefinition,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  END_NODE_ID,
  nextAvailableQuestionId,
  previewEstimatedMinutes,
  slugifyTitle,
  validateBuilderDraftHuman,
} from './builder';

describe('interview visual builder model', () => {
  it('slugifies titles cleanly and uses a safe default when input has no alphanumerics', () => {
    expect(slugifyTitle('Survei Kepuasan Pengguna 2026!')).toBe('survei-kepuasan-pengguna-2026');
    expect(slugifyTitle('Café & Riset — Produk Baru')).toBe('cafe-riset-produk-baru');
    expect(slugifyTitle('???')).toBe('wawancara-baru');
  });

  it('creates a valid interview definition from the default visual draft and round-trips cleanly', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Riset Kebutuhan Pelanggan';
    draft.description = 'Wawancara singkat 2 menit.';

    expect(validateBuilderDraftHuman(draft)).toBeNull();
    expect(previewEstimatedMinutes(draft)).toBe(2);

    const def = builderDraftToDefinition(draft);
    const validated = validateInterview(def);
    expect(validated.ok).toBe(true);
    expect(def.estimatedMinutes).toBeUndefined();
    expect(def.slug).toBe('riset-kebutuhan-pelanggan');

    const roundTripped = definitionToBuilderDraft(def);
    expect(roundTripped.title).toBe('Riset Kebutuhan Pelanggan');
    expect(roundTripped.durationMode).toBe('auto');
    expect(roundTripped.questions).toHaveLength(2);
    expect(roundTripped.questions[1]).toMatchObject({ next: END_NODE_ID });
  });

  it('supports binary branching questions with comma-separated keywords and manual duration', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Evaluasi Layanan';
    draft.durationMode = 'manual';
    draft.manualMinutes = 7;
    draft.questions = [
      {
        id: 'p1',
        type: 'binary',
        prompt: 'Apakah Anda pernah menggunakan layanan ini?',
        helper: '',
        positiveLabel: 'Sudah',
        positiveKeywords: 'sudah, pernah, ya',
        positiveNext: 'p2',
        negativeLabel: 'Belum',
        negativeKeywords: 'belum, tidak',
        negativeNext: END_NODE_ID,
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Apa hal terbaik dari layanan kami?',
        helper: 'Sebutkan contoh singkat.',
        optional: false,
        maxAnswerSeconds: 90,
        next: END_NODE_ID,
      },
    ];

    expect(validateBuilderDraftHuman(draft)).toBeNull();
    const def = builderDraftToDefinition(draft);
    expect(def.estimatedMinutes).toBe(7);
    expect(def.questions[0]).toMatchObject({
      type: 'binary',
      positive: { label: 'Sudah', keywords: ['sudah', 'pernah', 'ya'], next: 'p2' },
      negative: { label: 'Belum', keywords: ['belum', 'tidak'], next: END_NODE_ID },
    });
  });

  it('returns Indonesian human-readable validation messages for missing fields and cycles', () => {
    const draft = createEmptyBuilderDraft();
    expect(validateBuilderDraftHuman(draft)).toBe('Judul wawancara wajib diisi.');

    draft.title = 'Tes';
    draft.questions[0]!.prompt = '   ';
    expect(validateBuilderDraftHuman(draft)).toBe('Teks pertanyaan ke-1 belum diisi.');

    draft.questions[0]!.prompt = 'Valid';
    if (draft.questions[0]!.type === 'open') {
      draft.questions[0]!.next = 'p1';
    }
    expect(validateBuilderDraftHuman(draft)).toContain('Alur pertanyaan');
  });

  it('picks non-colliding question IDs', () => {
    const draft = createEmptyBuilderDraft();
    expect(nextAvailableQuestionId(draft.questions)).toBe('p3');
  });
});
