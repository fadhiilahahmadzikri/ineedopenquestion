'use client';

import { useMemo, useRef } from 'react';
import { SquareIcon } from 'lucide-react';
import { parseSrtCues } from '@/shared/lib/stt';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Button } from '@/shared/ui/button';
import { FloatingDrawer } from '@/shared/ui/floating-drawer';
import { buildGhostExternalBubble, RetroGhostMascot } from '@/shared/ui/retro-ghost';
import { Spinner } from '@/shared/ui/spinner';
import type { BuilderQuestion } from '../model/builder';
import { useFlowItMediaFrame } from '../model/flow-it-spectrum-context';
import type { FlowItState } from '../model/use-flowchart-flow-it';

interface FlowchartFlowItDrawerProps {
  flowItState: FlowItState;
  flowItNodeLabel: string;
  activeFlowQuestion: BuilderQuestion | null;
  onStopFlowIt: () => void;
}

function resolveFlowItStatusText(state: FlowItState): string {
  if (state.audioError) return state.audioError;
  switch (state.phase) {
    case 'loading_audio':
      return 'Memproses audio...';
    case 'playing_audio':
      return 'Memutar audio pertanyaan...';
    case 'holding':
      return 'Berpindah ke pertanyaan berikutnya...';
    case 'awaiting_branch':
      return 'Pilih salah satu.';
    case 'completed':
      return 'Simulasi alur selesai.';
    default:
      return '';
  }
}

function FlowItMascotStage({
  isPlayingAudio,
  activeQuestion,
}: {
  isPlayingAudio: boolean;
  activeQuestion: BuilderQuestion | null;
}) {
  const ghostAnchorRef = useRef<HTMLDivElement | null>(null);
  const { currentTimeSec, voiceLevel } = useFlowItMediaFrame();
  const srtRaw = activeQuestion?.promptAudioSrt ?? '';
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
      className="relative flex h-52 w-full items-end justify-center pb-1"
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
          size={{ mobile: 104, desktop: 112 }}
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
      className="mt-1 h-9"
    />
  );
}

/**
 * Top-right Flow It audio stage drawer displaying live mascot + SRT bubble clearance
 * above an unwrapped bare white spectrum bar.
 */
export function FlowchartFlowItDrawer({
  flowItState,
  flowItNodeLabel,
  activeFlowQuestion,
  onStopFlowIt,
}: FlowchartFlowItDrawerProps) {
  return (
    <FloatingDrawer
      open={flowItState.phase === 'loading_audio' || flowItState.phase === 'playing_audio'}
      onClose={onStopFlowIt}
      direction="top"
      anchor="top-right"
      contained
      showHandle
      showCloseButton={false}
      title={flowItNodeLabel}
      description={undefined}
      headerExtra={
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
      }
      className="w-72 sm:w-80"
      contentClassName="bg-[#060911] p-3 text-slate-100 ring-white/10"
    >
      <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-300">
        {flowItState.phase === 'loading_audio' ? (
          <Spinner className="size-3.5 shrink-0 text-sky-400" aria-hidden="true" />
        ) : null}
        <span className="truncate">{resolveFlowItStatusText(flowItState)}</span>
      </div>
      <FlowItMascotStage
        isPlayingAudio={flowItState.phase === 'playing_audio'}
        activeQuestion={activeFlowQuestion}
      />
      <FlowItBareSpectrum />
    </FloatingDrawer>
  );
}
