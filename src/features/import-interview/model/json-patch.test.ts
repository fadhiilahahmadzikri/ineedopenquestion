import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft } from './builder';
import {
  applyPartialJsonPatchToDraft,
  buildSelectiveInterviewJsonExport,
} from './json-patch';

describe('selective JSON export and partial patch engine', () => {
  it('exports strictly the selected fields without bloating untouched properties', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Survei Pelanggan';
    draft.slug = 'survei-pelanggan';
    draft.questions[0]!.promptAudioUrl = 'https://drive.google.com/file/d/abc/view';

    const payload = buildSelectiveInterviewJsonExport(draft, ['promptAudioUrl']);
    expect(payload).toEqual({
      patchVersion: 1,
      questions: [
        { id: 'p1', promptAudioUrl: 'https://drive.google.com/file/d/abc/view' },
        { id: 'p2', promptAudioUrl: '' },
      ],
    });
    expect(payload.interview).toBeUndefined();
  });

  it('merges partial array patches cleanly, resets stale SRT on URL change, and tracks unmatched IDs', () => {
    const draft = createEmptyBuilderDraft();
    draft.questions[0]!.promptAudioUrl = 'https://drive.google.com/file/d/old/view';
    draft.questions[0]!.promptAudioSrt = '1\n00:00:00,000 --> 00:00:01,000\nLama';
    draft.questions[0]!.promptAudioCacheKey = 'deadbeef'.repeat(4);

    const res = applyPartialJsonPatchToDraft(
      draft,
      JSON.stringify([
        {
          id: 'p1',
          promptAudioUrl: 'https://drive.google.com/file/d/newid123456789012345/view',
        },
        {
          id: 'tidak_ada',
          prompt: 'Diabaikan',
        },
      ]),
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.updatedQuestionIds).toEqual(['p1']);
    expect(res.value.unmatchedIds).toEqual(['tidak_ada']);
    expect(res.value.nextDraft.questions[0]).toMatchObject({
      id: 'p1',
      promptAudioUrl: 'https://drive.google.com/file/d/newid123456789012345/view',
      promptAudioSrt: '',
      promptAudioCacheKey: '',
    });
  });

  it('rejects malformed URLs or invalid schema keys cleanly', () => {
    const draft = createEmptyBuilderDraft();
    const badUrl = applyPartialJsonPatchToDraft(
      draft,
      JSON.stringify([{ id: 'p1', promptAudioUrl: 'https://drive.google.com/drive/folders/bad' }]),
    );
    expect(badUrl.ok).toBe(false);

    const emptyPatch = applyPartialJsonPatchToDraft(draft, '[{"id": "unknown"}]');
    expect(emptyPatch.ok).toBe(false);
  });

  it('exports and applies promptMedia patches selectively including clearing with null', () => {
    const draft = createEmptyBuilderDraft();
    draft.questions[0]!.promptMedia = {
      url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
      kind: 'auto',
      orientation: 'landscape',
      autoRotate: true,
      autoPlayAfterAudio: true,
    };

    const exported = buildSelectiveInterviewJsonExport(draft, ['promptMedia']);
    expect(exported).toEqual({
      patchVersion: 1,
      questions: [
        {
          id: 'p1',
          promptMedia: {
            url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
            kind: 'auto',
            orientation: 'landscape',
            autoRotate: true,
            autoPlayAfterAudio: true,
          },
        },
        {
          id: 'p2',
          promptMedia: null,
        },
      ],
    });

    const cleared = applyPartialJsonPatchToDraft(
      draft,
      JSON.stringify([
        { id: 'p1', promptMedia: null },
        {
          id: 'p2',
          promptMedia: {
            url: 'https://cdn.example.com/clip.mp4',
            orientation: 'landscape',
            autoRotate: true,
          },
        },
      ]),
    );
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.value.nextDraft.questions[0]?.promptMedia).toBeUndefined();
    expect(cleared.value.nextDraft.questions[1]?.promptMedia?.url).toBe(
      'https://cdn.example.com/clip.mp4',
    );
  });
});
