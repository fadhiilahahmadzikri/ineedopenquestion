'use client';

import { type MouseEvent as ReactMouseEvent, memo, useMemo } from 'react';
import {
  MiniMap,
  type MiniMapNodeProps,
  getNodesBounds,
  useEdges,
  useNodes,
  useReactFlow,
  useViewport,
  useViewportStore,
} from '@xyflow/react';
import { XIcon } from 'lucide-react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import {
  buildFlowchartEdgePath,
  resolveFlowchartEdgeEndpoints,
} from '../lib/edge-path';
import {
  focusFlowchartNodeInViewport,
  resolveFlowchartViewportMotionMs,
} from '../model/flowchart-workspace-decorations';
import {
  FLOWCHART_EDGE_COLORS,
  type FlowchartEdge,
  type FlowchartNode,
} from '../model/interview-flowchart';
import { getFlowchartNodeDimensions } from '../model/interview-flowchart-mutations';

interface FlowchartMiniMapProps {
  onHide?: () => void;
  onPaneContextMenu?: (event: ReactMouseEvent) => void;
}

const MINIMAP_OFFSET_SCALE = 5;

function resolveOverviewNodeColor(node: FlowchartNode): string {
  if (node.type === 'boundary') {
    return '#1e293b';
  }
  return node.data.question.disabled ? '#0b1120' : '#111827';
}

function resolveOverviewNodeStrokeColor(node: FlowchartNode): string {
  if (node.type === 'boundary') {
    return '#64748b';
  }
  return node.data.question.disabled ? '#334155' : '#475569';
}

const OverviewMiniMapNode = memo(function OverviewMiniMapNode({
  id,
  x,
  y,
  width,
  height,
  color,
  strokeColor,
  strokeWidth,
  className,
  selected,
  onClick,
}: MiniMapNodeProps) {
  const isBoundary = className?.includes('oq-minimap-boundary') ?? false;
  const rx = isBoundary ? Math.min(height / 2, Math.max(4, height * 0.5)) : 10;
  const safeW = Math.max(width, 0);
  const safeH = Math.max(height, 0);
  const effectiveStroke = selected ? '#f8fafc' : (strokeColor ?? '#475569');
  const effectiveStrokeWidth = selected
    ? Math.max(3, (strokeWidth ?? 1.5) * 2)
    : (strokeWidth ?? 1.5);

  return (
    <g
      className={className ? `react-flow__minimap-node ${className}` : 'react-flow__minimap-node'}
      onClick={onClick ? (event) => onClick(event, id) : undefined}
    >
      <rect
        x={x}
        y={y}
        width={safeW}
        height={safeH}
        rx={rx}
        ry={rx}
        fill={color ?? '#111827'}
        stroke={effectiveStroke}
        strokeWidth={effectiveStrokeWidth}
      />
      {!isBoundary && safeW > 48 && safeH > 32 ? (
        <g opacity={0.44} pointerEvents="none">
          <rect
            x={x + 12}
            y={y + Math.max(10, safeH * 0.24)}
            width={Math.min(26, safeW * 0.14)}
            height={Math.min(18, safeH * 0.22)}
            rx={4}
            fill="#94a3b8"
          />
          <rect
            x={x + 48}
            y={y + Math.max(12, safeH * 0.26)}
            width={Math.max(20, safeW - 64)}
            height={Math.min(8, safeH * 0.12)}
            rx={3}
            fill="#e2e8f0"
          />
          <rect
            x={x + 48}
            y={y + Math.max(26, safeH * 0.48)}
            width={Math.max(16, (safeW - 64) * 0.68)}
            height={Math.min(6, safeH * 0.1)}
            rx={3}
            fill="#94a3b8"
          />
        </g>
      ) : null}
    </g>
  );
});

/**
 * High-fidelity zoomed-out eagle-eye canvas overview map anchored above bottom-left controls.
 * Mirrors real diagram geometry, directional arrows/arrowheads, and monochrome node silhouettes
 * without decorative text overlays.
 */
export function FlowchartMiniMap({ onHide, onPaneContextMenu }: FlowchartMiniMapProps) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();
  const nodes = useNodes<FlowchartNode>();
  const edges = useEdges<FlowchartEdge>();
  const viewport = useViewport();
  const flowWidth = useViewportStore((s) => s.width);
  const flowHeight = useViewportStore((s) => s.height);

  const widthPx = FLOWCHART_SIMULATION_CONFIG.MINIMAP_WIDTH_PX;
  const heightPx = FLOWCHART_SIMULATION_CONFIG.MINIMAP_HEIGHT_PX;

  const visibleNodes = useMemo(() => nodes.filter((node) => !node.hidden), [nodes]);
  const nodeMap = useMemo(
    () => new Map(visibleNodes.map((node) => [node.id, node] as const)),
    [visibleNodes],
  );

  const { viewBoxAttr, viewScale } = useMemo(() => {
    const zoom = viewport.zoom > 0 ? viewport.zoom : 1;
    const hasViewportDims = flowWidth > 0 && flowHeight > 0;
    const viewBB = {
      x: -viewport.x / zoom,
      y: -viewport.y / zoom,
      width: hasViewportDims ? flowWidth / zoom : 0,
      height: hasViewportDims ? flowHeight / zoom : 0,
    };

    const nodesBounds =
      visibleNodes.length > 0
        ? hasViewportDims
          ? getNodesBounds(
              visibleNodes.map((n) => ({
                ...n,
                width: n.measured?.width ?? n.width ?? 0,
                height: n.measured?.height ?? n.height ?? 0,
              })),
            )
          : getNodesBounds(
              visibleNodes.map((n) => ({
                ...n,
                ...getFlowchartNodeDimensions(n),
              })),
            )
        : null;

    const boundingRect = (() => {
      if (!nodesBounds && !hasViewportDims) {
        return { x: 0, y: 0, width: widthPx, height: heightPx };
      }
      if (!nodesBounds) return viewBB;
      if (!hasViewportDims) return nodesBounds;
      const minX = Math.min(nodesBounds.x, viewBB.x);
      const minY = Math.min(nodesBounds.y, viewBB.y);
      const maxX = Math.max(nodesBounds.x + nodesBounds.width, viewBB.x + viewBB.width);
      const maxY = Math.max(nodesBounds.y + nodesBounds.height, viewBB.y + viewBB.height);
      return {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      };
    })();

    const scale = Math.max(
      boundingRect.width / widthPx,
      boundingRect.height / heightPx,
      0.01,
    );
    const viewWidth = scale * widthPx;
    const viewHeight = scale * heightPx;
    const offset = MINIMAP_OFFSET_SCALE * scale;
    const vbX = boundingRect.x - (viewWidth - boundingRect.width) / 2 - offset;
    const vbY = boundingRect.y - (viewHeight - boundingRect.height) / 2 - offset;
    const vbW = viewWidth + offset * 2;
    const vbH = viewHeight + offset * 2;
    return {
      viewBoxAttr: `${vbX} ${vbY} ${vbW} ${vbH}`,
      viewScale: scale,
    };
  }, [flowHeight, flowWidth, heightPx, viewport.x, viewport.y, viewport.zoom, visibleNodes, widthPx]);

  const { markerColors, edgePaths } = useMemo(() => {
    const colorSet = new Set<string>();
    const paths: Array<{
      id: string;
      d: string;
      strokeColor: string;
      markerId: string;
      isDashed: boolean;
      dimmed: boolean;
    }> = [];

    for (const edge of edges) {
      const sourceNode = nodeMap.get(edge.source);
      const targetNode = nodeMap.get(edge.target);
      if (!sourceNode || !targetNode) continue;

      const endpoints = resolveFlowchartEdgeEndpoints(edge, sourceNode, targetNode);
      const [d] = buildFlowchartEdgePath({
        arrowStyle: edge.data?.arrowStyle ?? 'orthogonal',
        sourceX: endpoints.sourceX,
        sourceY: endpoints.sourceY,
        sourcePosition: endpoints.sourcePosition,
        targetX: endpoints.targetX,
        targetY: endpoints.targetY,
        targetPosition: endpoints.targetPosition,
        stepOffset: endpoints.stepOffset,
      });
      const strokeColor = edge.data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
      const sanitizedColor = strokeColor.replace(/[^a-zA-Z0-9_-]/g, '');
      colorSet.add(strokeColor);
      paths.push({
        id: edge.id,
        d,
        strokeColor,
        markerId: `minimap-arrow-${sanitizedColor}`,
        isDashed: Boolean(edge.data?.disabled || edge.data?.edgePattern === 'dashed'),
        dimmed: Boolean(
          edge.data?.disabled || edge.data?.isDimmed || edge.data?.isFlowDimmed,
        ),
      });
    }

    return {
      markerColors: Array.from(colorSet),
      edgePaths: paths,
    };
  }, [edges, nodeMap]);

  const strokeW = Math.max(2.2, viewScale * 1.45);

  return (
    <section
      aria-label="Peta kanvas navigasi flowchart"
      onContextMenu={onPaneContextMenu}
      style={{ width: widthPx, height: heightPx }}
      className="oq-gta-minimap group/minimap relative overflow-hidden rounded-xl border border-border/80 bg-[#070c16]/95 shadow-[var(--shadow-clerk-dialog)]"
    >
      {onHide ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onHide();
          }}
          aria-label="Sembunyikan peta kanvas"
          title="Sembunyikan peta kanvas (M)"
          className="absolute top-1.5 right-1.5 z-20 inline-flex size-4 cursor-pointer items-center justify-center rounded bg-background/75 text-muted-foreground opacity-80 transition-opacity hover:bg-background hover:text-foreground group-hover/minimap:opacity-100"
        >
          <XIcon className="size-2.5" aria-hidden="true" />
        </button>
      ) : null}

      <svg
        data-testid="flowchart-minimap-edges"
        width={widthPx}
        height={heightPx}
        viewBox={viewBoxAttr}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          {markerColors.map((color) => {
            const markerId = `minimap-arrow-${color.replace(/[^a-zA-Z0-9_-]/g, '')}`;
            return (
              <marker
                key={markerId}
                id={markerId}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerUnits="strokeWidth"
                markerWidth="4.2"
                markerHeight="4.2"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={color} />
              </marker>
            );
          })}
        </defs>
        {edgePaths.map((edge) => (
          <path
            key={edge.id}
            data-testid={`minimap-edge-${edge.id}`}
            d={edge.d}
            fill="none"
            stroke={edge.strokeColor}
            strokeWidth={strokeW}
            strokeLinecap="round"
            strokeDasharray={
              edge.isDashed ? `${strokeW * 2.6} ${strokeW * 1.9}` : undefined
            }
            opacity={edge.dimmed ? 0.36 : 0.92}
            markerEnd={`url(#${edge.markerId})`}
          />
        ))}
      </svg>

      <MiniMap<FlowchartNode>
        className="!static !m-0 !h-full !w-full !bg-transparent"
        style={{ width: widthPx, height: heightPx }}
        pannable
        zoomable
        offsetScale={MINIMAP_OFFSET_SCALE}
        bgColor="transparent"
        maskColor="rgba(5, 9, 17, 0.72)"
        maskStrokeColor="rgba(148, 163, 184, 0.75)"
        maskStrokeWidth={1.25}
        nodeComponent={OverviewMiniMapNode}
        nodeClassName={(node) =>
          node.type === 'boundary' ? 'oq-minimap-boundary' : 'oq-minimap-question'
        }
        nodeColor={resolveOverviewNodeColor}
        nodeStrokeColor={resolveOverviewNodeStrokeColor}
        nodeBorderRadius={8}
        nodeStrokeWidth={1.4}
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
