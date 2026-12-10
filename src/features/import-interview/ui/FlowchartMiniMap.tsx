'use client';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { MiniMap, useReactFlow } from '@xyflow/react';
import { MapIcon, XIcon } from 'lucide-react';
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

function resolveOverviewNodeColor(node: FlowchartNode): string {
  if (node.type === 'boundary') {
    return '#94a3b8';
  }
  return node.data.question.disabled ? '#334155' : '#64748b';
}

/**
 * Clean zoomed-out eagle-eye canvas overview map anchored above bottom-left canvas controls.
 * Preserves monochrome neutral palette and supports panning, wheel zoom, click-to-jump,
 * and clicking any diagram node to center the viewport immediately.
 */
export function FlowchartMiniMap({ onHide, onPaneContextMenu }: FlowchartMiniMapProps) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();

  return (
    <section
      aria-label="Peta kanvas navigasi flowchart"
      onContextMenu={onPaneContextMenu}
      style={{
        width: FLOWCHART_SIMULATION_CONFIG.MINIMAP_WIDTH_PX,
        height: FLOWCHART_SIMULATION_CONFIG.MINIMAP_HEIGHT_PX,
      }}
      className="oq-gta-minimap group/minimap relative overflow-hidden rounded-xl border border-border/80 bg-[#070c16]/95 shadow-[var(--shadow-clerk-dialog)]"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-1.5 py-1">
        <span className="inline-flex items-center gap-1 rounded-md bg-background/75 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-border/70">
          <MapIcon className="size-2.5" aria-hidden="true" />
          Peta Kanvas
        </span>
      </div>

      {onHide ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onHide();
          }}
          aria-label="Sembunyikan peta kanvas"
          title="Sembunyikan Peta Kanvas (M)"
          className="absolute top-1 right-1 z-20 inline-flex size-4 cursor-pointer items-center justify-center rounded bg-background/75 text-muted-foreground opacity-80 transition-opacity hover:bg-background hover:text-foreground group-hover/minimap:opacity-100"
        >
          <XIcon className="size-2.5" aria-hidden="true" />
        </button>
      ) : null}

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
        maskStrokeColor="rgba(148, 163, 184, 0.75)"
        maskStrokeWidth={1.25}
        nodeColor={resolveOverviewNodeColor}
        nodeStrokeColor="#0f172a"
        nodeBorderRadius={4}
        nodeStrokeWidth={1.25}
        ariaLabel="Peta keseluruhan kanvas flowchart"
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
