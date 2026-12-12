import 'server-only';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  QUESTION_AUDIO_EXPORT_FORMATS,
  type QuestionAudioExportFormat,
} from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { runFfmpegBinary, withTempFfmpegDir } from './ffmpeg-runner.server';
import { err, ok, type Result } from '@/shared/lib/result';
import { detectAudioMimeFromBytes, extensionForMime } from './mime';

export interface PreprocessAudioInput {
  bytes: Uint8Array;
  targetFormat: QuestionAudioExportFormat;
  trimStartMs?: number;
  trimEndMs?: number;
  normalizeLoudness?: boolean;
  bitrateKbps?: number;
  channelCount?: 1 | 2;
  gainLinear?: number;
  signal?: AbortSignal;
}

export interface PreprocessAudioOutput {
  bytes: Uint8Array;
  format: QuestionAudioExportFormat;
  mimeType: string;
  extension: string;
  durationMs: number;
}

export interface AudioTranscodeService {
  preprocess(input: PreprocessAudioInput): Promise<Result<PreprocessAudioOutput, AppError>>;
}

function parseDurationMsFromFfmpegStderr(stderr: string): number {
  const timeMatches = Array.from(stderr.matchAll(/time=(\d{2,}):(\d{2}):(\d{2})\.(\d{1,6})/g));
  const last = timeMatches[timeMatches.length - 1];
  if (!last) return 0;
  const h = Number(last[1] ?? 0);
  const m = Number(last[2] ?? 0);
  const s = Number(last[3] ?? 0);
  const frac = (last[4] ?? '0').slice(0, 3).padEnd(3, '0');
  return h * 3_600_000 + m * 60_000 + s * 1_000 + Number(frac);
}

function buildCodecArgs(format: QuestionAudioExportFormat, bitrateKbps?: number): string[] {
  const spec = QUESTION_AUDIO_EXPORT_FORMATS[format];
  const resolvedBitrate = bitrateKbps ? `${bitrateKbps}k` : spec.bitrate;
  switch (format) {
    case 'mp3':
      return ['-c:a', 'libmp3lame', '-b:a', resolvedBitrate ?? '128k', '-f', 'mp3'];
    case 'wav':
      return ['-c:a', 'pcm_s16le', '-ar', '44100', '-f', 'wav'];
    case 'webm':
      return ['-c:a', 'libopus', '-b:a', spec.bitrate ?? '96k', '-f', 'webm'];
    case 'm4a':
      return ['-c:a', 'aac', '-b:a', resolvedBitrate ?? '128k', '-movflags', '+faststart', '-f', 'mp4'];
    case 'ogg':
      return ['-c:a', 'libopus', '-b:a', spec.bitrate ?? '96k', '-f', 'ogg'];
    case 'flac':
      return ['-c:a', 'flac', '-compression_level', '5', '-f', 'flac'];
  }
}

/** Agnostic `ffmpeg-static` implementation for audio trimming, loudness normalization, and multi-format transcoding. */
export class FfmpegAudioTranscodeService implements AudioTranscodeService {
  async preprocess(input: PreprocessAudioInput): Promise<Result<PreprocessAudioOutput, AppError>> {
    if (input.bytes.byteLength === 0) {
      return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Berkas audio kosong.', 400));
    }
    if (input.bytes.byteLength > QUESTION_AUDIO_CAPTURE_CONFIG.MAX_RAW_UPLOAD_BYTES) {
      return err(
        appError(ERROR_CODES.TOO_LARGE, 'Ukuran berkas audio melebihi batas 10 MB.', 413),
      );
    }

    const detectedMime = detectAudioMimeFromBytes(input.bytes);
    if (!detectedMime) {
      return err(
        appError(
          ERROR_CODES.BAD_MIME,
          'Format biner berkas bukan audio yang didukung.',
          415,
        ),
      );
    }

    const trimStartMs =
      input.trimStartMs !== undefined && Number.isFinite(input.trimStartMs)
        ? Math.max(0, Math.round(input.trimStartMs))
        : undefined;
    const trimEndMs =
      input.trimEndMs !== undefined && Number.isFinite(input.trimEndMs)
        ? Math.max(0, Math.round(input.trimEndMs))
        : undefined;

    if (trimStartMs !== undefined && trimEndMs !== undefined && trimEndMs <= trimStartMs) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          'Batas akhir pemotongan harus lebih besar dari batas awal.',
          400,
        ),
      );
    }

    const formatSpec = QUESTION_AUDIO_EXPORT_FORMATS[input.targetFormat];
    const sourceExt = extensionForMime(detectedMime);

    try {
      const processed = await withTempFfmpegDir('qaudio-prep-', async (workDir) => {
        const srcPath = path.join(workDir, `input.${sourceExt}`);
        const outPath = path.join(workDir, `output.${formatSpec.extension}`);
        await writeFile(srcPath, input.bytes);

        const args: string[] = ['-y', '-i', srcPath, '-vn', '-map', '0:a:0'];

        if (trimStartMs !== undefined && trimStartMs > 0) {
          args.push('-ss', (trimStartMs / 1000).toFixed(3));
        }
        if (trimEndMs !== undefined) {
          const durationSec = Math.max(
            0.1,
            (trimEndMs - (trimStartMs ?? 0)) / 1000,
          );
          args.push('-t', durationSec.toFixed(3));
        }

        const filters: string[] = [];
        if (input.gainLinear && Math.abs(input.gainLinear - 1) > 0.01) {
          const safeGain = Math.max(0.25, Math.min(1.5, input.gainLinear));
          filters.push(`volume=${safeGain.toFixed(2)}`);
        }
        if (input.normalizeLoudness) {
          filters.push(QUESTION_AUDIO_CAPTURE_CONFIG.NORMALIZE_FILTER);
        } else {
          filters.push('aresample=async=1:first_pts=0');
        }
        args.push('-af', filters.join(','));

        if (input.channelCount === 1 || input.channelCount === 2) {
          args.push('-ac', String(input.channelCount));
        }

        args.push(...buildCodecArgs(input.targetFormat, input.bitrateKbps), outPath);

        const stderr = await runFfmpegBinary(args, {
          signal: input.signal,
          timeoutMs: QUESTION_AUDIO_CAPTURE_CONFIG.TRANSCODE_TIMEOUT_MS,
        });
        const outBuffer = await readFile(outPath);
        if (outBuffer.byteLength === 0) {
          throw new Error('Hasil konversi audio kosong.');
        }

        return {
          bytes: new Uint8Array(outBuffer),
          durationMs: parseDurationMsFromFfmpegStderr(stderr),
        };
      });

      return ok({
        bytes: processed.bytes,
        format: formatSpec.id,
        mimeType: formatSpec.mimeType,
        extension: formatSpec.extension,
        durationMs: processed.durationMs,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memproses konversi format audio.';
      return err(appError(ERROR_CODES.INTERNAL_ERROR, message, 500));
    }
  }
}

export const defaultAudioTranscodeService = new FfmpegAudioTranscodeService();
