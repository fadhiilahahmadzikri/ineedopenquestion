'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
} from 'react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { parseSrtCues } from '@/shared/lib/stt';
import { AudioElementSpectrum } from '@/shared/lib/voice';
import { generateQuestionAudioSrtClient } from '../api/interview.client';
import {
  analyzeTranscriptPromptState,
} from './question-transcript-sync';
import {
  checkAudioPreviewAvailability,
  probeAudioPlayability,
} from '../lib/question-audio-probe';

export interface UseQuestionAudioFieldOptions {
  interviewId?: string;
  locale: 'id-ID' | 'en-US';
  questionId: string;
  questionPrompt: string;
  value: string;
  srtValue: string;
  onChange: (nextValue: string) => void;
  onSrtGenerated?: (next: { srt: string; cacheKey?: string }) => void;
  onSyncQuestionPrompt?: (nextPrompt: string) => void;
  error?: string;
  onBlur?: () => void;
}

interface VerificationResult {
  url: string;
  status: 'verified' | 'error';
}

interface StatusFeedback {
  url: string;
  message: string;
  isError: boolean;
}

export function useQuestionAudioField({
  interviewId,
  locale,
  questionId,
  questionPrompt,
  value,
  srtValue,
  onChange,
  onSrtGenerated,
  onSyncQuestionPrompt,
  error,
  onBlur,
}: UseQuestionAudioFieldOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spectrumRef = useRef<AudioElementSpectrum | null>(null);
  const [testingState, setTestingState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [generatingSrt, setGeneratingSrt] = useState(false);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<StatusFeedback | null>(null);
  const [levels, setLevels] = useState<number[]>([]);
  const [previewOpenUrl, setPreviewOpenUrl] = useState<string | null>(null);
  const [srtDialogOpenUrl, setSrtDialogOpenUrl] = useState<string | null>(null);
  const [srtPromptOpenUrl, setSrtPromptOpenUrl] = useState<string | null>(null);
  const [syncOffer, setSyncOffer] = useState<{ url: string; text: string } | null>(null);
  const [showUrlValidationError, setShowUrlValidationError] = useState(false);
  const [driveTipOpen, setDriveTipOpen] = useState(false);

  const driveTipTimerRef = useRef<number | null>(null);
  const verifyTimerRef = useRef<number | null>(null);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const inFlightVerifyUrlRef = useRef<string | null>(null);
  const userEditedRef = useRef(false);
  const verifyImmediatelyRef = useRef(true);
  const pasteValidatedUrlRef = useRef<string | null>(null);
  const lastPromptedUrlRef = useRef<string>(value.trim());
  const srtGeneratedLocallyRef = useRef(false);

  const trimmed = value.trim();
  const urlValidation = useMemo(
    () => (trimmed ? validateQuestionAudioUrl(trimmed) : null),
    [trimmed],
  );
  const hasValidUrl = Boolean(urlValidation?.ok);
  const isAudioVerified =
    hasValidUrl && verification?.url === trimmed && verification.status === 'verified';
  const isAudioVerifying = hasValidUrl && verification?.url !== trimmed;

  const latestRef = useRef({
    trimmed, srtValue, generatingSrt, onSrtGenerated, onSyncQuestionPrompt, questionPrompt,
  });
  useEffect(() => {
    latestRef.current = {
      trimmed, srtValue, generatingSrt, onSrtGenerated, onSyncQuestionPrompt, questionPrompt,
    };
  });

  const srtCues = useMemo(() => (srtValue ? parseSrtCues(srtValue) : []), [srtValue]);

  const clearVerifyTimer = useCallback(() => {
    if (verifyTimerRef.current !== null) {
      window.clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
  }, []);

  const tryOpenSrtPrompt = useCallback((candidateUrl: string) => {
    const latest = latestRef.current;
    if (!candidateUrl || !latest.onSrtGenerated || latest.generatingSrt) return;
    if (latest.srtValue.trim() || srtGeneratedLocallyRef.current) return;
    if (!validateQuestionAudioUrl(candidateUrl).ok) return;
    if (lastPromptedUrlRef.current === candidateUrl) return;
    lastPromptedUrlRef.current = candidateUrl;
    pasteValidatedUrlRef.current = null;
    userEditedRef.current = false;
    setSrtPromptOpenUrl(candidateUrl);
  }, []);

  const startVerification = useCallback(
    async (targetUrl: string, canonicalValidUrl: string) => {
      clearVerifyTimer();
      verifyAbortRef.current?.abort();
      const controller = new AbortController();
      verifyAbortRef.current = controller;
      inFlightVerifyUrlRef.current = targetUrl;

      const availability = await checkAudioPreviewAvailability(canonicalValidUrl, controller.signal);
      if (availability.aborted || controller.signal.aborted || latestRef.current.trimmed !== targetUrl) {
        return;
      }
      if (!availability.ok) {
        inFlightVerifyUrlRef.current = null;
        setVerification({ url: targetUrl, status: 'error' });
        setStatusFeedback({
          url: targetUrl,
          isError: true,
          message: availability.message ?? 'Audio tidak dapat diakses dari tautan tersebut.',
        });
        return;
      }

      const playability = await probeAudioPlayability(availability.previewUrl, controller.signal);
      if (playability.aborted || controller.signal.aborted || latestRef.current.trimmed !== targetUrl) {
        return;
      }
      inFlightVerifyUrlRef.current = null;

      if (!playability.ok) {
        setVerification({ url: targetUrl, status: 'error' });
        setStatusFeedback({
          url: targetUrl,
          isError: true,
          message:
            playability.message ?? 'Browser tidak dapat memutar berkas audio dari tautan tersebut.',
        });
        return;
      }

      setVerification({ url: targetUrl, status: 'verified' });
      setStatusFeedback((prev) => (prev?.url === targetUrl && prev.isError ? null : prev));
      if (userEditedRef.current) {
        tryOpenSrtPrompt(targetUrl);
      }
    },
    [clearVerifyTimer, tryOpenSrtPrompt],
  );

  useEffect(() => {
    clearVerifyTimer();

    if (inFlightVerifyUrlRef.current && inFlightVerifyUrlRef.current !== trimmed) {
      verifyAbortRef.current?.abort();
      verifyAbortRef.current = null;
      inFlightVerifyUrlRef.current = null;
    }

    if (!trimmed || !urlValidation?.ok) {
      verifyAbortRef.current?.abort();
      verifyAbortRef.current = null;
      inFlightVerifyUrlRef.current = null;
      return;
    }

    if (verification?.url === trimmed || inFlightVerifyUrlRef.current === trimmed) {
      return;
    }

    const canonicalUrl = urlValidation.value;
    const shouldVerifyImmediately = verifyImmediatelyRef.current || !userEditedRef.current;
    verifyImmediatelyRef.current = false;

    if (shouldVerifyImmediately) {
      void startVerification(trimmed, canonicalUrl);
    } else {
      verifyTimerRef.current = window.setTimeout(() => {
        verifyTimerRef.current = null;
        void startVerification(trimmed, canonicalUrl);
      }, QUESTION_AUDIO_CONFIG.VERIFY_DEBOUNCE_MS);
    }

    return () => {
      clearVerifyTimer();
    };
  }, [trimmed, urlValidation, verification?.url, clearVerifyTimer, startVerification]);

  useEffect(() => {
    return () => {
      if (driveTipTimerRef.current !== null) {
        window.clearTimeout(driveTipTimerRef.current);
      }
      clearVerifyTimer();
      verifyAbortRef.current?.abort();
      inFlightVerifyUrlRef.current = null;
      spectrumRef.current?.stop();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [clearVerifyTimer]);

  function triggerDriveTip() {
    setDriveTipOpen(true);
    if (driveTipTimerRef.current !== null) {
      window.clearTimeout(driveTipTimerRef.current);
    }
    driveTipTimerRef.current = window.setTimeout(() => {
      setDriveTipOpen(false);
      driveTipTimerRef.current = null;
    }, 5500);
  }

  function stopPreview() {
    spectrumRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setLevels([]);
    setTestingState('idle');
  }

  function handleUrlPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = (e.clipboardData?.getData('text') ?? '').trim();
    if (!pasted) return;
    triggerDriveTip();
    const check = validateQuestionAudioUrl(pasted);
    if (!check.ok) {
      setShowUrlValidationError(true);
      return;
    }
    setShowUrlValidationError(false);
    verifyImmediatelyRef.current = true;
    if (pasted !== lastPromptedUrlRef.current) {
      userEditedRef.current = true;
      pasteValidatedUrlRef.current = pasted;
    }
  }

  function handleUrlChange(nextRaw: string) {
    const nextTrimmed = nextRaw.trim();
    if (nextTrimmed !== trimmed) {
      if (testingState !== 'idle') stopPreview();
      clearVerifyTimer();
      verifyAbortRef.current?.abort();
      verifyAbortRef.current = null;
      inFlightVerifyUrlRef.current = null;
      setVerification(null);
      setStatusFeedback(null);
      setPreviewOpenUrl(null);
      setSrtDialogOpenUrl(null);
      setSrtPromptOpenUrl(null);
      setSyncOffer(null);
    }
    setShowUrlValidationError(false);
    if (!nextTrimmed) {
      lastPromptedUrlRef.current = '';
      pasteValidatedUrlRef.current = null;
      userEditedRef.current = false;
      verifyImmediatelyRef.current = false;
    } else {
      userEditedRef.current = true;
      verifyImmediatelyRef.current = pasteValidatedUrlRef.current === nextTrimmed;
    }
    srtGeneratedLocallyRef.current = false;
    onChange(nextRaw);
  }

  function handleUrlBlur() {
    clearVerifyTimer();
    if (trimmed && !hasValidUrl) {
      setShowUrlValidationError(true);
    } else if (hasValidUrl && urlValidation?.ok) {
      if (isAudioVerified && userEditedRef.current) {
        tryOpenSrtPrompt(trimmed);
      } else if (inFlightVerifyUrlRef.current !== trimmed && verification?.url !== trimmed) {
        void startVerification(trimmed, urlValidation.value);
      } else if (verification?.url === trimmed && verification.status === 'error') {
        setVerification(null);
        void startVerification(trimmed, urlValidation.value);
      }
    }
    onBlur?.();
  }

  async function handleTestAudio() {
    if (testingState === 'playing') {
      stopPreview();
      return;
    }

    const currentTrimmed = value.trim();
    const validRes = validateQuestionAudioUrl(currentTrimmed);
    if (!validRes.ok) {
      setTestingState('error');
      setStatusFeedback({ url: currentTrimmed, isError: true, message: validRes.error.message });
      return;
    }

    setTestingState('loading');
    setStatusFeedback(null);

    try {
      const avail = await checkAudioPreviewAvailability(validRes.value);
      if (!avail.ok) {
        setTestingState('error');
        setVerification({ url: currentTrimmed, status: 'error' });
        setStatusFeedback({
          url: currentTrimmed,
          isError: true,
          message: avail.message ?? 'Audio tidak dapat diakses dari tautan tersebut.',
        });
        return;
      }

      const audio = new Audio(avail.previewUrl);
      audio.crossOrigin = 'anonymous';
      audioRef.current = audio;

      const spectrum = spectrumRef.current ?? new AudioElementSpectrum();
      spectrumRef.current = spectrum;

      audio.onended = () => {
        spectrum.stop();
        setLevels([]);
        setTestingState('idle');
        setStatusFeedback({
          url: currentTrimmed,
          isError: false,
          message: 'Audio dapat diputar dengan lancar.',
        });
      };
      audio.onerror = () => {
        spectrum.stop();
        setLevels([]);
        setTestingState('error');
        setStatusFeedback({
          url: currentTrimmed,
          isError: true,
          message: 'Browser gagal memutar format audio ini.',
        });
      };

      spectrum.start(audio, ({ bars }) => setLevels(bars));
      await audio.play();
      setTestingState('playing');
      setStatusFeedback(null);
    } catch {
      spectrumRef.current?.stop();
      setLevels([]);
      setTestingState('error');
      setStatusFeedback({
        url: currentTrimmed,
        isError: true,
        message: 'Gagal memuat audio. Pastikan izin Google Drive disetel publik.',
      });
    }
  }

  async function handleGenerateSrt() {
    const trimmedUrl = value.trim();
    const validRes = validateQuestionAudioUrl(trimmedUrl);
    if (!validRes.ok) {
      setStatusFeedback({ url: trimmedUrl, isError: true, message: validRes.error.message });
      return;
    }

    setGeneratingSrt(true);
    setStatusFeedback(null);

    try {
      const res = await generateQuestionAudioSrtClient({
        promptAudioUrl: validRes.value,
        locale,
        promptHint: questionPrompt.trim() || undefined,
        interviewId,
        questionId,
      });
      srtGeneratedLocallyRef.current = true;
      onSrtGenerated?.({ srt: res.srt, cacheKey: res.cacheKey });
      const sourceNote = res.cacheHit ? ' dari cache IR (0 kuota)' : res.model ? ` via ${res.model}` : '';
      const seamNote =
        res.seamWarnings && res.seamWarnings.length > 0
          ? ` Peringatan sambungan: ${res.seamWarnings.join(', ')}.`
          : '';
      setStatusFeedback({
        url: trimmedUrl,
        isError: false,
        message: res.savedToDb
          ? `SRT AI siap${sourceNote} dan tersimpan.${seamNote}`
          : `SRT AI siap${sourceNote}. Simpan perubahan wawancara untuk menetapkannya.${seamNote}`,
      });

      const transcriptState = analyzeTranscriptPromptState({
        prompt: latestRef.current.questionPrompt,
        srt: res.srt,
      });
      const currentSyncHandler = latestRef.current.onSyncQuestionPrompt;
      if (currentSyncHandler && transcriptState.isDifferent) {
        setSyncOffer({ url: trimmedUrl, text: transcriptState.plainTranscript });
      }
    } catch (err) {
      setStatusFeedback({
        url: trimmedUrl,
        isError: true,
        message:
          err instanceof ApiHttpError
            ? err.message
            : 'Gagal membuat teks SRT dari audio menggunakan AI.',
      });
    } finally {
      setGeneratingSrt(false);
    }
  }

  const clientValidationError =
    showUrlValidationError && urlValidation && !urlValidation.ok
      ? urlValidation.error.message
      : undefined;
  const displayedError = error ?? clientValidationError;
  const plainTranscript = useMemo(
    () => srtCues.map((cue) => cue.text.trim()).filter(Boolean).join('\n'),
    [srtCues],
  );
  const activeStatus =
    !isAudioVerifying && statusFeedback?.url === trimmed ? statusFeedback : null;
  const previewOpen = isAudioVerified && previewOpenUrl === trimmed;
  const srtDialogOpen = isAudioVerified && srtDialogOpenUrl === trimmed;
  const srtPromptOpen = isAudioVerified && srtPromptOpenUrl === trimmed;
  const pendingTranscriptSync =
    isAudioVerified && syncOffer?.url === trimmed ? syncOffer.text : null;

  return {
    trimmed, testingState, generatingSrt, levels, driveTipOpen, setDriveTipOpen,
    isAudioVerified, isAudioVerifying, displayedError, activeStatus,
    srtCuesCount: srtCues.length, plainTranscript,
    previewOpen,
    setPreviewOpen: (open: boolean) => setPreviewOpenUrl(open ? trimmed : null),
    openMascotPreview: () => {
      if (testingState !== 'idle') stopPreview();
      setPreviewOpenUrl(trimmed);
    },
    srtDialogOpen,
    setSrtDialogOpen: (open: boolean) => setSrtDialogOpenUrl(open ? trimmed : null),
    srtPromptOpen,
    setSrtPromptOpen: (open: boolean) => setSrtPromptOpenUrl(open ? trimmed : null),
    pendingTranscriptSync,
    confirmTranscriptSync: () => {
      if (!pendingTranscriptSync) return;
      onSyncQuestionPrompt?.(pendingTranscriptSync);
      setSyncOffer(null);
    },
    dismissTranscriptSync: () => setSyncOffer(null),
    handleUrlPaste,
    handleUrlChange,
    applyVerifiedShareUrl: (shareUrl: string) => {
      const cleaned = shareUrl.trim();
      if (!cleaned) return;
      verifyImmediatelyRef.current = true;
      userEditedRef.current = true;
      pasteValidatedUrlRef.current = cleaned;
      handleUrlChange(cleaned);
    },
    handleUrlBlur,
    handleTestAudio,
    handleGenerateSrt,
  };
}
