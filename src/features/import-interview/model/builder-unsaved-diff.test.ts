import { describe, expect, it } from 'vitest';
import {
  builderDraftToDefinition,
  countInterviewBuilderUnsavedChanges,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
} from './builder';
import { buildBuilderUnsavedChangesReport } from './builder-unsaved-diff';

describe('buildBuilderUnsavedChangesReport & countInterviewBuilderUnsavedChanges', () => {
  it('returns zero changes for identical baseline and current drafts after JSON round-trip', () => {
    const draft = createEmptyBuilderDraft();
    const roundTripped = definitionToBuilderDraft(
      builderDraftToDefinition({ ...draft, title: 'Wawancara Uji', slug: 'wawancara-uji' }),
    );
    const report = buildBuilderUnsavedChangesReport({
      baselineDraft: roundTripped,
      currentDraft: structuredClone(roundTripped),
      baselineDestIds: ['d1'],
      currentDestIds: ['d1'],
    });

    expect(report.totalCount).toBe(0);
    expect(report.groups).toHaveLength(0);
    expect(
      countInterviewBuilderUnsavedChanges({
        baselineDraft: roundTripped,
        currentDraft: structuredClone(roundTripped),
        baselineDestIds: ['d1'],
        currentDestIds: ['d1'],
      }),
    ).toBe(0);
  });

  it('groups general, question, opening, destination, and flowchart diffs with human labels and exact count sync', () => {
    const baseline = {
      ...createEmptyBuilderDraft(),
      title: 'Survei Klinik',
      slug: 'survei-klinik',
    };
    const q1 = baseline.questions[0]!;
    const current = {
      ...baseline,
      collectRespondentAge: true,
      openingEnabled: true,
      openingMessage: 'Selamat datang di survei kami.',
      openingAudioUrl: 'https://cdn.example.com/audio/opening.mp3',
      openingAudioSrt: '1\n00:00:00,000 --> 00:00:01,500\nSelamat datang.',
      openingAudioCacheKey: '0123456789abcdef0123456789abcdef',
      questions: [
        {
          ...q1,
          prompt: 'Teks baru pertanyaan pertama',
          maxAnswerSeconds: 45,
          promptAudioUrl: 'https://cdn.example.com/audio/p1.mp3',
          promptAudioSrt: '1\n00:00:00,000 --> 00:00:01,500\nHalo.',
          promptAudioCacheKey: 'fedcba9876543210fedcba9876543210',
        },
        baseline.questions[1]!,
      ],
      flowchartPositions: { p1: { x: 120, y: 180 } },
    };

    const params = {
      baselineDraft: baseline,
      currentDraft: current,
      baselineDestIds: [],
      currentDestIds: ['dest-1'],
      availableDestinations: [
        {
          id: 'dest-1',
          name: 'Discord Ops',
          platform: 'discord_webhook' as const,
          isEnabled: true,
          maskedTarget: 'https://discord.com/...',
        },
      ],
    };

    const report = buildBuilderUnsavedChangesReport(params);
    const totalCount = countInterviewBuilderUnsavedChanges(params);

    expect(report.totalCount).toBe(totalCount);

    const groupTitles = report.groups.map((g) => g.title);
    expect(groupTitles).toEqual([
      'Informasi Umum',
      'Pertanyaan #1',
      'Pengaturan Lanjutan',
      'Backup Wawancara',
      'Tampilan Mode Flowchart',
    ]);

    const q1Group = report.groups.find((g) => g.id === `question:${q1.id}`)!;
    const q1Labels = q1Group.items.map((item) => item.fieldLabel);
    expect(q1Labels).toEqual([
      'Teks pertanyaan',
      'Audio suara pertanyaan',
      'Teks subtitle SRT',
      'Batas waktu rekam',
    ]);
    expect(q1Group.items[3]?.target).toEqual({
      kind: 'question_modal',
      questionId: q1.id,
      fieldKey: 'maxAnswerSeconds',
    });

    const advGroup = report.groups.find((g) => g.id === 'section:advanced')!;
    const advLabels = advGroup.items.map((item) => item.fieldLabel);
    expect(advLabels).toEqual([
      'Sambutan pembuka',
      'Naskah sambutan pembuka',
      'Suara sambutan pembuka',
      'Teks SRT suara pembuka',
    ]);

    // Must not expose raw property names or double-count cache keys in human copy.
    const serializedCopy = report.groups
      .flatMap((g) => g.items.flatMap((item) => [item.fieldLabel, item.changeSummary]))
      .join(' ');
    expect(serializedCopy).not.toMatch(/promptAudioCacheKey|maxAnswerSeconds|collectRespondentAge/);
  });

  it('tracks intentTransition toggle under Pengaturan Lanjutan unsaved diff', () => {
    const baseline = {
      ...createEmptyBuilderDraft(),
      title: 'Survei Intent',
      slug: 'survei-intent',
    };
    const current = {
      ...baseline,
      intentTransition: false,
    };

    const report = buildBuilderUnsavedChangesReport({
      baselineDraft: baseline,
      currentDraft: current,
      baselineDestIds: [],
      currentDestIds: [],
    });

    expect(report.totalCount).toBe(1);
    expect(report.groups[0]?.items[0]?.fieldLabel).toBe('Animasi transisi intent');
    expect(report.groups[0]?.items[0]?.target).toEqual({
      kind: 'anchor',
      tab: 'advanced',
      anchorId: 'builder-adv-intent-transition',
    });
  });
});
