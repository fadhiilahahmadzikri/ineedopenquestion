'use client';

import { useMemo, useRef } from 'react';
import { PauseIcon, PlayIcon, SquareIcon } from 'lucide-react';
import { parseSrtCues } from '@/shared/lib/stt';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Button } from '@/shared/ui/button';
import { FloatingDrawer } from '@/shared/ui/floating-drawer';
import { GranularProcessingIndicator } from '@/shared/ui/granular-indicator';
import { buildGhostExternalBubble, RetroGhostMascot } from '@/shared/ui/retro-ghost';
import type { BuilderQuestion } from '../model/builder';
import { useFlowItMediaFrame } from '../model/flow-it-spectrum-context';
import {
  isFlowItAudioPhase,
  isFlowItLoadingAudioPhase,
  isFlowItPlayingAudioPhase,
  type FlowItState,
} from '../model/flow-it-traversal';

interface FlowchartFlowItDrawerProps {
  flowItState: FlowItState;
  flowItNodeLabel: string;
  activeFlowQuestion: BuilderQuestion | null;
  onPauseFlowIt: () => void;
  onResumeFlowIt: () => void;
  onStopFlowIt: () => void;
}

function FlowItMascotStage({
  isPlayingAudio,
  isPostMediaBeat,
  activeQuestion,
}: {
  isPlayingAudio: boolean;
  isPostMediaBeat: boolean;
  activeQuestion: BuilderQuestion | null;
}) {
  const ghostAnchorRef = useRef<HTMLDivElement | null>(null);
  const { currentTimeSec, voiceLevel } = useFlowItMediaFrame();
  const srtRaw = isPostMediaBeat
    ? (activeQuestion?.promptMedia?.postMediaAudioSrt ?? '')
    : (activeQuestion?.promptAudioSrt ?? '');
  const cues = useMemo(() => parseSrtCues(srtRaw), [srtRaw]);
  const externalBubble = useMemo(
    () =>
      buildGhostExternalBubble({
        cues,
        currentTimeSec,
        fallbackText: activeQuestion?.prompt ?? '',
        isPlaying: isPlayingAudio,
      }),
    [activeQuestion?.prompt, cues, currentTimeSec, isPlayingAudio],
  );

  return (
    <div
      data-slot="flow-it-mascot-stage"
      className="relative flex h-48 w-full items-end justify-center pb-1"
    >
      <div
        ref={ghostAnchorRef}
        data-slot="flow-it-ghost-anchor"
        aria-hidden="true"
        className="pointer-events-none h-[84px] w-full"
      />
      <div className="pointer-events-none absolute inset-0">
        <RetroGhostMascot
          positioning="container"
          anchorRef={ghostAnchorRef}
          className="h-full w-full"
          confinement="strip"
          decoyEnabled={false}
          wanderEnabled={false}
          enableBubble
          externalBubble={externalBubble}
          voiceReactive={isPlayingAudio}
          voiceLevel={voiceLevel}
          fogColorHex="#060911"
          size={{ mobile: 100, desktop: 108 }}
          ariaLabel="Maskot pemutar pertanyaan Flow It"
        />
      </div>
    </div>
  );
}

function FlowItBareSpectrum() {
  const { bars } = useFlowItMediaFrame();
  return (
    <AudioWaveform
      data-slot="flow-it-top-spectrum"
      ariaLabel="Spektrum audio Flow It"
      levels={bars}
      colorVariant="white"
      className="h-9"
    />
  );
}

/**
 * Top-right edge-flush Flow It audio stage drawer displaying live mascot + SRT bubble
 * above a single compact bottom audio slot that morphs from GranularProcessingIndicator
 * (`loading_audio`) directly into the live white AudioWaveform (`playing_audio`).
 */
export function FlowchartFlowItDrawer({
  flowItState,
  flowItNodeLabel,
  activeFlowQuestion,
  onPauseFlowIt,
  onResumeFlowIt,
  onStopFlowIt,
}: FlowchartFlowItDrawerProps) {
  const isPaused = flowItState.phase === 'paused';
  const isPausedAudio = isPaused && isFlowItAudioPhase(flowItState.pausedFromPhase);
  const isAudioOpen = isFlowItAudioPhase(flowItState.phase) || isPausedAudio;
  const isLoadingAudio = isFlowItLoadingAudioPhase(flowItState.phase);
  const isPlayingAudio = isFlowItPlayingAudioPhase(flowItState.phase);
  const isPostMediaBeat =
    flowItState.phase === 'loading_post_media_audio' ||
    flowItState.phase === 'playing_post_media_audio' ||
    (isPaused &&
      (flowItState.pausedFromPhase === 'loading_post_media_audio' ||
        flowItState.pausedFromPhase === 'playing_post_media_audio'));

  return (
    <FloatingDrawer
      open={isAudioOpen}
      onClose={isPaused ? onStopFlowIt : onPauseFlowIt}
      direction="top"
      anchor="top-right"
      edgeStyle="flush"
      contained
      showHandle
      showCloseButton={false}
      title={isPostMediaBeat ? `${flowItNodeLabel} · Penutup Media` : flowItNodeLabel}
      description={undefined}
      headerExtra={
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={isPaused ? onResumeFlowIt : onPauseFlowIt}
            aria-label={isPaused ? 'Lanjutkan simulasi alur' : 'Jeda simulasi alur'}
            title={isPaused ? 'Lanjutkan simulasi' : 'Jeda simulasi'}
            className="text-sky-700 hover:bg-sky-500/15 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-200"
          >
            {isPaused ? (
              <PlayIcon className="size-3 fill-current" aria-hidden="true" />
            ) : (
              <PauseIcon className="size-3 fill-current" aria-hidden="true" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onStopFlowIt}
            aria-label="Hentikan simulasi alur"
            title="Hentikan simulasi"
            className="text-rose-700 hover:bg-rose-500/15 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-300"
          >
            <SquareIcon className="size-3 fill-current" aria-hidden="true" />
          </Button>
        </div>
      }
      className="w-72 sm:w-80"
      contentClassName="bg-[#060911] p-3 text-slate-100 ring-white/10"
    >
      <FlowItMascotStage
        isPlayingAudio={isPlayingAudio}
        isPostMediaBeat={isPostMediaBeat}
        activeQuestion={activeFlowQuestion}
      />

      <div
        data-slot="flow-it-audio-stage-slot"
        className="mt-1 flex min-h-9 w-full items-center justify-center overflow-hidden"
      >
        {isPaused ? (
          <div className="flex h-9 w-full items-center justify-center">
            <span className="text-xs font-medium text-slate-300">Simulasi dijeda</span>
          </div>
        ) : isLoadingAudio ? (
          <div className="flex h-9 w-full items-center justify-center animate-in fade-in-0 duration-200">
            <GranularProcessingIndicator
              variant="orbital-breath"
              shelter="none"
              size="sm"
              messages={flowItState.audioError ?? 'Memproses audio'}
              surfaceTone="dark"
              ariaLabel={flowItState.audioError ?? 'Memproses audio'}
            />
          </div>
        ) : (
          <div className="w-full animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
            <FlowItBareSpectrum />
          </div>
        )}
      </div>
    </FloatingDrawer>
  );
}
