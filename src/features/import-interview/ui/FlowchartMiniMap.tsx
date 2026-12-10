'use client';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { MiniMap, useReactFlow } from '@xyflow/react';
import { CompassIcon, XIcon } from 'lucide-react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import {
  focusFlowchartNodeInViewport,
  resolveFlowchartViewportMotionMs,
} from '../model/flowchart-workspace-decorations';
import type { FlowchartEdge, FlowchartNode } from '../model/interview-flowchart';

interface FlowchartMiniMapProps {
  onHide?: () => void;
  onPaneContextMenu?: (event: ReactMouseEvent) => void;
}

function resolveRadarBlipColor(node: FlowchartNode): string {
  if (node.type === 'boundary') {
    return node.data.kind === 'start' ? '#10b981' : '#6366f1';
  }
  if (node.data.question.disabled) return '#475569';
  return (
    node.data.question.nodeColor ??
    (node.data.question.type === 'binary' ? '#f59e0b' : '#38bdf8')
  );
}

/**
 * GTA San Andreas inspired compact tactical radar minimap positioned directly above
 * bottom-left canvas zoom controls. Supports panning, wheel zoom, click-to-jump,
 * and clicking any diagram blip to focus the viewport immediately.
 */
export function FlowchartMiniMap({ onHide, onPaneContextMenu }: FlowchartMiniMapProps) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();

  return (
    <section
      aria-label="Minimap radar navigasi flowchart"
      onContextMenu={onPaneContextMenu}
      style={{
        width: FLOWCHART_SIMULATION_CONFIG.MINIMAP_WIDTH_PX,
        height: FLOWCHART_SIMULATION_CONFIG.MINIMAP_HEIGHT_PX,
      }}
      className="oq-gta-minimap group/minimap relative overflow-hidden rounded-lg border-2 border-white/25 bg-[#070c16]/95 shadow-[0_10px_28px_rgba(0,0,0,0.65)] ring-1 ring-black/70"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-1.5 py-1">
        <span className="inline-flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-widest text-emerald-300 ring-1 ring-emerald-400/35">
          <CompassIcon className="size-2.5 text-emerald-400" aria-hidden="true" />
          RADAR
        </span>
      </div>

      {onHide ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onHide();
          }}
          aria-label="Sembunyikan minimap radar"
          title="Sembunyikan Minimap (M)"
          className="absolute top-1 right-1 z-20 inline-flex size-4 cursor-pointer items-center justify-center rounded bg-black/70 text-slate-300 opacity-80 transition-opacity hover:bg-black/90 hover:text-white group-hover/minimap:opacity-100"
        >
          <XIcon className="size-2.5" aria-hidden="true" />
        </button>
      ) : null}

      <div
        aria-hidden="true"
        className="oq-gta-minimap-reticle pointer-events-none absolute inset-0 z-10"
      />

      <MiniMap<FlowchartNode>
        className="!static !m-0 !h-full !w-full !bg-transparent"
        style={{
          width: FLOWCHART_SIMULATION_CONFIG.MINIMAP_WIDTH_PX,
          height: FLOWCHART_SIMULATION_CONFIG.MINIMAP_HEIGHT_PX,
        }}
        pannable
        zoomable
        bgColor="transparent"
        maskColor="rgba(5, 9, 17, 0.72)"
        maskStrokeColor="rgba(16, 185, 129, 0.92)"
        maskStrokeWidth={1.5}
        nodeColor={resolveRadarBlipColor}
        nodeStrokeColor="#0f172a"
        nodeBorderRadius={4}
        nodeStrokeWidth={1.5}
        ariaLabel="Peta radar diagram flowchart"
        onClick={(_event, flowPosition) => {
          const currentZoom =
            typeof reactFlow.getZoom === 'function' ? reactFlow.getZoom() : 0.9;
          void reactFlow.setCenter?.(flowPosition.x, flowPosition.y, {
            zoom: Math.max(currentZoom, 0.8),
            duration: resolveFlowchartViewportMotionMs(
              FLOWCHART_SIMULATION_CONFIG.VIEWPORT_PAN_MS,
            ),
          });
        }}
        onNodeClick={(_event, node) => {
          focusFlowchartNodeInViewport(reactFlow, node.id);
        }}
      />
    </section>
  );
}
