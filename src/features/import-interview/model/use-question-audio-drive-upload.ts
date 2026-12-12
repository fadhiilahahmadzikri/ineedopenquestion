'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { API_ROUTES, QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import {
  uploadQuestionAudioToGoogleDriveClient,
  type GoogleDriveUploadStage,
} from '../api/interview.client';
import { useOptionalBuilderDestinations } from '../ui/BuilderDestinationsContext';
import type { SelectableWebhookDestination } from '../ui/InterviewDestinationsSection';

export type QuestionDriveUploadPhase =
  | 'idle'
  | GoogleDriveUploadStage
  | 'consent_required'
  | 'error';

interface UseQuestionAudioDriveUploadOptions {
  questionId: string;
  interviewId?: string;
  currentAudioUrl?: string;
  explicitDestinations?: readonly SelectableWebhookDestination[];
  onUploadedShareUrl: (shareUrl: string) => void;
}

export interface PendingDriveAudioReplaceDecision {
  fileName: string;
  folderName: string;
  shareUrl: string;
  previousUrl: string;
}

interface GoogleDriveOAuthPopupResult {
  type?: string;
  ok?: boolean;
  message?: string;
  destination?: SelectableWebhookDestination;
}

function buildGoogleDriveAuthUrl(reconnectDestinationId?: string): string {
  const params = new URLSearchParams({
    popup: '1',
    name: QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_NAME,
    folderName: QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_FOLDER,
  });
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    params.set('returnTo', `${window.location.pathname}${window.location.search}`);
  }
  if (reconnectDestinationId) {
    params.set('reconnectDestinationId', reconnectDestinationId);
  }
  return `${API_ROUTES.ADMIN_ARCHIVE_GDRIVE_AUTH}?${params.toString()}`;
}

export function useQuestionAudioDriveUpload({
  questionId,
  interviewId,
  currentAudioUrl = '',
  explicitDestinations,
  onUploadedShareUrl,
}: UseQuestionAudioDriveUploadOptions) {
  const builderCtx = useOptionalBuilderDestinations();
  const [standaloneDestinations, setStandaloneDestinations] = useState<
    SelectableWebhookDestination[]
  >([]);
  const [phase, setPhase] = useState<QuestionDriveUploadPhase>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedDriveId, setSelectedDriveId] = useState<string>('');
  const [fallbackConsentUrl, setFallbackConsentUrl] = useState<string | null>(null);
  const [pendingFilename, setPendingFilename] = useState<string | null>(null);
  const [pendingReplaceDecision, setPendingReplaceDecision] =
    useState<PendingDriveAudioReplaceDecision | null>(null);
  const [uploadedSummary, setUploadedSummary] = useState<{
    fileName: string;
    folderName: string;
    shareUrl: string;
    keptExistingUrl?: boolean;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const currentUrlRef = useRef(currentAudioUrl);
  useEffect(() => {
    currentUrlRef.current = currentAudioUrl;
  }, [currentAudioUrl]);
  const pendingFileRef = useRef<File | null>(null);
  const setQueuedFile = useCallback((file: File | null) => {
    pendingFileRef.current = file;
    setPendingFilename(file?.name ?? null);
  }, []);
  const uploadFileRef = useRef<(file: File, forcedDestId?: string) => Promise<void>>(
    async () => undefined,
  );

  const allDestinations = useMemo(() => {
    const base = builderCtx?.destinations ?? explicitDestinations ?? [];
    if (standaloneDestinations.length === 0) return base;
    const map = new Map<string, SelectableWebhookDestination>();
    for (const item of base) map.set(item.id, item);
    for (const item of standaloneDestinations) map.set(item.id, item);
    return [...map.values()];
  }, [builderCtx?.destinations, explicitDestinations, standaloneDestinations]);

  const enabledDriveDestinations = useMemo(
    () =>
      allDestinations.filter(
        (item) => item.platform === 'google_drive' && item.isEnabled,
      ),
    [allDestinations],
  );

  const healthyDriveDestinations = useMemo(
    () => enabledDriveDestinations.filter((item) => item.credentialHealthy !== false),
    [enabledDriveDestinations],
  );

  const reconnectCandidate = useMemo(
    () => enabledDriveDestinations.find((item) => item.credentialHealthy === false) ?? null,
    [enabledDriveDestinations],
  );

  const resolvedDriveId = useMemo(() => {
    if (
      selectedDriveId &&
      healthyDriveDestinations.some((item) => item.id === selectedDriveId)
    ) {
      return selectedDriveId;
    }
    return healthyDriveDestinations[0]?.id ?? '';
  }, [healthyDriveDestinations, selectedDriveId]);

  const hasHealthyDrive = healthyDriveDestinations.length > 0;
  const isUploading =
    phase === 'authenticating' ||
    phase === 'ensuring_folder' ||
    phase === 'uploading_file' ||
    phase === 'creating_public_link';

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const uploadFile = useCallback(
    async (file: File, forcedDestinationId?: string) => {
      if (file.size === 0) {
        setPhase('error');
        setStatusMessage('File audio tidak boleh kosong.');
        return;
      }
      if (file.size > QUESTION_AUDIO_CONFIG.MAX_BYTES) {
        setPhase('error');
        setStatusMessage(
          `Ukuran file (${formatBytes(file.size)}) melebihi batas maksimal 4 MB.`,
        );
        return;
      }

      const targetDestId = forcedDestinationId ?? resolvedDriveId;
      if (!targetDestId) {
        setQueuedFile(file);
        setPhase('consent_required');
        setStatusMessage(
          reconnectCandidate
            ? 'Sesi Google Drive kadaluarsa. Hubungkan ulang agar file ini otomatis diunggah.'
            : 'Google Drive belum terhubung. Selesaikan izin Google agar file ini otomatis diunggah.',
        );
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setFallbackConsentUrl(null);
      setUploadedSummary(null);
      setPhase('authenticating');
      setStatusMessage('Menghubungkan ke akun Google Drive...');

      try {
        const res = await uploadQuestionAudioToGoogleDriveClient(
          {
            file,
            questionId,
            destinationId: targetDestId,
            interviewId,
          },
          {
            signal: controller.signal,
            onProgress: (nextStage, message) => {
              setPhase(nextStage);
              setStatusMessage(message);
            },
          },
        );

        if (controller.signal.aborted) return;
        setQueuedFile(null);
        setPhase('idle');
        setStatusMessage(null);
        const existingTrimmed = currentUrlRef.current.trim();
        if (existingTrimmed && existingTrimmed !== res.shareUrl.trim()) {
          setUploadedSummary({
            fileName: res.fileName,
            folderName: res.folderName,
            shareUrl: res.shareUrl,
            keptExistingUrl: true,
          });
          setPendingReplaceDecision({
            fileName: res.fileName,
            folderName: res.folderName,
            shareUrl: res.shareUrl,
            previousUrl: existingTrimmed,
          });
          toast.success(`Audio tersimpan ke folder Drive '${res.folderName}'.`);
        } else {
          setUploadedSummary({
            fileName: res.fileName,
            folderName: res.folderName,
            shareUrl: res.shareUrl,
            keptExistingUrl: false,
          });
          onUploadedShareUrl(res.shareUrl);
          toast.success(`Audio tersimpan ke folder Drive '${res.folderName}' & link terpasang.`);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') {
          setPhase('idle');
          setStatusMessage(null);
          return;
        }

        const reason =
          err instanceof ApiHttpError &&
          err.details &&
          typeof err.details === 'object' &&
          'reason' in err.details
            ? String((err.details as { reason?: unknown }).reason)
            : '';

        if (reason === 'gdrive_reconnect_required' && targetDestId) {
          setQueuedFile(file);
          builderCtx?.markDestinationNeedsReconnect(targetDestId);
          setStandaloneDestinations((prev) =>
            prev.map((item) =>
              item.id === targetDestId ? { ...item, credentialHealthy: false } : item,
            ),
          );
          setPhase('consent_required');
          setStatusMessage(
            err instanceof Error
              ? err.message
              : 'Izin Google Drive kadaluarsa. Hubungkan ulang Google untuk melanjutkan.',
          );
          return;
        }

        if (reason === 'gdrive_not_connected') {
          setQueuedFile(file);
          setPhase('consent_required');
          setStatusMessage(
            err instanceof Error ? err.message : 'Google Drive belum terhubung.',
          );
          return;
        }

        setPhase('error');
        setStatusMessage(
          err instanceof Error ? err.message : 'Gagal mengunggah audio ke Google Drive.',
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [
      builderCtx,
      interviewId,
      onUploadedShareUrl,
      questionId,
      reconnectCandidate,
      resolvedDriveId,
      setQueuedFile,
    ],
  );

  useEffect(() => {
    uploadFileRef.current = uploadFile;
  }, [uploadFile]);

  useEffect(() => {
    const onOAuthMessage = (event: MessageEvent<GoogleDriveOAuthPopupResult>) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== QUESTION_AUDIO_CONFIG.GDRIVE_OAUTH_MESSAGE_TYPE) return;

      if (!event.data.ok) {
        setPhase('error');
        setStatusMessage(event.data.message || 'Otorisasi Google Drive gagal.');
        return;
      }

      const dest = event.data.destination;
      if (dest) {
        builderCtx?.upsertDestination(dest);
        setStandaloneDestinations((prev) => {
          const filtered = prev.filter((item) => item.id !== dest.id);
          return [...filtered, dest];
        });
        setSelectedDriveId(dest.id);
      }

      setFallbackConsentUrl(null);
      setPhase('idle');
      setStatusMessage(null);
      toast.success('Google Drive berhasil terhubung.');

      const queued = pendingFileRef.current;
      if (queued && dest?.id) {
        setQueuedFile(null);
        void uploadFileRef.current(queued, dest.id);
      }
    };

    window.addEventListener('message', onOAuthMessage);
    return () => window.removeEventListener('message', onOAuthMessage);
  }, [builderCtx, setQueuedFile]);

  function openGoogleDriveConsent() {
    const authUrl = buildGoogleDriveAuthUrl(reconnectCandidate?.id);
    setFallbackConsentUrl(authUrl);
    const popup = window.open(
      authUrl,
      'oq_gdrive_oauth',
      'popup=yes,width=540,height=680,noopener=no',
    );
    if (!popup) {
      setStatusMessage(
        'Popup diblokir browser. Klik tautan di bawah untuk membuka halaman izin Google Drive.',
      );
    }
  }

  function triggerUploadFlow(openPicker: () => void) {
    if (isUploading) return;
    if (!hasHealthyDrive) {
      setPhase('consent_required');
      setStatusMessage(
        reconnectCandidate
          ? 'Izin Google Drive kadaluarsa. Hubungkan ulang akun Google Anda terlebih dahulu.'
          : 'Google Drive belum terhubung. Hubungkan akun Google Anda untuk mengunggah audio.',
      );
      return;
    }
    openPicker();
  }

  function cancelUpload() {
    abortRef.current?.abort();
    abortRef.current = null;
    setQueuedFile(null);
    setPhase('idle');
    setStatusMessage(null);
  }

  function dismissStatus() {
    setQueuedFile(null);
    setFallbackConsentUrl(null);
    setPhase('idle');
    setStatusMessage(null);
  }

  function confirmReplaceWithDriveUpload() {
    if (!pendingReplaceDecision) return;
    const { shareUrl, folderName } = pendingReplaceDecision;
    setPendingReplaceDecision(null);
    setUploadedSummary((prev) => (prev ? { ...prev, keptExistingUrl: false } : prev));
    onUploadedShareUrl(shareUrl);
    toast.success(`Tautan audio diganti dengan file baru dari folder '${folderName}'.`);
  }

  function keepExistingAudioAndLeaveInDrive() {
    if (!pendingReplaceDecision) return;
    const { folderName } = pendingReplaceDecision;
    setPendingReplaceDecision(null);
    toast.success(`Audio baru dibiarkan di Google Drive '${folderName}'; tautan lama dipertahankan.`);
  }

  return {
    phase,
    statusMessage,
    isUploading,
    isConsentRequired: phase === 'consent_required',
    hasError: phase === 'error',
    hasHealthyDrive,
    healthyDriveDestinations,
    resolvedDriveId,
    setSelectedDriveId,
    reconnectCandidate,
    fallbackConsentUrl,
    pendingFilename,
    pendingReplaceDecision,
    uploadedSummary,
    uploadFile,
    confirmReplaceWithDriveUpload,
    keepExistingAudioAndLeaveInDrive,
    openGoogleDriveConsent,
    triggerUploadFlow,
    cancelUpload,
    dismissStatus,
  };
}
