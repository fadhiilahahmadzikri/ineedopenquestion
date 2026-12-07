import 'server-only';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { CLAUDE_AUDIO_SPEC } from './claude-ws-protocol';

function tryExtractWavPcm16kMono(buffer: Buffer): Buffer | null {
  if (buffer.length < 44) return null;
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }

  let offset = 12;
  let audioFormat = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataChunk: Buffer | null = null;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;
    const bodyEnd = Math.min(bodyStart + chunkSize, buffer.length);

    if (chunkId === 'fmt ' && bodyEnd - bodyStart >= 16) {
      audioFormat = buffer.readUInt16LE(bodyStart);
      channels = buffer.readUInt16LE(bodyStart + 2);
      sampleRate = buffer.readUInt32LE(bodyStart + 4);
      bitsPerSample = buffer.readUInt16LE(bodyStart + 14);
    } else if (chunkId === 'data') {
      dataChunk = buffer.subarray(bodyStart, bodyEnd);
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (
    audioFormat === 1 &&
    channels === CLAUDE_AUDIO_SPEC.CHANNELS &&
    sampleRate === CLAUDE_AUDIO_SPEC.SAMPLE_RATE &&
    bitsPerSample === CLAUDE_AUDIO_SPEC.BIT_DEPTH &&
    dataChunk
  ) {
    return dataChunk;
  }

  return null;
}

export async function transcodeToLinear16Pcm(
  audio: ArrayBuffer,
  mime: string,
  signal?: AbortSignal,
): Promise<Buffer> {
  const inputBuffer = Buffer.from(audio);
  if (mime.includes('wav')) {
    const directPcm = tryExtractWavPcm16kMono(inputBuffer);
    if (directPcm) return directPcm;
  }

  const binaryPath = ffmpegPath;
  if (!binaryPath) {
    throw new Error('ffmpeg-static binary path is unavailable.');
  }

  return new Promise<Buffer>((resolve, reject) => {
    const args = [
      '-i',
      'pipe:0',
      '-af',
      `highpass=f=${CLAUDE_AUDIO_SPEC.FILTER_HIGHPASS_HZ},lowpass=f=${CLAUDE_AUDIO_SPEC.FILTER_LOWPASS_HZ}`,
      '-f',
      's16le',
      '-ar',
      String(CLAUDE_AUDIO_SPEC.SAMPLE_RATE),
      '-ac',
      String(CLAUDE_AUDIO_SPEC.CHANNELS),
      '-loglevel',
      'error',
      'pipe:1',
    ];

    const proc = spawn(binaryPath, args);
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let settled = false;

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      proc.kill('SIGTERM');
      reject(new Error('Audio transcoding aborted.'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });

    proc.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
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
      if (code !== 0) {
        const stderr = Buffer.concat(stderrChunks).toString('utf8').trim();
        reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`));
        return;
      }
      resolve(Buffer.concat(stdoutChunks));
    });

    proc.stdin.end(inputBuffer);
  });
}
