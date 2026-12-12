'use client';

import {
  useCallback,
  useMemo,
  useRef,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent,
} from 'react';
import { SOUND_STUDIO_LIMITS } from '@/shared/config';
import {
  computeShadedGapIntervals,
  normalizedXToTime,
  sampleTrackWindowEnvelope,
  timeToNormalizedX,
  type AudioKeepRegion,
  type AudioViewportWindow,
  type PcmAudioTrack,
} from '@/shared/lib/voice';

interface SoundStudioWaveformStageProps {
  track: PcmAudioTrack;
  regions: readonly AudioKeepRegion[];
  activeRegionId: string;
  viewport: AudioViewportWindow;
  cursorSec: number;
  previewPlaying: boolean;
  previewProgressSec: number;
  disabled?: boolean;
  onSelectRegion: (regionId: string) => void;
  onChangeRegionEdge: (regionId: string, edge: 'start' | 'end', nextSec: number) => void;
  onSeekAndPlay: (timeSec: number) => void;
  onZoomAtRatio: (zoomMultiplier: number, anchorRatioX: number) => void;
  onPanToRatio: (centerRatio: number) => void;
}

type DragEdgeMode = 'start' | 'end' | null;

/**
 * Minimalist borderless ambient waveform canvas preserving full color spectrum fidelity
 * with wheel-zoom, pan rail (when zoomed), shaded silence cuts, and direct drag/seek.
 */
export function SoundStudioWaveformStage({
  track,
  regions,
  activeRegionId,
  viewport,
  cursorSec,
  previewPlaying,
  previewProgressSec,
  disabled = false,
  onSelectRegion,
  onChangeRegionEdge,
  onSeekAndPlay,
  onZoomAtRatio,
  onPanToRatio,
}: SoundStudioWaveformStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragModeRef = useRef<DragEdgeMode>(null);
  const dragRegionIdRef = useRef<string>(activeRegionId);
  const dragMovedRef = useRef(false);

  const durationSec = Math.max(0.01, track.durationSec);
  const zoomedIn = viewport.zoom > 1.05;

  const peaks = useMemo(
    () =>
      sampleTrackWindowEnvelope(
        track.channels,
        durationSec,
        viewport.viewStartSec,
        viewport.viewEndSec,
        72,
      ),
    [durationSec, track.channels, viewport.viewEndSec, viewport.viewStartSec],
  );

  const shadedGaps = useMemo(
    () => computeShadedGapIntervals(regions, viewport.viewStartSec, viewport.viewEndSec),
    [regions, viewport.viewEndSec, viewport.viewStartSec],
  );

  const activeRegion = useMemo(
    () => regions.find((r) => r.id === activeRegionId) ?? regions[0],
    [activeRegionId, regions],
  );

  const ratioToTime = useCallback(
    (clientX: number): number => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return normalizedXToTime(ratio, viewport);
    },
    [viewport],
  );

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    if (disabled || Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const multiplier =
      e.deltaY < 0
        ? SOUND_STUDIO_LIMITS.ZOOM_STEP_MULTIPLIER
        : 1 / SOUND_STUDIO_LIMITS.ZOOM_STEP_MULTIPLIER;
    onZoomAtRatio(multiplier, ratio);
  }

  function startEdgeDrag(
    edge: 'start' | 'end',
    regionId: string,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (disabled) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectRegion(regionId);
    dragModeRef.current = edge;
    dragRegionIdRef.current = regionId;
    dragMovedRef.current = false;
    try {
      stageRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event fallback.
    }
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragModeRef.current || disabled) return;
    dragMovedRef.current = true;
    const nextSec = ratioToTime(e.clientX);
    onChangeRegionEdge(dragRegionIdRef.current, dragModeRef.current, nextSec);
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (dragModeRef.current) {
      dragModeRef.current = null;
      try {
        if (stageRef.current?.hasPointerCapture(e.pointerId)) {
          stageRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release fallback.
      }
      return;
    }
  }

  function handleStageClick(e: MouseEvent<HTMLDivElement>) {
    if (disabled || dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    const clickedSec = ratioToTime(e.clientX);
    const matching = regions.find((r) => clickedSec >= r.startSec && clickedSec <= r.endSec);
    if (matching) {
      onSelectRegion(matching.id);
      onSeekAndPlay(clickedSec);
      return;
    }
    if (activeRegion) {
      const dStart = Math.abs(clickedSec - activeRegion.startSec);
      const dEnd = Math.abs(clickedSec - activeRegion.endSec);
      onChangeRegionEdge(activeRegion.id, dStart <= dEnd ? 'start' : 'end', clickedSec);
    }
  }

  const cursorPct = timeToNormalizedX(cursorSec, viewport) * 100;
  const playOffsetTime = activeRegion
    ? activeRegion.startSec + previewProgressSec
    : previewProgressSec;
  const needlePct = previewPlaying ? timeToNormalizedX(playOffsetTime, viewport) * 100 : null;

  return (
    <div className="space-y-1.5">
      <div
        ref={stageRef}
        role="region"
        aria-label="Kanvas spektrum dan pemotongan audio"
        onWheel={handleWheel}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={handleStageClick}
        className="relative flex h-24 cursor-crosshair items-center gap-[2px] overflow-hidden rounded-xl bg-[oklch(0.135_0.012_260)] px-2.5 py-3 select-none"
        style={{
          backgroundImage:
            'radial-gradient(68% 145% at 100% 0%, rgba(56, 189, 248, 0.14) 0%, rgba(16, 185, 129, 0.08) 46%, transparent 82%)',
        }}
      >
        {peaks.map((peak, idx) => {
          const ratio = (idx + 0.5) / Math.max(1, peaks.length);
          const barSec = normalizedXToTime(ratio, viewport);
          const inKept = regions.some((r) => barSec >= r.startSec && barSec <= r.endSec);
          const mag = Math.max(Math.abs(peak.min), Math.abs(peak.max));
          const heightPct = Math.max(14, Math.min(100, Math.round(mag * 115)));
          return (
            <span
              key={idx}
              aria-hidden="true"
              className="relative z-10 min-w-[2px] flex-1 rounded-full transition-opacity"
              style={{
                height: `${heightPct}%`,
                backgroundImage: inKept
                  ? 'linear-gradient(180deg, #7dd3fc 0%, #34d399 62%, #0ea5e9 100%)'
                  : undefined,
                backgroundColor: inKept ? undefined : 'rgba(113, 113, 122, 0.42)',
                opacity: inKept ? 0.95 : 0.45,
              }}
            />
          );
        })}

        {shadedGaps.map((gap, idx) => {
          const leftPct = Math.max(0, timeToNormalizedX(gap.startSec, viewport) * 100);
          const rightPct = Math.min(100, timeToNormalizedX(gap.endSec, viewport) * 100);
          const widthPct = Math.max(0, rightPct - leftPct);
          if (widthPct <= 0) return null;
          return (
            <span
              key={`gap-${idx}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 z-20 bg-black/50"
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            />
          );
        })}

        {regions.map((region) => {
          const startPct = timeToNormalizedX(region.startSec, viewport) * 100;
          const endPct = timeToNormalizedX(region.endSec, viewport) * 100;
          return (
            <div key={region.id} className="pointer-events-none">
              {startPct >= 0 && startPct <= 100 ? (
                <button
                  type="button"
                  disabled={disabled}
                  onPointerDown={(e) => startEdgeDrag('start', region.id, e)}
                  aria-label={`Geser batas awal ${region.id}`}
                  className="pointer-events-auto absolute inset-y-1 z-30 w-2 -translate-x-1/2 cursor-ew-resize rounded-full bg-white/70 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{ left: `${startPct}%` }}
                />
              ) : null}
              {endPct >= 0 && endPct <= 100 ? (
                <button
                  type="button"
                  disabled={disabled}
                  onPointerDown={(e) => startEdgeDrag('end', region.id, e)}
                  aria-label={`Geser batas akhir ${region.id}`}
                  className="pointer-events-auto absolute inset-y-1 z-30 w-2 -translate-x-1/2 cursor-ew-resize rounded-full bg-white/70 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{ left: `${endPct}%` }}
                />
              ) : null}
            </div>
          );
        })}

        {cursorPct >= 0 && cursorPct <= 100 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-30 w-px bg-white/45"
            style={{ left: `${cursorPct}%` }}
          />
        ) : null}

        {needlePct !== null && needlePct >= 0 && needlePct <= 100 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-40 w-0.5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)]"
            style={{ left: `${needlePct}%` }}
          />
        ) : null}
      </div>

      {zoomedIn ? (
        <div className="flex items-center gap-2 px-1">
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={Math.min(
              1,
              Math.max(0, (viewport.viewStartSec + viewport.viewEndSec) / (2 * durationSec)),
            )}
            onChange={(e) => onPanToRatio(Number(e.target.value))}
            aria-label="Geser posisi zoom waveform"
            className="h-1.5 flex-1 cursor-pointer accent-zinc-300"
          />
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
            {viewport.zoom.toFixed(1)}x
          </span>
        </div>
      ) : null}
    </div>
  );
}
