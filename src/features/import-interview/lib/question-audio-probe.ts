import { API_ROUTES, QUESTION_AUDIO_CONFIG } from '@/shared/config';

export interface AudioPreviewCheckResult {
  ok: boolean;
  previewUrl: string;
  aborted?: boolean;
  message?: string;
}

const DEFAULT_UNREACHABLE_MESSAGE = 'Audio tidak dapat diakses dari tautan tersebut.';
const DEFAULT_PLAY_ERROR_MESSAGE = 'Browser tidak dapat memutar berkas audio dari tautan tersebut.';
const DEFAULT_TIMEOUT_MESSAGE = 'Waktu pemeriksaan audio habis. Pastikan tautan merespons dengan cepat.';

function linkAbortSignals(outerSignal?: AbortSignal): {
  controller: AbortController;
  timedOut: () => boolean;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let didTimeout = false;

  const onOuterAbort = () => {
    controller.abort(outerSignal?.reason);
  };

  if (outerSignal) {
    if (outerSignal.aborted) {
      controller.abort(outerSignal.reason);
    } else {
      outerSignal.addEventListener('abort', onOuterAbort, { once: true });
    }
  }

  const timerId = globalThis.setTimeout(() => {
    didTimeout = true;
    controller.abort(new Error('Audio verification timeout'));
  }, QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS);

  return {
    controller,
    timedOut: () => didTimeout,
    cleanup: () => {
      globalThis.clearTimeout(timerId);
      outerSignal?.removeEventListener('abort', onOuterAbort);
    },
  };
}

/**
 * Verifies upstream audio accessibility via the app range proxy (`bytes=0-1`).
 */
export async function checkAudioPreviewAvailability(
  validUrl: string,
  signal?: AbortSignal,
): Promise<AudioPreviewCheckResult> {
  const previewUrl = API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(validUrl);
  const { controller, timedOut, cleanup } = linkAbortSignals(signal);

  try {
    const checkRes = await fetch(previewUrl, {
      headers: { Range: 'bytes=0-1' },
      signal: controller.signal,
    });

    if (!checkRes.ok && checkRes.status !== 206) {
      let serverMsg = DEFAULT_UNREACHABLE_MESSAGE;
      try {
        const payload = (await checkRes.json()) as { error?: { message?: string } };
        if (payload.error?.message) {
          serverMsg = payload.error.message;
        }
      } catch {
        // Ignore non-JSON body on upstream errors.
      }
      return { ok: false, previewUrl, message: serverMsg };
    }

    return { ok: true, previewUrl };
  } catch {
    if (signal?.aborted) {
      return { ok: false, previewUrl, aborted: true };
    }
    return {
      ok: false,
      previewUrl,
      message: timedOut() ? DEFAULT_TIMEOUT_MESSAGE : DEFAULT_UNREACHABLE_MESSAGE,
    };
  } finally {
    cleanup();
  }
}

/**
 * Probes actual HTMLAudioElement metadata decode so broken links stay locked out
 * until the browser confirms the stream is decodable.
 */
export function probeAudioPlayability(
  previewUrl: string,
  signal?: AbortSignal,
): Promise<AudioPreviewCheckResult> {
  if (signal?.aborted) {
    return Promise.resolve({ ok: false, previewUrl, aborted: true });
  }

  if (typeof Audio === 'undefined') {
    return Promise.resolve({ ok: true, previewUrl });
  }

  return new Promise((resolve) => {
    const audio = new Audio(previewUrl);
    audio.preload = 'metadata';
    let settled = false;

    const cleanupAudio = () => {
      audio.removeEventListener('loadedmetadata', handleReady);
      audio.removeEventListener('canplay', handleReady);
      audio.removeEventListener('error', handleError);
      signal?.removeEventListener('abort', handleAbort);
      globalThis.clearTimeout(timerId);
      audio.pause?.();
      audio.removeAttribute?.('src');
    };

    const finish = (result: AudioPreviewCheckResult) => {
      if (settled) return;
      settled = true;
      cleanupAudio();
      resolve(result);
    };

    const handleReady = () => finish({ ok: true, previewUrl });
    const handleError = () =>
      finish({ ok: false, previewUrl, message: DEFAULT_PLAY_ERROR_MESSAGE });
    const handleAbort = () => finish({ ok: false, previewUrl, aborted: true });

    const timerId = globalThis.setTimeout(() => {
      finish({ ok: false, previewUrl, message: DEFAULT_TIMEOUT_MESSAGE });
    }, QUESTION_AUDIO_CONFIG.FETCH_TIMEOUT_MS);

    signal?.addEventListener('abort', handleAbort, { once: true });
    audio.addEventListener('loadedmetadata', handleReady, { once: true });
    audio.addEventListener('canplay', handleReady, { once: true });
    audio.addEventListener('error', handleError, { once: true });

    if ((audio.readyState ?? 0) >= 1) {
      finish({ ok: true, previewUrl });
    }
  });
}
