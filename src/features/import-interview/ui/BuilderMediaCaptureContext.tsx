'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { QuestionAudioCaptureSourceMode } from '@/shared/config';
import {
  getAudioCaptureEngine,
  releaseCaptureStream,
  type CaptureAcquireFailure,
} from '@/shared/lib/voice';

export type SessionCaptureStatus = 'idle' | 'arming' | 'armed' | 'error';

export type SessionAcquireOutcome =
  | { ok: true; stream: MediaStream; takeStream: MediaStream }
  | { ok: false; reason: CaptureAcquireFailure; message: string };

interface BuilderMediaCaptureContextValue {
  statusByMode: Readonly<Record<QuestionAudioCaptureSourceMode, SessionCaptureStatus>>;
  errorByMode: Readonly<Record<QuestionAudioCaptureSourceMode, string | null>>;
  isSourceSupported: (mode: QuestionAudioCaptureSourceMode) => boolean;
  armSession: (
    mode: QuestionAudioCaptureSourceMode,
  ) => Promise<{ ok: true; stream: MediaStream } | { ok: false; reason: CaptureAcquireFailure; message: string }>;
  acquireTakeStream: (mode: QuestionAudioCaptureSourceMode) => Promise<SessionAcquireOutcome>;
  releaseSession: (mode?: QuestionAudioCaptureSourceMode) => void;
}

const BuilderMediaCaptureContext = createContext<BuilderMediaCaptureContextValue | null>(null);

export function formatCaptureFailureMessage(
  mode: QuestionAudioCaptureSourceMode,
  reason: CaptureAcquireFailure,
): string {
  if (reason === 'no-tab-audio') {
    return 'Audio tab tidak ikut dibagikan. Centang opsi "Bagikan audio tab" (Share tab audio) saat memilih tab.';
  }
  if (reason === 'cancelled' || reason === 'denied') {
    return mode === 'tab'
      ? 'Izin rekam Audio Tab dibatalkan. Berikan izin memilih tab ini untuk merekam suara Google TTS.'
      : 'Izin mikrofon ditolak browser. Aktifkan izin mikrofon di bilah alamat untuk merekam suara.';
  }
  if (reason === 'no-device') {
    return 'Perangkat mikrofon tidak ditemukan pada komputer/perangkat ini.';
  }
  if (reason === 'busy') {
    return 'Perangkat audio sedang dipakai oleh aplikasi lain.';
  }
  return mode === 'tab'
    ? 'Browser ini belum mendukung rekam audio tab aktif (gunakan Chrome/Edge desktop HTTPS atau mode Mikrofon).'
    : 'Browser ini belum mendukung perekaman mikrofon.';
}

function hasLiveAudioTrack(stream: MediaStream | null): stream is MediaStream {
  if (!stream) return false;
  return stream.getAudioTracks().some((track) => track.readyState === 'live');
}

/**
 * Builder-level persistent audio capture permission context.
 * Retains root `tab` (DisplayMedia `preferCurrentTab`) and `mic` MediaStreams across
 * question dialogs, flowchart drawers, and opening/closing sections so browser permission
 * dialogs never repeat per question within the same editing session.
 */
export function BuilderMediaCaptureProvider({ children }: { children: ReactNode }) {
  const streamsRef = useRef<Record<QuestionAudioCaptureSourceMode, MediaStream | null>>({
    tab: null,
    mic: null,
  });

  const [statusByMode, setStatusByMode] = useState<
    Record<QuestionAudioCaptureSourceMode, SessionCaptureStatus>
  >({
    tab: 'idle',
    mic: 'idle',
  });

  const [errorByMode, setErrorByMode] = useState<
    Record<QuestionAudioCaptureSourceMode, string | null>
  >({
    tab: null,
    mic: null,
  });

  const releaseSession = useCallback((targetMode?: QuestionAudioCaptureSourceMode) => {
    const modes: QuestionAudioCaptureSourceMode[] = targetMode ? [targetMode] : ['tab', 'mic'];
    for (const mode of modes) {
      const existing = streamsRef.current[mode];
      if (existing) {
        releaseCaptureStream(existing);
        streamsRef.current[mode] = null;
      }
    }
    setStatusByMode((prev) => {
      const next = { ...prev };
      for (const mode of modes) next[mode] = 'idle';
      return next;
    });
    setErrorByMode((prev) => {
      const next = { ...prev };
      for (const mode of modes) next[mode] = null;
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      releaseCaptureStream(streamsRef.current.tab);
      releaseCaptureStream(streamsRef.current.mic);
      streamsRef.current = { tab: null, mic: null };
    };
  }, []);

  const isSourceSupported = useCallback((mode: QuestionAudioCaptureSourceMode) => {
    return getAudioCaptureEngine(mode).isSupported();
  }, []);

  const armSession = useCallback(async (mode: QuestionAudioCaptureSourceMode) => {
    const existing = streamsRef.current[mode];
    if (hasLiveAudioTrack(existing)) {
      setStatusByMode((prev) => (prev[mode] === 'armed' ? prev : { ...prev, [mode]: 'armed' }));
      setErrorByMode((prev) => (prev[mode] === null ? prev : { ...prev, [mode]: null }));
      return { ok: true as const, stream: existing };
    }

    if (existing) {
      releaseCaptureStream(existing);
      streamsRef.current[mode] = null;
    }

    setStatusByMode((prev) => ({ ...prev, [mode]: 'arming' }));
    setErrorByMode((prev) => ({ ...prev, [mode]: null }));

    const engine = getAudioCaptureEngine(mode);
    const res = await engine.acquireSessionStream();
    if (!res.ok) {
      const message = formatCaptureFailureMessage(mode, res.reason);
      setStatusByMode((prev) => ({ ...prev, [mode]: 'error' }));
      setErrorByMode((prev) => ({ ...prev, [mode]: message }));
      return { ok: false as const, reason: res.reason, message };
    }

    const acquiredStream = res.stream;
    for (const track of acquiredStream.getAudioTracks()) {
      track.addEventListener(
        'ended',
        () => {
          if (streamsRef.current[mode] === acquiredStream) {
            streamsRef.current[mode] = null;
            setStatusByMode((prev) => ({ ...prev, [mode]: 'idle' }));
          }
        },
        { once: true },
      );
    }

    streamsRef.current[mode] = acquiredStream;
    setStatusByMode((prev) => ({ ...prev, [mode]: 'armed' }));
    setErrorByMode((prev) => ({ ...prev, [mode]: null }));
    return { ok: true as const, stream: acquiredStream };
  }, []);

  const acquireTakeStream = useCallback(
    async (mode: QuestionAudioCaptureSourceMode): Promise<SessionAcquireOutcome> => {
      const armed = await armSession(mode);
      if (!armed.ok) return armed;

      const engine = getAudioCaptureEngine(mode);
      const takeStream = engine.createTakeStream(armed.stream);
      if (!takeStream) {
        releaseSession(mode);
        const message = formatCaptureFailureMessage(mode, 'no-tab-audio');
        setStatusByMode((prev) => ({ ...prev, [mode]: 'error' }));
        setErrorByMode((prev) => ({ ...prev, [mode]: message }));
        return { ok: false, reason: 'no-tab-audio', message };
      }

      return { ok: true, stream: armed.stream, takeStream };
    },
    [armSession, releaseSession],
  );

  const value = useMemo<BuilderMediaCaptureContextValue>(
    () => ({
      statusByMode,
      errorByMode,
      isSourceSupported,
      armSession,
      acquireTakeStream,
      releaseSession,
    }),
    [acquireTakeStream, armSession, errorByMode, isSourceSupported, releaseSession, statusByMode],
  );

  return (
    <BuilderMediaCaptureContext.Provider value={value}>
      {children}
    </BuilderMediaCaptureContext.Provider>
  );
}

export function useOptionalBuilderMediaCapture(): BuilderMediaCaptureContextValue | null {
  return useContext(BuilderMediaCaptureContext);
}
