import 'server-only';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

export async function withTempFfmpegDir<T>(
  prefix: string,
  fn: (workDir: string) => Promise<T>,
): Promise<T> {
  const workDir = await mkdtemp(path.join(os.tmpdir(), prefix));
  try {
    return await fn(workDir);
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Runs bundled `ffmpeg-static` with strict timeout and AbortSignal lifecycle cleanup. */
export function runFfmpegBinary(
  args: string[],
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<string> {
  const binaryPath = ffmpegPath;
  if (!binaryPath) {
    return Promise.reject(new Error('ffmpeg-static binary path is unavailable.'));
  }

  const effectiveSignal = options?.timeoutMs
    ? options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(options.timeoutMs)])
      : AbortSignal.timeout(options.timeoutMs)
    : options?.signal;

  return new Promise<string>((resolve, reject) => {
    const proc = spawn(binaryPath, args, { windowsHide: true });
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const cleanup = () => {
      effectiveSignal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      proc.kill('SIGTERM');
      reject(new Error('ffmpeg processing aborted.'));
    };

    if (effectiveSignal?.aborted) {
      onAbort();
      return;
    }

    effectiveSignal?.addEventListener('abort', onAbort, { once: true });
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
