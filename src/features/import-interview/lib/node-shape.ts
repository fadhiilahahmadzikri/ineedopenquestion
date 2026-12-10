import type { FlowchartNodeShape } from '@/entities/interview';

export type FlowchartDiagramPaletteKind = 'start_flow' | 'end_flow' | 'process_rect';

export interface FlowchartNodeShapeDescriptor {
  shape: FlowchartNodeShape;
  topologyName: string;
  roleDescription: string;
}

/**
 * Open-closed topology registry for flowchart node shapes (SSOT).
 * Keeps Start/End Terminators and rectangular Process nodes distinct while allowing
 * future Decision (Diamond / Belah Ketupat) shapes without changing workflow state.
 */
const FLOWCHART_NODE_SHAPE_META: Record<
  FlowchartNodeShape,
  FlowchartNodeShapeDescriptor
> = {
  pill: {
    shape: 'pill',
    topologyName: 'Terminator',
    roleDescription: 'Titik mulai & selesai alur',
  },
  rectangle: {
    shape: 'rectangle',
    topologyName: 'Proses (Persegi Panjang)',
    roleDescription: 'Node pertanyaan standar',
  },
  diamond: {
    shape: 'diamond',
    topologyName: 'Keputusan (Belah Ketupat)',
    roleDescription: 'Percabangan pilihan Ya/Tidak',
  },
};

export function getFlowchartNodeShapeDescriptor(
  shape: FlowchartNodeShape,
): FlowchartNodeShapeDescriptor {
  return FLOWCHART_NODE_SHAPE_META[shape];
}

export interface FlowchartDiagramPaletteItem {
  kind: FlowchartDiagramPaletteKind;
  label: string;
  subtitle: string;
  shape: FlowchartNodeShape;
}

export const FLOWCHART_DIAGRAM_PALETTE_ITEMS: readonly FlowchartDiagramPaletteItem[] = [
  {
    kind: 'start_flow',
    label: 'Start Flow',
    subtitle: 'Terminator Mulai',
    shape: 'pill',
  },
  {
    kind: 'end_flow',
    label: 'End Flow',
    subtitle: 'Terminator Selesai',
    shape: 'pill',
  },
  {
    kind: 'process_rect',
    label: 'Proses (Persegi Panjang)',
    subtitle: 'Tambah node pertanyaan',
    shape: 'rectangle',
  },
];

export const FLOWCHART_PALETTE_DRAG_MIME = 'application/x-oq-diagram-kind';

export function resolveEffectiveNodeShape(
  explicitShape?: FlowchartNodeShape,
): FlowchartNodeShape {
  return explicitShape ?? 'rectangle';
}
