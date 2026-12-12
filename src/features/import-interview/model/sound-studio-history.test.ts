import { beforeEach, describe, expect, it, vi } from 'vitest';

const { memoryStore } = vi.hoisted(() => ({
  memoryStore: new Map<string, unknown>(),
}));

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => memoryStore.get(key)),
  set: vi.fn(async (key: string, value: unknown) => {
    memoryStore.set(key, value);
  }),
  del: vi.fn(async (key: string) => {
    memoryStore.delete(key);
  }),
}));

import {
  deleteSoundStudioTake,
  listSoundStudioTakes,
  loadSoundStudioTakeBlob,
  renameSoundStudioTake,
  saveSoundStudioTake,
  togglePinSoundStudioTake,
} from './sound-studio-history';

describe('sound-studio-history IndexedDB store', () => {
  beforeEach(() => {
    memoryStore.clear();
  });

  it('saves, filters, pins, renames, loads blob, and deletes saved takes', async () => {
    const blobA = new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });
    const blobB = new Blob([new Uint8Array([4, 5, 6, 7])], { type: 'audio/webm' });

    const savedA = await saveSoundStudioTake({
      questionId: 'p1',
      title: 'Rekaman Pertama',
      sourceMode: 'tab',
      durationSec: 2.1,
      blob: blobA,
    });
    const savedB = await saveSoundStudioTake({
      questionId: 'p2',
      title: 'Rekaman Kedua',
      sourceMode: 'mic',
      durationSec: 3.4,
      blob: blobB,
    });

    expect(savedA).not.toBeNull();
    expect(savedB).not.toBeNull();

    const filtered = await listSoundStudioTakes('kedua');
    expect(filtered).toHaveLength(1);
    expect(filtered[0]!.id).toBe(savedB!.id);

    await togglePinSoundStudioTake(savedA!.id);
    const afterPin = await listSoundStudioTakes();
    expect(afterPin[0]!.id).toBe(savedA!.id);
    expect(afterPin[0]!.pinned).toBe(true);

    const renamed = await renameSoundStudioTake(savedA!.id, 'Intro Klinik');
    expect(renamed.find((x) => x.id === savedA!.id)?.title).toBe('Intro Klinik');

    const loaded = await loadSoundStudioTakeBlob(savedB!.id);
    expect(loaded?.size).toBe(4);

    const remaining = await deleteSoundStudioTake(savedB!.id);
    expect(remaining).toHaveLength(1);
    expect(await loadSoundStudioTakeBlob(savedB!.id)).toBeNull();
  });
});
