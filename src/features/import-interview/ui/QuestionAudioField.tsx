'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CaptionsIcon,
  EyeIcon,
  InfoIcon,
  MicIcon,
  SparklesIcon,
  SpeechIcon,
  SquareIcon,
  UploadIcon,
  Volume2Icon,
} from 'lucide-react';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useQuestionAudioDriveUpload } from '../model/use-question-audio-drive-upload';
import type { GeneratedSrtPayload } from '../model/builder-srt-provenance';
import { useQuestionAudioField } from '../model/use-question-audio-field';
import { useQuestionAudioRecorder } from '../model/use-question-audio-recorder';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';
import { QuestionAudioDriveStatusStrip } from './QuestionAudioDriveStatusStrip';
import { QuestionAudioFieldDialogs } from './QuestionAudioFieldDialogs';
import { QuestionAudioTtsPanel } from './QuestionAudioTtsPanel';
import { QuestionAudioStudioTopper } from './sound-studio/QuestionAudioStudioTopper';

const AUDIO_FILE_ACCEPT = [
  ...QUESTION_AUDIO_CONFIG.GDRIVE_ALLOWED_MIMES,
  ...QUESTION_AUDIO_CONFIG.GDRIVE_ALLOWED_EXTENSIONS,
].join(',');

interface QuestionAudioFieldProps {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questionId: string;
  questionPrompt?: string;
  label?: string;
  value: string;
  srtValue?: string;
  cacheKeyValue?: string;
  enableTtsGenerator?: boolean;
  googleDriveDestinations?: readonly SelectableWebhookDestination[];
  onChange: (nextValue: string) => void;
  onSrtGenerated?: (next: GeneratedSrtPayload) => void;
  onSrtChange?: (nextSrt: string) => void;
  onSyncQuestionPrompt?: (nextPrompt: string) => void;
  error?: string;
  onBlur?: () => void;
}

export function QuestionAudioField({
  interviewId,
  locale = 'id-ID',
  questionId,
  questionPrompt = '',
  label = 'Audio Suara Pertanyaan (opsional, Google Drive / URL HTTPS)',
  value,
  srtValue = '',
  cacheKeyValue = '',
  enableTtsGenerator = true,
  googleDriveDestinations,
  onChange,
  onSrtGenerated,
  onSrtChange,
  onSyncQuestionPrompt,
  error,
  onBlur,
}: QuestionAudioFieldProps) {
  const [ttsOpenForId, setTtsOpenForId] = useState<string | null>(null);
  const [studioOpenForId, setStudioOpenForId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const localTrimInputRef = useRef<HTMLInputElement | null>(null);
  const closeStudioAfterUploadRef = useRef<() => void>(() => {});
  const ttsPanelId = `q-tts-panel-${questionId}`;
  const ttsOpen = enableTtsGenerator && ttsOpenForId === questionId;
  const studioOpen = studioOpenForId === questionId;

  const audio = useQuestionAudioField({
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
  });

  const driveUpload = useQuestionAudioDriveUpload({
    questionId,
    interviewId,
    currentAudioUrl: value,
    explicitDestinations: googleDriveDestinations,
    onUploadedShareUrl: (shareUrl) => {
      audio.applyVerifiedShareUrl(shareUrl);
      closeStudioAfterUploadRef.current();
    },
  });

  const recorder = useQuestionAudioRecorder({
    questionId,
    interviewId,
    onSendFileToDrive: (file) => driveUpload.uploadFile(file),
  });

  useEffect(() => {
    closeStudioAfterUploadRef.current = () => {
      setStudioOpenForId(null);
      recorder.dismissWorkbench();
    };
  }, [recorder]);

  function handleConfirmDriveReplace() {
    driveUpload.confirmReplaceWithDriveUpload();
    closeStudioAfterUploadRef.current();
  }

  function handleKeepExistingAndLeaveInDrive() {
    driveUpload.keepExistingAudioAndLeaveInDrive();
    closeStudioAfterUploadRef.current();
  }

  const studioShowingOutside =
    studioOpen ||
    recorder.stage === 'arming' ||
    recorder.stage === 'recording' ||
    recorder.stage === 'analyzing' ||
    Boolean(recorder.snapshot);

  return (
    <Field data-invalid={Boolean(audio.displayedError)}>
      <div className="flex items-center gap-1.5">
        <FieldLabel htmlFor={`q-audio-${questionId}`}>{label}</FieldLabel>
        <Tooltip open={audio.driveTipOpen} onOpenChange={audio.setDriveTipOpen}>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label="Info akses audio Google Drive"
                className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            }
          >
            <InfoIcon className="size-3.5" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs leading-snug">
            Jika memakai Google Drive, setel akses berbagi ke &ldquo;Siapa saja yang memiliki
            link&rdquo;.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input
          id={`q-audio-${questionId}`}
          type="url"
          placeholder="Contoh: https://drive.google.com/file/d/.../view"
          value={value}
          aria-invalid={Boolean(audio.displayedError) || undefined}
          onPaste={audio.handleUrlPaste}
          onChange={(e) => audio.handleUrlChange(e.target.value)}
          onBlur={audio.handleUrlBlur}
          className="min-w-[12rem] flex-1"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept={AUDIO_FILE_ACCEPT}
          aria-label={`Pilih file audio Google Drive untuk ${questionId}`}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void driveUpload.uploadFile(file);
          }}
        />
        <input
          ref={localTrimInputRef}
          type="file"
          accept={AUDIO_FILE_ACCEPT}
          aria-label={`Pilih file audio lokal untuk dipotong pada ${questionId}`}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void recorder.loadLocalFileForTrim(file);
          }}
        />
        <ActionIconButton
          label={
            studioOpen
              ? 'Tutup Studio Audio'
              : recorder.isSessionArmed
                ? 'Buka Studio Perekam (izin sesi siap)'
                : 'Rekam atau Buka Studio Audio'
          }
          variant={studioOpen || recorder.stage === 'recording' ? 'secondary' : 'outline'}
          size="icon"
          aria-expanded={studioOpen}
          onClick={() =>
            setStudioOpenForId((prev) => (prev === questionId ? null : questionId))
          }
          className="shrink-0"
          icon={<MicIcon className="size-4" aria-hidden="true" />}
        />
        {enableTtsGenerator ? (
          <ActionIconButton
            label={ttsOpen ? 'Tutup generator audio Google TTS' : 'Buat audio lewat Google TTS'}
            variant={ttsOpen ? 'secondary' : 'outline'}
            size="icon"
            aria-expanded={ttsOpen}
            aria-controls={ttsPanelId}
            onClick={() => setTtsOpenForId((prev) => (prev === questionId ? null : questionId))}
            className="shrink-0"
            icon={<SpeechIcon className="size-4" aria-hidden="true" />}
          />
        ) : null}
        <ActionIconButton
          label={
            driveUpload.hasHealthyDrive
              ? 'Unggah file audio ke Google Drive'
              : 'Hubungkan Google Drive untuk unggah audio'
          }
          variant={
            driveUpload.isUploading || driveUpload.isConsentRequired ? 'secondary' : 'outline'
          }
          size="icon"
          disabled={driveUpload.isUploading}
          onClick={() => driveUpload.triggerUploadFlow(() => fileInputRef.current?.click())}
          className="shrink-0"
          icon={
            driveUpload.isUploading ? (
              <Spinner />
            ) : (
              <UploadIcon className="size-4" aria-hidden="true" />
            )
          }
        />
        {audio.isAudioVerified ? (
          <>
            <ActionIconButton
              label={
                audio.testingState === 'playing'
                  ? 'Hentikan uji audio'
                  : audio.testingState === 'loading'
                    ? 'Memuat audio…'
                    : 'Uji putar audio'
              }
              variant="outline"
              size="icon"
              disabled={audio.testingState === 'loading'}
              onClick={() => void audio.handleTestAudio()}
              className="shrink-0"
              icon={
                audio.testingState === 'loading' ? (
                  <Spinner />
                ) : audio.testingState === 'playing' ? (
                  <SquareIcon className="size-4" aria-hidden="true" />
                ) : (
                  <Volume2Icon className="size-4" aria-hidden="true" />
                )
              }
            />
            <ActionIconButton
              label={audio.generatingSrt ? 'Membuat SRT AI…' : 'Buat teks SRT AI dari audio'}
              variant="outline"
              size="icon"
              disabled={audio.generatingSrt}
              onClick={() => void audio.handleGenerateSrt()}
              className="shrink-0"
              icon={
                audio.generatingSrt ? (
                  <Spinner />
                ) : (
                  <SparklesIcon className="size-4" aria-hidden="true" />
                )
              }
            />
            <ActionIconButton
              label="Buka teks SRT"
              variant="outline"
              size="icon"
              onClick={() => audio.setSrtDialogOpen(true)}
              className="shrink-0"
              icon={<CaptionsIcon className="size-4" aria-hidden="true" />}
            />
            <ActionIconButton
              label="Pratinjau maskot dan bubble chat"
              variant="outline"
              size="icon"
              onClick={audio.openMascotPreview}
              className="shrink-0"
              icon={<EyeIcon className="size-4" aria-hidden="true" />}
            />
          </>
        ) : null}
      </div>
      {audio.testingState === 'playing' ? (
        <div className="mt-1 rounded-lg bg-[oklch(0.145_0.015_260)] px-3 py-2">
          <AudioWaveform levels={audio.levels} className="h-9" />
        </div>
      ) : null}
      <FieldError errors={audio.displayedError ? [{ message: audio.displayedError }] : undefined} />
      {audio.isAudioVerifying ? (
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Spinner className="size-3" />
          Memverifikasi kesiapan putar audio…
        </p>
      ) : audio.activeStatus ? (
        <p
          className={
            audio.activeStatus.isError
              ? 'text-xs font-medium text-destructive'
              : 'text-xs text-muted-foreground'
          }
        >
          {audio.activeStatus.message}
        </p>
      ) : null}

      {driveUpload.uploadedSummary && !driveUpload.isUploading && audio.activeStatus === null ? (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">
          {driveUpload.uploadedSummary.keptExistingUrl
            ? `File baru disimpan ke folder Google Drive "${driveUpload.uploadedSummary.folderName}" (tautan lama dipertahankan).`
            : `Tersimpan ke folder Google Drive "${driveUpload.uploadedSummary.folderName}".`}
        </p>
      ) : null}

      {!studioShowingOutside ? (
        <QuestionAudioDriveStatusStrip
          isUploading={driveUpload.isUploading}
          isConsentRequired={driveUpload.isConsentRequired}
          hasError={driveUpload.hasError}
          isReconnect={Boolean(driveUpload.reconnectCandidate)}
          statusMessage={driveUpload.statusMessage}
          pendingFilename={driveUpload.pendingFilename}
          fallbackConsentUrl={driveUpload.fallbackConsentUrl}
          onOpenConsent={driveUpload.openGoogleDriveConsent}
          onCancelUpload={driveUpload.cancelUpload}
          onDismiss={driveUpload.dismissStatus}
        />
      ) : null}

      <QuestionAudioStudioTopper
        open={studioOpen}
        onOpenChange={(nextOpen) => {
          setStudioOpenForId(nextOpen ? questionId : null);
          if (!nextOpen && recorder.stage !== 'arming' && recorder.stage !== 'recording') {
            recorder.dismissWorkbench();
          }
        }}
        sourceMode={recorder.sourceMode}
        stage={recorder.stage}
        isPaused={recorder.isPaused}
        elapsedMs={recorder.elapsedMs}
        levels={recorder.levels}
        isSessionArmed={recorder.isSessionArmed}
        isSourceSupported={recorder.isSourceSupported}
        errorMessage={recorder.errorMessage}
        snapshot={recorder.snapshot}
        viewport={recorder.viewport}
        cursorSec={recorder.cursorSec}
        keptDurationSec={recorder.keptDurationSec}
        estimatedBytes={recorder.estimatedBytes}
        vadEngine={recorder.vadEngine}
        vadMode={recorder.vadMode}
        exportFormat={recorder.exportFormat}
        bitrateKbps={recorder.bitrateKbps}
        channelCount={recorder.channelCount}
        gainScale={recorder.gainScale}
        normalizeLoudness={recorder.normalizeLoudness}
        soundCuesEnabled={recorder.soundCuesEnabled}
        previewPlaying={recorder.previewPlaying}
        previewProgressSec={recorder.previewProgressSec}
        historyItems={recorder.historyItems}
        driveControls={{
          isUploading: driveUpload.isUploading,
          isConsentRequired: driveUpload.isConsentRequired,
          hasError: driveUpload.hasError,
          isReconnect: Boolean(driveUpload.reconnectCandidate),
          hasHealthyDrive: driveUpload.hasHealthyDrive,
          statusMessage: driveUpload.statusMessage,
          pendingFilename: driveUpload.pendingFilename,
          fallbackConsentUrl: driveUpload.fallbackConsentUrl,
          onOpenConsent: driveUpload.openGoogleDriveConsent,
          onCancelUpload: driveUpload.cancelUpload,
          onDismissStatus: driveUpload.dismissStatus,
        }}
        onSelectSourceMode={recorder.setSourceMode}
        onArmSource={() => void recorder.armCurrentSource()}
        onStartRecording={() => void recorder.startRecording()}
        onPauseRecording={recorder.pauseRecording}
        onResumeRecording={recorder.resumeRecording}
        onStopRecording={() => void recorder.stopRecordingAndProcess()}
        onCancelRecording={recorder.cancelRecording}
        onReleaseSessionPermission={recorder.releaseSessionPermission}
        onPickLocalFileForTrim={() => localTrimInputRef.current?.click()}
        onSelectRegion={recorder.selectRegion}
        onUpdateRegionEdge={recorder.updateRegionEdge}
        onSeekAndPlay={recorder.seekAndPlay}
        onSetTrimBounds={recorder.setTrimBounds}
        onRerunAutoCut={(engine, mode) => void recorder.rerunAutoCut(engine, mode)}
        onSplitAtCursor={recorder.splitAtCursor}
        onRemoveActiveRegion={recorder.removeActiveRegion}
        onCutMiddleRange={recorder.cutMiddleRange}
        onResetOriginal={recorder.resetToOriginalTrack}
        onZoomAtRatio={recorder.zoomAtRatio}
        onPanToRatio={recorder.panToRatio}
        onResetZoom={recorder.resetZoom}
        onSelectExportFormat={recorder.setExportFormat}
        onChangeBitrateKbps={recorder.setBitrateKbps}
        onChangeChannelCount={recorder.setChannelCount}
        onChangeGainScale={recorder.setGainScale}
        onToggleNormalizeLoudness={recorder.setNormalizeLoudness}
        onToggleSoundCues={recorder.setSoundCuesEnabled}
        onLoadHistoryTake={(id) => void recorder.loadHistoryTake(id)}
        onTogglePinHistoryTake={(id) => void recorder.togglePinHistoryTake(id)}
        onDeleteHistoryTake={(id) => void recorder.deleteHistoryTake(id)}
        onTogglePreview={recorder.togglePreviewPlayback}
        onDownload={(fmt) => void recorder.exportForDownload(fmt)}
        onSendToDrive={() => void recorder.sendPreparedToDrive()}
        onDismissStudio={() => {
          setStudioOpenForId(null);
          recorder.dismissWorkbench();
        }}
      />

      {ttsOpen ? (
        <QuestionAudioTtsPanel
          panelId={ttsPanelId}
          questionId={questionId}
          questionPrompt={questionPrompt}
          isRecordingActive={recorder.stage === 'recording' || recorder.stage === 'arming'}
          studioOpen={studioOpen}
          onOpenStudioTopper={() => setStudioOpenForId(questionId)}
          driveControls={{
            hasHealthyDrive: driveUpload.hasHealthyDrive,
            isUploading: driveUpload.isUploading,
            isReconnect: Boolean(driveUpload.reconnectCandidate),
            healthyDriveDestinations: driveUpload.healthyDriveDestinations,
            resolvedDriveId: driveUpload.resolvedDriveId,
            onSelectDriveId: driveUpload.setSelectedDriveId,
            onTriggerFilePicker: () => fileInputRef.current?.click(),
            onDropAudioFile: (file) => void driveUpload.uploadFile(file),
            onOpenConsent: driveUpload.openGoogleDriveConsent,
          }}
          onClose={() => setTtsOpenForId(null)}
        />
      ) : null}

      <QuestionAudioFieldDialogs
        questionId={questionId}
        questionPrompt={questionPrompt}
        trimmedUrl={audio.trimmed}
        srtValue={srtValue}
        cacheKeyValue={cacheKeyValue}
        isAudioVerified={audio.isAudioVerified}
        previewOpen={audio.previewOpen}
        setPreviewOpen={audio.setPreviewOpen}
        srtDialogOpen={audio.srtDialogOpen}
        setSrtDialogOpen={audio.setSrtDialogOpen}
        plainTranscript={audio.plainTranscript}
        srtCuesCount={audio.srtCuesCount}
        generatingSrt={audio.generatingSrt}
        onGenerateSrt={() => void audio.handleGenerateSrt()}
        onSrtChange={onSrtChange}
        pendingReplaceDecision={driveUpload.pendingReplaceDecision}
        onConfirmDriveReplace={handleConfirmDriveReplace}
        onKeepExistingAndLeaveInDrive={handleKeepExistingAndLeaveInDrive}
        srtPromptOpen={audio.srtPromptOpen}
        setSrtPromptOpen={audio.setSrtPromptOpen}
        pendingTranscriptSync={audio.pendingTranscriptSync}
        onConfirmTranscriptSync={audio.confirmTranscriptSync}
        onDismissTranscriptSync={audio.dismissTranscriptSync}
      />
    </Field>
  );
}
