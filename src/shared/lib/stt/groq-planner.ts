import { createHash } from 'node:crypto';
import { GROQ_PIPELINE_CONFIG } from '@/shared/config';
import type { ChunkPlan, Manifest, Ms, SilenceInterval } from './groq-types';

export interface PlanChunksInput {
  sourceSha256: string;
  durationMs: Ms;
  silences: readonly SilenceInterval[];
  model: string;
  language: string;
  paramsHash: string;
  coreMs?: Ms;
  padMs?: Ms;
  minChunkMs?: Ms;
  snapWindowMs?: Ms;
  snapMinSilenceMs?: Ms;
}

export interface FeasibilityEstimate {
  chunkCount: number;
  estimatedBilledSec: number;
  fitsHourlyWindow: boolean;
  fitsDailyWindow: boolean;
  estimatedHourlyWindows: number;
}

function chooseSilenceSnappedCut(
  nominalMs: Ms,
  minCutMs: Ms,
  maxCutMs: Ms,
  silences: readonly SilenceInterval[],
  snapWindowMs: Ms,
  snapMinSilenceMs: Ms,
): Ms {
  if (maxCutMs <= minCutMs) return nominalMs;

  const winStart = Math.max(minCutMs, nominalMs - snapWindowMs);
  const winEnd = Math.min(maxCutMs, nominalMs + snapWindowMs);

  let bestCut: Ms | null = null;
  let bestDuration = -1;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const s of silences) {
    if (s.durationMs < snapMinSilenceMs) continue;
    const mid = Math.round((s.startMs + s.endMs) / 2);
    if (mid < winStart || mid > winEnd) continue;

    const dist = Math.abs(mid - nominalMs);
    if (s.durationMs > bestDuration || (s.durationMs === bestDuration && dist < bestDist)) {
      bestDuration = s.durationMs;
      bestDist = dist;
      bestCut = mid;
    }
  }

  return bestCut ?? nominalMs;
}

export function computePlanHash(manifestWithoutPlanHash: Omit<Manifest, 'planHash'>): string {
  return createHash('sha256').update(JSON.stringify(manifestWithoutPlanHash)).digest('hex');
}

/**
 * Deterministically plans integer-ms chunk windows that tile [0, D) exactly,
 * snapped to long silences and merged when the tail is below chunk.minSeconds.
 */
export function planAudioChunks(input: PlanChunksInput): Manifest {
  const durationMs = Math.max(0, Math.round(input.durationMs));
  const coreMs = Math.max(1_000, Math.round(input.coreMs ?? GROQ_PIPELINE_CONFIG.CHUNK_CORE_MS));
  const padMs = Math.max(0, Math.round(input.padMs ?? GROQ_PIPELINE_CONFIG.CHUNK_PAD_MS));
  const minChunkMs = Math.max(
    1_000,
    Math.min(coreMs, Math.round(input.minChunkMs ?? GROQ_PIPELINE_CONFIG.CHUNK_MIN_MS)),
  );
  const snapWindowMs = Math.max(0, Math.round(input.snapWindowMs ?? GROQ_PIPELINE_CONFIG.SNAP_WINDOW_MS));
  const snapMinSilenceMs = Math.max(
    0,
    Math.round(input.snapMinSilenceMs ?? GROQ_PIPELINE_CONFIG.SNAP_MIN_SILENCE_MS),
  );

  const cores: Array<{ coreStartMs: Ms; coreEndMs: Ms }> = [];

  if (durationMs === 0) {
    cores.push({ coreStartMs: 0, coreEndMs: 0 });
  } else {
    let cursor = 0;
    while (cursor < durationMs) {
      const remaining = durationMs - cursor;
      if (remaining <= coreMs || remaining - coreMs < minChunkMs) {
        cores.push({ coreStartMs: cursor, coreEndMs: durationMs });
        break;
      }

      const nominal = cursor + coreMs;
      const minCut = cursor + minChunkMs;
      const maxCut = durationMs - minChunkMs;
      const cut = chooseSilenceSnappedCut(
        nominal,
        minCut,
        maxCut,
        input.silences,
        snapWindowMs,
        snapMinSilenceMs,
      );
      cores.push({ coreStartMs: cursor, coreEndMs: cut });
      cursor = cut;
    }
  }

  const chunks: ChunkPlan[] = cores.map((c, index) => ({
    index,
    coreStartMs: c.coreStartMs,
    coreEndMs: c.coreEndMs,
    extStartMs: index === 0 ? 0 : Math.max(0, c.coreStartMs - padMs),
    extEndMs: index === cores.length - 1 ? durationMs : Math.min(durationMs, c.coreEndMs + padMs),
  }));

  const baseManifest: Omit<Manifest, 'planHash'> = {
    sourceSha256: input.sourceSha256,
    durationMs,
    model: input.model,
    language: input.language,
    paramsHash: input.paramsHash,
    chunks,
  };

  return {
    ...baseManifest,
    planHash: computePlanHash(baseManifest),
  };
}

export function estimateChunkBilledSeconds(
  extStartMs: Ms,
  extEndMs: Ms,
  minBilledSeconds: number = GROQ_PIPELINE_CONFIG.MIN_BILLED_SECONDS,
): number {
  const sec = Math.ceil(Math.max(0, extEndMs - extStartMs) / 1000);
  return Math.max(minBilledSeconds, sec);
}

export function computeFeasibilityEstimate(params: {
  manifest: Manifest;
  ashEffective: number;
  asdEffective: number;
}): FeasibilityEstimate {
  const estimatedBilledSec = params.manifest.chunks.reduce(
    (sum, ch) => sum + estimateChunkBilledSeconds(ch.extStartMs, ch.extEndMs),
    0,
  );
  const ash = Math.max(1, params.ashEffective);
  const asd = Math.max(1, params.asdEffective);
  return {
    chunkCount: params.manifest.chunks.length,
    estimatedBilledSec,
    fitsHourlyWindow: estimatedBilledSec <= ash,
    fitsDailyWindow: estimatedBilledSec <= asd,
    estimatedHourlyWindows: Math.max(1, Math.ceil(estimatedBilledSec / ash)),
  };
}
