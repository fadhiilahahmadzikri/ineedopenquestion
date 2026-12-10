import type { FlowchartEdgeColorKey, FlowchartEdgeColorsConfig } from '@/entities/interview';
import { normalizeNodeColorHex } from '../lib/node-color';

export const FLOWCHART_EDGE_COLORS = {
  start: '#64748b',
  next: '#3b82f6',
  positiveNext: '#10b981',
  negativeNext: '#f59e0b',
  disabled: '#475569',
} as const;

export const FLOWCHART_EDGE_COLOR_OPTIONS: ReadonlyArray<{
  key: FlowchartEdgeColorKey;
  label: string;
  description: string;
  defaultColor: string;
}> = [
  {
    key: 'start',
    label: 'Jalur Mulai',
    description: 'Panah dari node Mulai ke pertanyaan pertama',
    defaultColor: FLOWCHART_EDGE_COLORS.start,
  },
  {
    key: 'next',
    label: 'Pertanyaan Terbuka',
    description: 'Panah lanjutan pertanyaan suara biasa',
    defaultColor: FLOWCHART_EDGE_COLORS.next,
  },
  {
    key: 'positiveNext',
    label: 'Cabang Positif',
    description: 'Panah & pill pilihan pertama (mis. Ya)',
    defaultColor: FLOWCHART_EDGE_COLORS.positiveNext,
  },
  {
    key: 'negativeNext',
    label: 'Cabang Negatif',
    description: 'Panah & pill pilihan kedua (mis. Tidak)',
    defaultColor: FLOWCHART_EDGE_COLORS.negativeNext,
  },
  {
    key: 'disabled',
    label: 'Pertanyaan Nonaktif',
    description: 'Panah putus-putus pertanyaan nonaktif',
    defaultColor: FLOWCHART_EDGE_COLORS.disabled,
  },
];

export function resolveFlowchartEdgeColors(
  custom?: FlowchartEdgeColorsConfig,
): Record<FlowchartEdgeColorKey, string> {
  return {
    start: normalizeNodeColorHex(custom?.start) ?? FLOWCHART_EDGE_COLORS.start,
    next: normalizeNodeColorHex(custom?.next) ?? FLOWCHART_EDGE_COLORS.next,
    positiveNext:
      normalizeNodeColorHex(custom?.positiveNext) ?? FLOWCHART_EDGE_COLORS.positiveNext,
    negativeNext:
      normalizeNodeColorHex(custom?.negativeNext) ?? FLOWCHART_EDGE_COLORS.negativeNext,
    disabled: normalizeNodeColorHex(custom?.disabled) ?? FLOWCHART_EDGE_COLORS.disabled,
  };
}
