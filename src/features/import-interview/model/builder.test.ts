import { describe, expect, it } from 'vitest';
import { validateInterview } from '@/entities/interview';
import {
  builderDraftToDefinition,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  END_NODE_ID,
  nextAvailableQuestionId,
  previewEstimatedMinutes,
  sanitizeSlugTyping,
  slugifyTitle,
  validateBuilderDraftHuman,
} from './builder';

describe('interview visual builder model', () => {
  it('slugifies titles cleanly, preserves hyphens while typing, and avoids empty traps', () => {
    expect(slugifyTitle('Survei Kepuasan Pengguna 2026!')).toBe('survei-kepuasan-pengguna-2026');
    expect(slugifyTitle('Café & Riset — Produk Baru')).toBe('cafe-riset-produk-baru');
    expect(slugifyTitle('???')).toBe('wawancara-baru');
    expect(sanitizeSlugTyping('riset-')).toBe('riset-');
    expect(sanitizeSlugTyping('Riset Klinik 2026')).toBe('riset-klinik-2026');
    expect(sanitizeSlugTyping('')).toBe('');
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

  it('supports binary decision questions with custom labels and external promptAudioUrl', () => {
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
        promptAudioUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
        positiveLabel: 'Sudah pernah',
        positiveNext: 'p2',
        negativeLabel: 'Belum pernah',
        negativeNext: END_NODE_ID,
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Apa hal terbaik dari layanan kami?',
        helper: 'Sebutkan contoh singkat.',
        promptAudioUrl: '',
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
      promptAudioUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
      positive: { label: 'Sudah pernah', next: 'p2' },
      negative: { label: 'Belum pernah', next: END_NODE_ID },
    });
  });

  it('returns Indonesian validation messages for missing fields, invalid audio URLs, and cycles', () => {
    const draft = createEmptyBuilderDraft();
    expect(validateBuilderDraftHuman(draft)).toBe('Judul wawancara wajib diisi.');

    draft.title = 'Tes';
    draft.questions[0]!.prompt = '   ';
    expect(validateBuilderDraftHuman(draft)).toBe('Teks pertanyaan ke-1 belum diisi.');

    draft.questions[0]!.prompt = 'Valid';
    draft.questions[0]!.promptAudioUrl = 'https://drive.google.com/drive/folders/invalid';
    expect(validateBuilderDraftHuman(draft)).toContain('Link audio pertanyaan ke-1 tidak valid');

    draft.questions[0]!.promptAudioUrl = '';
    if (draft.questions[0]!.type === 'open') {
      draft.questions[0]!.next = 'p1';
    }
    expect(validateBuilderDraftHuman(draft)).toContain('Alur pertanyaan');

    if (draft.questions[0]!.type === 'open') {
      draft.questions[0]!.next = '';
    }
    expect(validateBuilderDraftHuman(draft)).toBe('Jalur keluar pertanyaan ke-1 belum terhubung.');

    draft.startId = '';
    expect(validateBuilderDraftHuman(draft)).toBe(
      'Titik Mulai belum dihubungkan ke pertanyaan mana pun.',
    );

    const edgeStyleDraft = createEmptyBuilderDraft();
    edgeStyleDraft.title = 'Edge Style Test';
    edgeStyleDraft.flowchartEdgePattern = 'solid';
    edgeStyleDraft.flowchartAnimateEdges = false;
    edgeStyleDraft.flowchartHighlightWidth = 4.5;
    const roundTripped = definitionToBuilderDraft(builderDraftToDefinition(edgeStyleDraft));
    expect(roundTripped.flowchartEdgePattern).toBe('solid');
    expect(roundTripped.flowchartAnimateEdges).toBe(false);
    expect(roundTripped.flowchartHighlightWidth).toBe(4.5);
  });

  it('picks non-colliding question IDs', () => {
    const draft = createEmptyBuilderDraft();
    expect(nextAvailableQuestionId(draft.questions)).toBe('p3');
  });

  it('preserves advanced settings and promptAudioUrl losslessly on JSON round-trip', () => {
    const importedDef = builderDraftToDefinition({
      slug: 'studi-khusus',
      title: 'Studi Khusus',
      description: 'Deskripsi lengkap',
      locale: 'en-US',
      durationMode: 'manual',
      manualMinutes: 8,
      collectRespondentName: true,
      collectRespondentAge: true,
      openingEnabled: true,
      openingTitle: 'Welcome',
      openingMessage: 'Thanks for joining this study.',
      openingAudioUrl: 'https://cdn.example.com/audio/opening.mp3',
      openingAudioSrt: '1\n00:00:00,000 --> 00:00:01,500\nWelcome.',
      openingAudioCacheKey: 'abcdef0123456789abcdef0123456789',
      consentVersion: 'v2-2026',
      consentTitle: 'Before starting',
      consentBody: 'We record your voice.',
      defaultMaxAnswerSeconds: 120,
      retentionDays: 180,
      perAnswerConfirm: false,
      finalReview: false,
      intentTransition: true,
      skepticismMode: 'per_question',
      openInputMode: 'per_question',
      selfieMode: 'disabled',
      selfieAspectRatio: '1:1',
      selfieCustomWidth: 3,
      selfieCustomHeight: 4,
      startId: 'intro',
      endId: 'thanks',
      endTitle: 'Done',
      endMessage: 'Thank you',
      endAudioUrl: '',
      endActionLabel: '',
      endActionUrl: '',
      questions: [
        {
          id: 'intro',
          type: 'open',
          prompt: 'Tell us about your work.',
          helper: 'Keep it brief',
          promptAudioUrl: 'https://cdn.example.com/audio/intro.mp3',
          promptAudioSrt: '1\n00:00:00,000 --> 00:00:01,500\nTell us about your work.',
          promptAudioCacheKey: '0123456789abcdef0123456789abcdef',
          optional: true,
          skepticismEnabled: true,
          maxAnswerSeconds: 120,
          next: END_NODE_ID,
        },
      ],
    });

    const roundTrippedDraft = definitionToBuilderDraft(importedDef);
    expect(roundTrippedDraft.skepticismMode).toBe('per_question');
    expect(roundTrippedDraft.intentTransition).toBe(true);
    const reExportedDef = builderDraftToDefinition(roundTrippedDraft);
    expect(reExportedDef).toEqual(importedDef);
  });
});
