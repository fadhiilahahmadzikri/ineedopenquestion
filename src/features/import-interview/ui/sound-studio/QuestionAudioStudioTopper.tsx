'use client';

import { useState } from 'react';
import {
  CloudUploadIcon,
  DownloadIcon,
  PlayIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';
import type {
  QuestionAudioCaptureSourceMode,
  QuestionAudioExportFormat,
  QuestionAudioVadEngineId,
  QuestionAudioVadMode,
} from '@/shared/config';
import type { AudioViewportWindow } from '@/shared/lib/voice';
import { Button } from '@/shared/ui/button';
import { GranularProcessingIndicator } from '@/shared/ui/granular-indicator';
import { Topper, TopperBody, TopperContent, TopperHeader, TopperTitle } from '@/shared/ui/topper';
import type { PreprocessedAudioSnapshot } from '../../model/question-audio-preprocess.service';
import type { SoundStudioHistoryItem } from '../../model/sound-studio-history';
import type { QuestionRecorderStage } from '../../model/use-question-audio-recorder';
import { QuestionAudioDriveStatusStrip } from '../QuestionAudioDriveStatusStrip';
import { QuestionAudioAdvancedTopper } from './QuestionAudioAdvancedTopper';
import { QuestionAudioCaptureSelectionSheet } from './QuestionAudioCaptureSelectionSheet';
import { QuestionAudioRecordingTopperBar } from './QuestionAudioRecordingTopperBar';
import { SoundStudioWaveformStage } from './SoundStudioWaveformStage';

interface DriveStripControls {
  isUploading: boolean;
  isConsentRequired: boolean;
  hasError: boolean;
  isReconnect: boolean;
  hasHealthyDrive: boolean;
  statusMessage: string | null;
  pendingFilename: string | null;
  fallbackConsentUrl: string | null;
  onOpenConsent: () => void;
  onCancelUpload: () => void;
  onDismissStatus: () => void;
}

export interface QuestionAudioStudioTopperProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceMode: QuestionAudioCaptureSourceMode;
  stage: QuestionRecorderStage;
  isPaused: boolean;
  elapsedMs: number;
  levels: number[];
  isSessionArmed: boolean;
  isSourceSupported: boolean;
  errorMessage: string | null;
  snapshot: PreprocessedAudioSnapshot | null;
  viewport: AudioViewportWindow;
  cursorSec: number;
  keptDurationSec: number;
  estimatedBytes: number;
  vadEngine: QuestionAudioVadEngineId;
  vadMode: QuestionAudioVadMode;
  exportFormat: QuestionAudioExportFormat;
  bitrateKbps: number;
  channelCount: 1 | 2;
  gainScale: number;
  normalizeLoudness: boolean;
  soundCuesEnabled: boolean;
  previewPlaying: boolean;
  previewProgressSec: number;
  historyItems: readonly SoundStudioHistoryItem[];
  driveControls: DriveStripControls;
  onSelectSourceMode: (mode: QuestionAudioCaptureSourceMode) => void;
  onArmSource: () => void;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
  onCancelRecording: () => void;
  onReleaseSessionPermission: () => void;
  onPickLocalFileForTrim: () => void;
  onSelectRegion: (regionId: string) => void;
  onUpdateRegionEdge: (regionId: string, edge: 'start' | 'end', nextSec: number) => void;
  onSeekAndPlay: (timeSec: number) => void;
  onSetTrimBounds: (startSec: number, endSec: number) => void;
  onRerunAutoCut: (engine?: QuestionAudioVadEngineId, mode?: QuestionAudioVadMode) => void;
  onSplitAtCursor: () => void;
  onRemoveActiveRegion: () => void;
  onCutMiddleRange: (startSec: number, endSec: number) => void;
  onResetOriginal: () => void;
  onZoomAtRatio: (zoomMultiplier: number, anchorRatioX: number) => void;
  onPanToRatio: (centerRatio: number) => void;
  onResetZoom: () => void;
  onSelectExportFormat: (fmt: QuestionAudioExportFormat) => void;
  onChangeBitrateKbps: (kbps: number) => void;
  onChangeChannelCount: (count: 1 | 2) => void;
  onChangeGainScale: (gain: number) => void;
  onToggleNormalizeLoudness: (next: boolean) => void;
  onToggleSoundCues: (next: boolean) => void;
  onLoadHistoryTake: (id: string) => void;
  onTogglePinHistoryTake: (id: string) => void;
  onDeleteHistoryTake: (id: string) => void;
  onTogglePreview: () => void;
  onDownload: (fmt?: QuestionAudioExportFormat) => void;
  onSendToDrive: () => void;
  onDismissStudio: () => void;
}

/**
 * Minimalist borderless ambient Topper orchestrating capture source selection,
 * non-blocking live capture alongside TTS iframe, clean spectrum trimming,
 * and stacked Pengaturan Lanjutan drawer.
 */
export function QuestionAudioStudioTopper({
  open,
  onOpenChange,
  sourceMode,
  stage,
  isPaused,
  elapsedMs,
  levels,
  isSessionArmed,
  isSourceSupported,
  errorMessage,
  snapshot,
  viewport,
  cursorSec,
  keptDurationSec,
  estimatedBytes,
  vadEngine,
  vadMode,
  exportFormat,
  bitrateKbps,
  channelCount,
  gainScale,
  normalizeLoudness,
  soundCuesEnabled,
  previewPlaying,
  previewProgressSec,
  historyItems,
  driveControls,
  onSelectSourceMode,
  onArmSource,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onCancelRecording,
  onReleaseSessionPermission,
  onPickLocalFileForTrim,
  onSelectRegion,
  onUpdateRegionEdge,
  onSeekAndPlay,
  onSetTrimBounds,
  onRerunAutoCut,
  onSplitAtCursor,
  onRemoveActiveRegion,
  onCutMiddleRange,
  onResetOriginal,
  onZoomAtRatio,
  onPanToRatio,
  onResetZoom,
  onSelectExportFormat,
  onChangeBitrateKbps,
  onChangeChannelCount,
  onChangeGainScale,
  onToggleNormalizeLoudness,
  onToggleSoundCues,
  onLoadHistoryTake,
  onTogglePinHistoryTake,
  onDeleteHistoryTake,
  onTogglePreview,
  onDownload,
  onSendToDrive,
  onDismissStudio,
}: QuestionAudioStudioTopperProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const isArmingOrRecording = stage === 'arming' || stage === 'recording';
  const isAnalyzing = stage === 'analyzing';
  const isExporting = stage === 'exporting';
  const isBusy = isArmingOrRecording || isAnalyzing || isExporting;
  const shouldBeOpen = open || isArmingOrRecording || isAnalyzing || Boolean(snapshot);

  const handleRootOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (isArmingOrRecording) return;
      setAdvancedOpen(false);
      if (snapshot) onDismissStudio();
      onOpenChange(false);
    } else {
      onOpenChange(true);
    }
  };

  return (
    <>
      <Topper
        open={shouldBeOpen}
        onOpenChange={handleRootOpenChange}
        modal={!isArmingOrRecording}
        disablePointerDismissal={isArmingOrRecording}
        showSwipeHandle={!isArmingOrRecording}
        stacked
      >
        <TopperContent
          className={
            isArmingOrRecording
              ? 'max-w-xl border-0 bg-transparent p-1.5 shadow-none'
              : 'max-w-2xl border-0'
          }
        >
          {isArmingOrRecording ? (
            <QuestionAudioRecordingTopperBar
              sourceMode={sourceMode}
              isArming={stage === 'arming'}
              isPaused={isPaused}
              elapsedMs={elapsedMs}
              levels={levels}
              onPause={onPauseRecording}
              onResume={onResumeRecording}
              onStopAndProcess={onStopRecording}
              onCancel={onCancelRecording}
            />
          ) : (
            <div
              className="flex flex-col"
              style={
                snapshot || isAnalyzing
                  ? {
                      backgroundImage:
                        'radial-gradient(64% 120% at 100% 0%, rgba(56, 189, 248, 0.08) 0%, rgba(16, 185, 129, 0.04) 48%, transparent 80%)',
                    }
                  : undefined
              }
            >
              <TopperHeader className="flex flex-row items-center justify-between gap-3 pb-2">
                <div className="min-w-0 flex items-center gap-2.5">
                  <TopperTitle className="text-sm font-semibold text-foreground">
                    {snapshot || isAnalyzing ? 'Studio Audio' : 'Sumber & Perekam Audio'}
                  </TopperTitle>
                  {snapshot ? (
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {keptDurationSec.toFixed(2)}d
                    </span>
                  ) : null}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Tutup Studio Audio"
                  onClick={() => handleRootOpenChange(false)}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </TopperHeader>

              <TopperBody className="space-y-3 pt-1 pb-3.5">
                {isAnalyzing ? (
                  <div className="py-3">
                    <GranularProcessingIndicator
                      variant="emerald-aurora"
                      matrixShape="round"
                      shelter="none"
                      surfaceTone="adaptive"
                      size="sm"
                      messages="Memindai ucapan & merapikan otomatis via Silero VAD..."
                      ariaLabel="Memindai ucapan & merapikan otomatis via Silero VAD..."
                    />
                  </div>
                ) : snapshot ? (
                  <>
                    <SoundStudioWaveformStage
                      track={snapshot.workingTrack}
                      regions={snapshot.regions}
                      activeRegionId={snapshot.activeRegionId}
                      viewport={viewport}
                      cursorSec={cursorSec}
                      previewPlaying={previewPlaying}
                      previewProgressSec={previewProgressSec}
                      disabled={isBusy}
                      onSelectRegion={onSelectRegion}
                      onChangeRegionEdge={onUpdateRegionEdge}
                      onSeekAndPlay={onSeekAndPlay}
                      onZoomAtRatio={onZoomAtRatio}
                      onPanToRatio={onPanToRatio}
                    />

                    {isExporting ? (
                      <GranularProcessingIndicator
                        variant="emerald-aurora"
                        matrixShape="round"
                        shelter="none"
                        surfaceTone="adaptive"
                        size="sm"
                        messages="Menyiapkan berkas audio..."
                        ariaLabel="Menyiapkan berkas audio..."
                      />
                    ) : null}

                    {errorMessage ? (
                      <p role="alert" className="text-xs leading-relaxed text-destructive">
                        {errorMessage}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={isBusy}
                          onClick={onTogglePreview}
                          className="border-border/50 max-md:h-11 max-md:px-3"
                        >
                          {previewPlaying ? (
                            <SquareIcon data-icon="inline-start" aria-hidden="true" />
                          ) : (
                            <PlayIcon data-icon="inline-start" aria-hidden="true" />
                          )}
                          <span>{previewPlaying ? 'Hentikan' : 'Putar'}</span>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isBusy}
                          onClick={() => setAdvancedOpen(true)}
                          className="max-md:h-11 max-md:px-3"
                        >
                          <SlidersHorizontalIcon data-icon="inline-start" aria-hidden="true" />
                          <span>Pengaturan Lanjutan</span>
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isBusy}
                          onClick={() => onDownload()}
                          className="max-md:h-11 max-md:px-3"
                        >
                          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                          <span>Unduh {exportFormat.toUpperCase()}</span>
                        </Button>

                        <Button
                          type="button"
                          variant="default"
                          size="xs"
                          disabled={isBusy || driveControls.isUploading}
                          onClick={onSendToDrive}
                          className="max-md:h-11 max-md:px-3"
                        >
                          <CloudUploadIcon data-icon="inline-start" aria-hidden="true" />
                          <span>
                            {driveControls.hasHealthyDrive
                              ? 'Kirim ke Google Drive'
                              : 'Hubungkan & Kirim ke Google Drive'}
                          </span>
                        </Button>
                      </div>
                    </div>

                    <QuestionAudioDriveStatusStrip
                      isUploading={driveControls.isUploading}
                      isConsentRequired={driveControls.isConsentRequired}
                      hasError={driveControls.hasError}
                      isReconnect={driveControls.isReconnect}
                      statusMessage={driveControls.statusMessage}
                      pendingFilename={driveControls.pendingFilename}
                      fallbackConsentUrl={driveControls.fallbackConsentUrl}
                      onOpenConsent={driveControls.onOpenConsent}
                      onCancelUpload={driveControls.onCancelUpload}
                      onDismiss={driveControls.onDismissStatus}
                    />
                  </>
                ) : (
                  <QuestionAudioCaptureSelectionSheet
                    sourceMode={sourceMode}
                    isSessionArmed={isSessionArmed}
                    isSourceSupported={isSourceSupported}
                    isBusy={isBusy}
                    errorMessage={errorMessage}
                    onSelectSourceMode={onSelectSourceMode}
                    onArmSource={onArmSource}
                    onStartRecording={onStartRecording}
                    onReleaseSessionPermission={onReleaseSessionPermission}
                    onPickLocalFileForTrim={onPickLocalFileForTrim}
                    hasPreviousTakes={historyItems.length > 0}
                    onOpenHistoryOrAdvanced={() => setAdvancedOpen(true)}
                  />
                )}
              </TopperBody>
            </div>
          )}
        </TopperContent>
      </Topper>

      <QuestionAudioAdvancedTopper
        open={advancedOpen}
        onOpenChange={setAdvancedOpen}
        snapshot={snapshot}
        vadEngine={vadEngine}
        vadMode={vadMode}
        exportFormat={exportFormat}
        bitrateKbps={bitrateKbps}
        channelCount={channelCount}
        gainScale={gainScale}
        normalizeLoudness={normalizeLoudness}
        soundCuesEnabled={soundCuesEnabled}
        estimatedBytes={estimatedBytes}
        zoomFactor={viewport.zoom}
        isBusy={isBusy}
        historyItems={historyItems}
        onRerunAutoCut={onRerunAutoCut}
        onSetTrimBounds={onSetTrimBounds}
        onSplitAtCursor={onSplitAtCursor}
        onRemoveActiveRegion={onRemoveActiveRegion}
        onCutMiddleRange={onCutMiddleRange}
        onResetOriginal={onResetOriginal}
        onResetZoom={onResetZoom}
        onSelectExportFormat={onSelectExportFormat}
        onChangeBitrateKbps={onChangeBitrateKbps}
        onChangeChannelCount={onChangeChannelCount}
        onChangeGainScale={onChangeGainScale}
        onToggleNormalizeLoudness={onToggleNormalizeLoudness}
        onToggleSoundCues={onToggleSoundCues}
        onLoadHistoryTake={onLoadHistoryTake}
        onTogglePinHistoryTake={onTogglePinHistoryTake}
        onDeleteHistoryTake={onDeleteHistoryTake}
      />
    </>
  );
}
