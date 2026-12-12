import { del, get, set } from 'idb-keyval';
import { SOUND_STUDIO_LIMITS, type QuestionAudioCaptureSourceMode } from '@/shared/config';

export interface SoundStudioHistoryItem {
  readonly id: string;
  readonly questionId: string;
  readonly title: string;
  readonly sourceMode: QuestionAudioCaptureSourceMode | 'file';
  readonly durationSec: number;
  readonly sizeBytes: number;
  readonly mimeType: string;
  readonly pinned: boolean;
  readonly createdAt: number;
}

const META_KEY = SOUND_STUDIO_LIMITS.HISTORY_DB_KEY;
const BLOB_PREFIX = `${META_KEY}:blob:`;

async function readMetaList(): Promise<SoundStudioHistoryItem[]> {
  try {
    const raw = await get<SoundStudioHistoryItem[]>(META_KEY);
    if (!Array.isArray(raw)) return [];
    return raw.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
  } catch {
    return [];
  }
}

async function writeMetaList(items: SoundStudioHistoryItem[]): Promise<void> {
  await set(META_KEY, items);
}

export async function listSoundStudioTakes(filterQuery?: string): Promise<SoundStudioHistoryItem[]> {
  const items = await readMetaList();
  const q = filterQuery?.trim().toLowerCase() ?? '';
  if (!q) return items;
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || item.questionId.toLowerCase().includes(q),
  );
}

export async function saveSoundStudioTake(input: {
  questionId: string;
  title: string;
  sourceMode: QuestionAudioCaptureSourceMode | 'file';
  durationSec: number;
  blob: Blob;
}): Promise<SoundStudioHistoryItem | null> {
  if (!input.blob || input.blob.size === 0) return null;
  const id = `take-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: SoundStudioHistoryItem = {
    id,
    questionId: input.questionId,
    title: input.title.trim() || `Rekaman ${input.questionId}`,
    sourceMode: input.sourceMode,
    durationSec: Number(Math.max(0, input.durationSec).toFixed(2)),
    sizeBytes: input.blob.size,
    mimeType: input.blob.type || 'audio/webm',
    pinned: false,
    createdAt: Date.now(),
  };

  try {
    await set(`${BLOB_PREFIX}${id}`, input.blob);
    const current = await readMetaList();
    const next = [entry, ...current];

    // Prune oldest unpinned entries beyond configured retention ceiling.
    const pinned = next.filter((item) => item.pinned);
    const unpinned = next.filter((item) => !item.pinned);
    const maxUnpinned = Math.max(1, SOUND_STUDIO_LIMITS.MAX_HISTORY_ITEMS - pinned.length);
    const keptUnpinned = unpinned.slice(0, maxUnpinned);
    const pruned = unpinned.slice(maxUnpinned);

    for (const stale of pruned) {
      await del(`${BLOB_PREFIX}${stale.id}`).catch(() => {});
    }

    await writeMetaList([...pinned, ...keptUnpinned]);
    return entry;
  } catch {
    return null;
  }
}

export async function loadSoundStudioTakeBlob(id: string): Promise<Blob | null> {
  try {
    const blob = await get<Blob>(`${BLOB_PREFIX}${id}`);
    return blob instanceof Blob ? blob : null;
  } catch {
    return null;
  }
}

export async function renameSoundStudioTake(
  id: string,
  title: string,
): Promise<SoundStudioHistoryItem[]> {
  const cleaned = title.trim();
  if (!cleaned) return readMetaList();
  const list = await readMetaList();
  const updated = list.map((item) => (item.id === id ? { ...item, title: cleaned } : item));
  await writeMetaList(updated);
  return readMetaList();
}

export async function togglePinSoundStudioTake(id: string): Promise<SoundStudioHistoryItem[]> {
  const list = await readMetaList();
  const updated = list.map((item) =>
    item.id === id ? { ...item, pinned: !item.pinned } : item,
  );
  await writeMetaList(updated);
  return readMetaList();
}

export async function deleteSoundStudioTake(id: string): Promise<SoundStudioHistoryItem[]> {
  const list = await readMetaList();
  const updated = list.filter((item) => item.id !== id);
  await writeMetaList(updated);
  await del(`${BLOB_PREFIX}${id}`).catch(() => {});
  return readMetaList();
}
