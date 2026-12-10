'use client';

import { createContext, useContext } from 'react';

export interface FlowItMediaFrame {
  bars: number[];
  currentTimeSec: number;
  voiceLevel: number;
}

export const EMPTY_FLOW_IT_MEDIA_FRAME: FlowItMediaFrame = {
  bars: [],
  currentTimeSec: 0,
  voiceLevel: 0,
};

/** Computes normalized [0, 1] mean vocal energy across active FFT bars for Mascot lip-sync. */
export function computeMeanAudioLevel(bars: readonly number[]): number {
  if (bars.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < bars.length; i += 1) {
    total += bars[i] ?? 0;
  }
  return Math.max(0, Math.min(1, total / bars.length));
}

const FlowItSpectrumContext = createContext<FlowItMediaFrame>(EMPTY_FLOW_IT_MEDIA_FRAME);

/**
 * Provides live 60Hz FFT audio levels, vocal energy, and audio playback cursor exclusively to active
 * node cards and Flow It status overlays without causing decoratedEdges/ReactFlow array thrashing.
 */
export const FlowItSpectrumProvider = FlowItSpectrumContext.Provider;

/** Reads live audio spectrum bars when Flow It playback is active. */
export function useFlowItSpectrum(): number[] {
  return useContext(FlowItSpectrumContext).bars;
}

/** Reads full Flow It audio frame (bars, playback clock, and voice energy) for Mascot + SRT stage. */
export function useFlowItMediaFrame(): FlowItMediaFrame {
  return useContext(FlowItSpectrumContext);
}
