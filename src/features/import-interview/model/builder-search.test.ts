import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import { buildInterviewBuilderSearchIndex, filterBuilderSearchItems } from './builder-search';

describe('builder-search indexed engine', () => {
  it('indexes all builder tabs including SRT transcripts and webhook destinations and filters by multi-token queries', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Survei Kepuasan Pasien';
    draft.slug = 'survei-pasien';
    draft.endAudioUrl = 'https://cdn.example.com/end.mp3';
    draft.endAudioSrt = '1\n00:00:00,000 --> 00:00:02,000\nTerima kasih sudah mengisi survei.';
    draft.questions = [
      {
        id: 'q1',
        type: 'open',
        prompt: 'Bagaimana pengalaman Anda saat mendaftar?',
        helper: 'Panduan pendaftaran',
        promptAudioUrl: 'https://cdn.example.com/q1.mp3',
        promptAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nCeritakan kendala antrean loket.',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'q2',
      },
      {
        id: 'q2',
        type: 'binary',
        prompt: 'Apakah petugas klinik ramah?',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Sangat Ramah',
        positiveNext: END_NODE_ID,
        negativeLabel: 'Perlu Ditingkatkan',
        negativeNext: END_NODE_ID,
      },
    ];

    const items = buildInterviewBuilderSearchIndex({
      draft,
      availableDestinations: [
        {
          id: 'dest-1',
          name: 'Slack Klinik Utama',
          platform: 'discord_webhook',
          maskedTarget: 'https://discord.com/api/webhooks/***',
          isEnabled: true,
        },
      ],
      linkedDestIds: ['dest-1'],
      autoMinutes: 4,
    });

    expect(items.some((item) => item.tab === 'general' && item.anchorId === 'iv-title')).toBe(true);
    expect(items.some((item) => item.tab === 'questions' && item.questionId === 'q1')).toBe(true);
    expect(items.some((item) => item.tab === 'advanced' && item.anchorId === 'builder-adv-selfie')).toBe(true);
    expect(items.some((item) => item.tab === 'destinations' && item.anchorId === 'builder-dest-dest-1')).toBe(true);

    // Search by exact question order number
    const byOrder = filterBuilderSearchItems(items, '#2');
    expect(byOrder[0]?.questionId).toBe('q2');

    // Search inside AI SRT transcript content of question audio
    const bySrt = filterBuilderSearchItems(items, 'antrean loket');
    expect(bySrt.some((item) => item.questionId === 'q1')).toBe(true);

    // Search advanced settings and webhooks across tabs
    const bySelfie = filterBuilderSearchItems(items, 'rasio selfie');
    expect(bySelfie[0]?.anchorId).toBe('builder-adv-selfie');

    const byWebhook = filterBuilderSearchItems(items, 'Slack');
    expect(byWebhook[0]?.anchorId).toBe('builder-dest-dest-1');
  });
});
