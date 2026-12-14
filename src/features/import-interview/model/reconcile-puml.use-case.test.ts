import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import { reconcilePumlToDraft } from './reconcile-puml.use-case';

describe('reconcile-puml use case', () => {
  it('passes all 4 verification milestones, merges granular diffs, and preserves retained audio/SRT assets', () => {
    const currentDraft = createEmptyBuilderDraft();
    currentDraft.title = 'Survei Pasien';
    currentDraft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Nama panggilan Anda?',
        helper: '',
        promptAudioUrl: 'https://drive.google.com/file/d/1Ji9o1RG_AHPX_P1/view',
        promptAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nNama panggilan',
        promptAudioCacheKey: 'cache-p1',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Keluhan utama Anda?',
        helper: '',
        promptAudioUrl: 'https://drive.google.com/file/d/1_Atl5KlAXUw6_P2/view',
        optional: false,
        maxAnswerSeconds: 90,
        next: END_NODE_ID,
      },
    ];

    const aiEditedPuml = `@startuml
title Survei Pasien Revisi

[*] --> p1

state "Boleh sebutkan nama atau inisial?" as p1 <<open>>
p1 : max=45s

state "Sudah pernah daftar online sebelumnya?" as p_online <<binary>>

p1 --> p_online
p_online --> [*] : Pernah
p_online --> [*] : Belum pernah
@enduml`;

    const plan = reconcilePumlToDraft({
      rawText: aiEditedPuml,
      currentDraft,
    });

    expect(plan.isReady).toBe(true);
    expect(plan.milestones.every((m) => m.status === 'passed')).toBe(true);
    expect(plan.diff?.titleChanged).toBe(true);
    expect(plan.diff?.addedCount).toBe(1);
    expect(plan.diff?.modifiedCount).toBe(1);
    expect(plan.diff?.removedCount).toBe(1);
    expect(plan.diff?.preservedAudioCount).toBe(1);
    expect(plan.diff?.removedAudioIds).toEqual(['p2']);

    const reconciledP1 = plan.nextDraft?.questions.find((q) => q.id === 'p1');
    expect(reconciledP1?.prompt).toBe('Boleh sebutkan nama atau inisial?');
    expect(reconciledP1?.promptAudioUrl).toBe(
      'https://drive.google.com/file/d/1Ji9o1RG_AHPX_P1/view',
    );
    expect(reconciledP1?.promptAudioSrt).toContain('Nama panggilan');
    expect(reconciledP1?.promptAudioCacheKey).toBe('cache-p1');
    expect(reconciledP1?.type === 'open' && reconciledP1.maxAnswerSeconds).toBe(45);
  });

  it('blocks cycles at milestone 3 (edges_and_dag) and leaves reconciliation not ready', () => {
    const cyclePuml = `@startuml
[*] --> p1
state "Pertanyaan satu" as p1 <<open>>
state "Pertanyaan dua" as p2 <<open>>
p1 --> p2
p2 --> p1
@enduml`;

    const plan = reconcilePumlToDraft({ rawText: cyclePuml });

    expect(plan.isReady).toBe(false);
    expect(plan.milestones[0]?.status).toBe('passed');
    expect(plan.milestones[1]?.status).toBe('passed');
    expect(plan.milestones[2]?.status).toBe('failed');
    expect(plan.milestones[3]?.status).toBe('pending');
    expect(plan.errors.join(' ')).toContain('Cycle');
  });

  it('preserves postMediaAudio assets and revealQuestionAfterMedia across PUML edits while promptMedia remains', () => {
    const currentDraft = createEmptyBuilderDraft();
    currentDraft.startId = 'p1';
    currentDraft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Bagaimana pendapat Anda?',
        helper: '',
        promptAudioUrl: 'https://cdn.example.com/bridging.mp3',
        promptMedia: {
          url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
          kind: 'auto',
          orientation: 'landscape',
          autoRotate: true,
          autoPlayAfterAudio: true,
          postMediaAudioUrl: 'https://cdn.example.com/closing.mp3',
          postMediaAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nNah setelah lihat video',
          postMediaAudioCacheKey: 'cache-post-1',
          revealQuestionAfterMedia: true,
        },
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const updatedPuml = `@startuml
[*] --> p1
state "Bagaimana pendapat Kakak sekarang?" as p1 <<open>>
p1 : media=https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view
p1 --> [*]
@enduml`;

    const plan = reconcilePumlToDraft({ rawText: updatedPuml, currentDraft });
    expect(plan.isReady).toBe(true);
    const reconciledP1 = plan.nextDraft?.questions.find((q) => q.id === 'p1');
    expect(reconciledP1?.promptMedia?.postMediaAudioUrl).toBe('https://cdn.example.com/closing.mp3');
    expect(reconciledP1?.promptMedia?.postMediaAudioSrt).toContain('Nah setelah lihat video');
    expect(reconciledP1?.promptMedia?.postMediaAudioCacheKey).toBe('cache-post-1');
    expect(reconciledP1?.promptMedia?.revealQuestionAfterMedia).toBe(true);
  });
});
