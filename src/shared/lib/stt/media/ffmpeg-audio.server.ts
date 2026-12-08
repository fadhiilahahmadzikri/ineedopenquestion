import 'server-only';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { GROQ_PIPELINE_CONFIG } from '@/shared/config';
import type { ChunkPlan, Ms, SilenceInterval } from '../groq-types';

export interface MasterFlacResult {
  masterPath: string;
  masterSha256: string;
  durationMs: Ms;
  silences: SilenceInterval[];
  bytes: number;
}

function parseHhMmSsToMs(raw: string): Ms | null {
  const match = raw.trim().match(/^(\d{2,}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  const s = Number(match[3]);
  const frac = (match[4] ?? '0').slice(0, 3).padEnd(3, '0');
  return h * 3_600_000 + m * 60_000 + s * 1_000 + Number(frac);
}

export function parseFfmpegAudioDiagnostics(stderr: string): {
  sourceDurationMs: Ms | null;
  encodedDurationMs: Ms | null;
  silences: SilenceInterval[];
} {
  let sourceDurationMs: Ms | null = null;
  const durMatch = stderr.match(/Duration:\s*(\d{2,}:\d{2}:\d{2}\.\d+)/);
  if (durMatch?.[1]) {
    sourceDurationMs = parseHhMmSsToMs(durMatch[1]);
  }

  let encodedDurationMs: Ms | null = null;
  const timeMatches = Array.from(stderr.matchAll(/time=(\d{2,}:\d{2}:\d{2}\.\d+)/g));
  const lastTime = timeMatches[timeMatches.length - 1]?.[1];
  if (lastTime) {
    encodedDurationMs = parseHhMmSsToMs(lastTime);
  }

  const silences: SilenceInterval[] = [];
  let pendingStartMs: Ms | null = null;
  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch?.[1]) {
      pendingStartMs = Math.max(0, Math.round(Number(startMatch[1]) * 1000));
      continue;
    }
    const endMatch = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (endMatch?.[1] && endMatch?.[2]) {
      const endMs = Math.max(0, Math.round(Number(endMatch[1]) * 1000));
      const durMs = Math.max(0, Math.round(Number(endMatch[2]) * 1000));
      const startMs = pendingStartMs ?? Math.max(0, endMs - durMs);
      silences.push({ startMs, endMs: Math.max(startMs, endMs), durationMs: durMs });
      pendingStartMs = null;
    }
  }

  return { sourceDurationMs, encodedDurationMs, silences };
}

async function runFfmpegCommand(args: string[], signal?: AbortSignal): Promise<string> {
  const binaryPath = ffmpegPath;
  if (!binaryPath) {
    throw new Error('ffmpeg-static binary path is unavailable.');
  }

  return new Promise<string>((resolve, reject) => {
    const proc = spawn(binaryPath, args, { windowsHide: true });
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      proc.kill('SIGTERM');
      reject(new Error('ffmpeg processing aborted.'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }

    signal?.addEventListener('abort', onAbort, { once: true });
    proc.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    proc.on('error', (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    });

    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      cleanup();
      const stderr = Buffer.concat(stderrChunks).toString('utf8');
      if (code === 0) {
        resolve(stderr);
      } else {
        reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-400)}`));
      }
    });
  });
}

async function hashFileSha256(filePath: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export async function withTempAudioWorkDir<T>(
  fn: (workDir: string) => Promise<T>,
): Promise<T> {
  const workDir = await mkdtemp(path.join(os.tmpdir(), 'groq-stt-'));
  try {
    return await fn(workDir);
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function normalizeToMasterFlac(
  workDir: string,
  audioBuffer: ArrayBuffer,
  extHint: string,
  signal?: AbortSignal,
): Promise<MasterFlacResult> {
  const safeExt = extHint.replace(/[^a-z0-9]/gi, '') || 'webm';
  const sourcePath = path.join(workDir, `source.${safeExt}`);
  const masterPath = path.join(workDir, 'master.flac');

  await writeFile(sourcePath, Buffer.from(audioBuffer));

  const minSilenceSec = (GROQ_PIPELINE_CONFIG.SNAP_MIN_SILENCE_MS / 1000).toFixed(2);
  const filterGraph = `aresample=async=1:first_pts=0,silencedetect=noise=${GROQ_PIPELINE_CONFIG.SILENCE_NOISE_DB}:d=${minSilenceSec}`;

  const stderr = await runFfmpegCommand(
    [
      '-y',
      '-i',
      sourcePath,
      '-vn',
      '-map',
      '0:a:0',
      '-af',
      filterGraph,
      '-ar',
      String(GROQ_PIPELINE_CONFIG.FLAC_SAMPLE_RATE),
      '-ac',
      String(GROQ_PIPELINE_CONFIG.FLAC_CHANNELS),
      '-c:a',
      'flac',
      masterPath,
    ],
    signal,
  );

  const diag = parseFfmpegAudioDiagnostics(stderr);
  const durationMs = diag.encodedDurationMs ?? diag.sourceDurationMs ?? 0;

  if (durationMs <= 0) {
    throw new Error('Normalized master audio has zero duration.');
  }

  if (
    diag.sourceDurationMs !== null &&
    diag.encodedDurationMs !== null &&
    Math.abs(diag.encodedDurationMs - diag.sourceDurationMs) > 250
  ) {
    throw new Error(
      `Master duration mismatch (${diag.encodedDurationMs}ms vs source ${diag.sourceDurationMs}ms).`,
    );
  }

  const [masterSha256, fileStat] = await Promise.all([
    hashFileSha256(masterPath),
    stat(masterPath),
  ]);

  return {
    masterPath,
    masterSha256,
    durationMs,
    silences: diag.silences,
    bytes: fileStat.size,
  };
}

export async function extractFlacChunkBuffer(
  workDir: string,
  masterPath: string,
  chunk: Pick<ChunkPlan, 'index' | 'extStartMs' | 'extEndMs'>,
  signal?: AbortSignal,
): Promise<Buffer> {
  const chunkPath = path.join(workDir, `chunk-${chunk.index}-${chunk.extStartMs}-${chunk.extEndMs}.flac`);
  const startSec = (Math.max(0, chunk.extStartMs) / 1000).toFixed(3);
  const durSec = (Math.max(50, chunk.extEndMs - chunk.extStartMs) / 1000).toFixed(3);

  await runFfmpegCommand(
    ['-y', '-ss', startSec, '-t', durSec, '-i', masterPath, '-c:a', 'flac', chunkPath],
    signal,
  );

  return readFile(chunkPath);
}
