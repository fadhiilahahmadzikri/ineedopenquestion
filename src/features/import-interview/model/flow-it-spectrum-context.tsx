'use client';

import { createContext, useContext } from 'react';

const EMPTY_SPECTRUM: number[] = [];

const FlowItSpectrumContext = createContext<number[]>(EMPTY_SPECTRUM);

/**
 * Provides live 60Hz FFT audio bar levels exclusively to active node cards and
 * Flow It status overlays without causing decoratedEdges/ReactFlow array thrashing.
 */
export const FlowItSpectrumProvider = FlowItSpectrumContext.Provider;

/** Reads live audio spectrum bars when Flow It playback is active. */
export function useFlowItSpectrum(): number[] {
  return useContext(FlowItSpectrumContext);
}
