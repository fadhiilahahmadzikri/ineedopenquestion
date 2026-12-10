import {
  getBezierPath,
  getNodesBounds,
  getSmoothStepPath,
  getStraightPath,
  Position,
} from '@xyflow/react';
import type { FlowchartArrowStyle, FlowchartOrientation } from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { triggerBlobDownload } from '@/shared/lib/utils';
import { estimateSimpleQuestionCardHeight } from '../model/flowchart-layout-engine';
import { resolveEdgePillColors, resolveExportNodeColors } from './node-color';
import {
  computeConvergingTargetOffset,
  FLOWCHART_BOUNDARY_HEIGHT,
  FLOWCHART_BOUNDARY_WIDTH,
  FLOWCHART_EDGE_COLORS,
  FLOWCHART_QUESTION_HEIGHT,
  FLOWCHART_QUESTION_WIDTH,
  type FlowchartEdge,
  type FlowchartNode,
} from '../model/interview-flowchart';

const EXPORT_PADDING = 40;
const PNG_PIXEL_SCALE = 2;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function nodeDimensions(node: FlowchartNode): { width: number; height: number } {
  const defaultWidth =
    node.type === 'boundary' ? FLOWCHART_BOUNDARY_WIDTH : FLOWCHART_QUESTION_WIDTH;
  if (node.type === 'question' && node.data.nodeViewMode === 'simple') {
    const simpleH = estimateSimpleQuestionCardHeight(node.data.question.prompt);
    return {
      width: node.measured?.width ?? node.width ?? defaultWidth,
      height: Math.max(simpleH, node.measured?.height ?? node.height ?? simpleH),
    };
  }
  const defaultHeight =
    node.type === 'boundary' ? FLOWCHART_BOUNDARY_HEIGHT : FLOWCHART_QUESTION_HEIGHT;
  return {
    width: node.measured?.width ?? node.width ?? defaultWidth,
    height: node.measured?.height ?? node.height ?? defaultHeight,
  };
}

function wrapSvgTextLines(text: string, maxChars: number): string[] {
  const clean = text.trim() || '(Belum ditulis)';
  const out: string[] = [];
  for (const paragraph of clean.split(/\r?\n/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
        continue;
      }
      if (current.length + 1 + word.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        out.push(current);
        current = word;
      }
    }
    if (current) out.push(current);
  }
  return out.length > 0 ? out : ['(Belum ditulis)'];
}

function sourceHandleCoordinates(
  node: FlowchartNode,
  handleId: string | null | undefined,
  orientation: FlowchartOrientation,
): { x: number; y: number } {
  const { width, height } = nodeDimensions(node);
  if (orientation === 'vertical') {
    let xRatio = 0.5;
    if (node.type === 'question' && node.data.question.type === 'binary') {
      xRatio = handleId === 'negativeNext' ? 0.66 : 0.34;
    }
    return {
      x: node.position.x + width * xRatio,
      y: node.position.y + height,
    };
  }
  let yRatio = 0.5;
  if (node.type === 'question' && node.data.question.type === 'binary') {
    yRatio = handleId === 'negativeNext' ? 0.68 : 0.32;
  }
  return {
    x: node.position.x + width,
    y: node.position.y + height * yRatio,
  };
}

function targetHandleCoordinates(
  node: FlowchartNode,
  orientation: FlowchartOrientation,
): { x: number; y: number } {
  const { width, height } = nodeDimensions(node);
  if (orientation === 'vertical') {
    return {
      x: node.position.x + width * 0.5,
      y: node.position.y,
    };
  }
  return {
    x: node.position.x,
    y: node.position.y + height * 0.5,
  };
}

function resolveSvgConnectorPath(params: {
  arrowStyle: FlowchartArrowStyle;
  orientation: FlowchartOrientation;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  stepOffset: number;
}): [string, number, number] {
  const sourcePosition = params.orientation === 'vertical' ? Position.Bottom : Position.Right;
  const targetPosition = params.orientation === 'vertical' ? Position.Top : Position.Left;

  if (params.arrowStyle === 'curved') {
    const [path, labelX, labelY] = getBezierPath({
      sourceX: params.sourceX,
      sourceY: params.sourceY,
      sourcePosition,
      targetX: params.targetX,
      targetY: params.targetY,
    });
    return [path, labelX, labelY];
  }

  if (params.arrowStyle === 'straight') {
    const [path, labelX, labelY] = getStraightPath({
      sourceX: params.sourceX,
      sourceY: params.sourceY,
      targetX: params.targetX,
      targetY: params.targetY,
    });
    return [path, labelX, labelY];
  }

  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX: params.sourceX,
    sourceY: params.sourceY,
    sourcePosition,
    targetX: params.targetX,
    targetY: params.targetY,
    targetPosition,
    borderRadius: 16,
    offset: params.stepOffset,
  });
  return [path, labelX, labelY];
}

function fitSvgLine(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars - 1)}…`;
}

/**
 * Generates a self-contained pure vector SVG representation of the current flowchart nodes
 * and smoothstep edges without relying on DOM foreignObject serialization.
 */
export function buildFlowchartSvgString(
  nodes: readonly FlowchartNode[],
  edges: readonly FlowchartEdge[],
  options?: { title?: string },
): string {
  const sizedNodes = nodes.map((n) => ({
    ...n,
    ...nodeDimensions(n),
  }));
  const bounds =
    sizedNodes.length > 0
      ? getNodesBounds(sizedNodes)
      : { x: 0, y: 0, width: 640, height: 320 };

  const width = Math.max(320, Math.ceil(bounds.width + EXPORT_PADDING * 2));
  const height = Math.max(200, Math.ceil(bounds.height + EXPORT_PADDING * 2));
  const offsetX = EXPORT_PADDING - bounds.x;
  const offsetY = EXPORT_PADDING - bounds.y;

  const nodeMap = new Map(sizedNodes.map((n) => [n.id, n] as const));
  const edgeColorsUsed = new Set<string>(Object.values(FLOWCHART_EDGE_COLORS));
  for (const edge of edges) {
    if (edge.data?.strokeColor) edgeColorsUsed.add(edge.data.strokeColor);
  }

  const markerDefs = [...edgeColorsUsed]
    .map((color) => {
      const id = `arrow-${color.replace('#', '')}`;
      return `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${escapeXml(color)}"/></marker>`;
    })
    .join('');

  const edgeSvg = edges
    .map((edge) => {
      const sourceNode = nodeMap.get(edge.source);
      const targetNode = nodeMap.get(edge.target);
      if (!sourceNode || !targetNode) return '';

      const orientation = edge.data?.orientation ?? 'horizontal';
      const arrowStyle = edge.data?.arrowStyle ?? 'orthogonal';
      const src = sourceHandleCoordinates(sourceNode, edge.sourceHandle, orientation);
      const tgt = targetHandleCoordinates(targetNode, orientation);
      const { targetOffsetX, targetOffsetY, stepOffset } = computeConvergingTargetOffset(
        edge.data?.targetSlotIndex,
        edge.data?.targetSlotCount,
        orientation,
      );
      const [path, labelX, labelY] = resolveSvgConnectorPath({
        arrowStyle,
        orientation,
        sourceX: src.x + offsetX,
        sourceY: src.y + offsetY,
        targetX: tgt.x + offsetX + targetOffsetX,
        targetY: tgt.y + offsetY + targetOffsetY,
        stepOffset,
      });

      const strokeColor = edge.data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
      const markerId = `arrow-${strokeColor.replace('#', '')}`;
      const dashAttr =
        edge.data?.disabled || edge.data?.edgePattern === 'dashed'
          ? ' stroke-dasharray="7 5"'
          : '';

      const labelText = typeof edge.label === 'string' ? edge.label.trim() : '';
      const displayLabel = fitSvgLine(labelText, 16);
      const pillWidth = Math.max(44, Math.ceil(displayLabel.length * 6.5 + 16));
      const pillHalfW = pillWidth / 2;
      const { pillFill, pillText: pillTextFill } = resolveEdgePillColors(strokeColor);
      const labelPill = labelText
        ? `<g transform="translate(${labelX}, ${labelY})"><rect x="-${pillHalfW}" y="-11" width="${pillWidth}" height="22" rx="11" fill="${pillFill}"/><text x="0" y="3.5" text-anchor="middle" fill="${pillTextFill}" font-size="10" font-weight="600">${escapeXml(displayLabel)}</text></g>`
        : '';

      return `<path d="${escapeXml(path)}" fill="none" stroke="${escapeXml(strokeColor)}" stroke-width="2"${dashAttr} marker-end="url(#${markerId})"/>${labelPill}`;
    })
    .join('');

  const nodeSvg = sizedNodes
    .map((node) => {
      const x = node.position.x + offsetX;
      const y = node.position.y + offsetY;
      const dims = nodeDimensions(node);

      if (node.type === 'boundary') {
        const isStart = node.data.kind === 'start';
        const pillAccent = isStart ? '#64748b' : '#3b82f6';
        return `<g transform="translate(${x}, ${y})"><rect width="${dims.width}" height="${dims.height}" rx="12" fill="#111622" stroke="${pillAccent}" stroke-opacity="0.45" stroke-width="1"/><circle cx="18" cy="${dims.height / 2}" r="4" fill="${pillAccent}"/><text x="30" y="${dims.height / 2 + 4}" fill="#f8fafc" font-size="12" font-weight="600">${escapeXml(node.data.label)}</text></g>`;
      }

      const q = node.data.question;
      const isDisabled = Boolean(q.disabled);
      const { cardFill, cardStroke, cardStrokeOpacity, shelterFill, accentColor } =
        resolveExportNodeColors(q.nodeColor, isDisabled, q.type);
      const typeLabel = q.type === 'binary' ? 'Pilihan' : 'Suara';
      const opacityAttr = isDisabled ? ' opacity="0.6"' : '';

      if (node.data.nodeViewMode === 'simple') {
        const lines = wrapSvgTextLines(
          q.prompt,
          FLOWCHART_SIMULATION_CONFIG.SIMPLE_CARD_CHARS_PER_LINE,
        );
        const lineHeight = FLOWCHART_SIMULATION_CONFIG.SIMPLE_CARD_LINE_HEIGHT_PX;
        const startY = Math.max(
          22,
          Math.round((dims.height - (lines.length - 1) * lineHeight) / 2 + 4),
        );
        const tspans = lines
          .map(
            (line, lineIdx) =>
              `<tspan x="14" y="${startY + lineIdx * lineHeight}">${escapeXml(line)}</tspan>`,
          )
          .join('');
        return `<g transform="translate(${x}, ${y})"${opacityAttr}><rect width="${dims.width}" height="${dims.height}" rx="12" fill="${escapeXml(cardFill)}" stroke="${escapeXml(cardStroke)}" stroke-opacity="${cardStrokeOpacity}" stroke-width="1"/><text fill="#f8fafc" font-size="11.5" font-weight="500">${tspans}</text></g>`;
      }

      const line1 = fitSvgLine(q.prompt.trim() || '(Belum ditulis)', 26);
      const subMeta = isDisabled ? `${typeLabel} · Nonaktif` : typeLabel;

      return `<g transform="translate(${x}, ${y})"${opacityAttr}><rect width="${dims.width}" height="${dims.height}" rx="12" fill="${escapeXml(cardFill)}" stroke="${escapeXml(cardStroke)}" stroke-opacity="${cardStrokeOpacity}" stroke-width="1"/><rect x="10" y="14" width="32" height="32" rx="9" fill="${escapeXml(shelterFill)}" stroke="${escapeXml(accentColor)}" stroke-opacity="0.4" stroke-width="1"/><text x="26" y="34" text-anchor="middle" fill="${escapeXml(accentColor)}" font-size="12" font-weight="700">${node.data.orderNumber}</text><text x="52" y="29" fill="#f8fafc" font-size="12" font-weight="600">${escapeXml(line1)}</text><text x="52" y="48" fill="#94a3b8" font-size="10.5">${escapeXml(subMeta)}</text></g>`;
    })
    .join('');

  const accessibleTitle = options?.title ? `<title>${escapeXml(options.title)}</title>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;">${accessibleTitle}<defs><pattern id="oq-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(165, 180, 212, 0.14)"/></pattern>${markerDefs}</defs><rect width="100%" height="100%" fill="#070a12"/><rect width="100%" height="100%" fill="url(#oq-dot-grid)"/>${edgeSvg}${nodeSvg}</svg>`;
}

function sanitizeFilename(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'wawancara';
}

/**
 * Triggers browser download of the flowchart diagram as a pure vector SVG file.
 */
export function downloadFlowchartSvg(
  nodes: readonly FlowchartNode[],
  edges: readonly FlowchartEdge[],
  filenameSlug: string,
  title?: string,
): void {
  const svg = buildFlowchartSvgString(nodes, edges, { title });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${sanitizeFilename(filenameSlug)}-flowchart.svg`);
}

/**
 * Rasterizes the flowchart SVG onto an offscreen HiDPI canvas and downloads a PNG image.
 */
export async function downloadFlowchartPng(
  nodes: readonly FlowchartNode[],
  edges: readonly FlowchartEdge[],
  filenameSlug: string,
  title?: string,
): Promise<void> {
  const svg = buildFlowchartSvgString(nodes, edges, { title });
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal merender gambar flowchart ke kanvas PNG.'));
      el.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, img.width * PNG_PIXEL_SCALE);
    canvas.height = Math.max(1, img.height * PNG_PIXEL_SCALE);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Konteks kanvas 2D tidak tersedia untuk ekspor PNG.');
    }

    ctx.scale(PNG_PIXEL_SCALE, PNG_PIXEL_SCALE);
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Gagal membuat file PNG dari kanvas flowchart.'));
          return;
        }
        resolve(blob);
      }, 'image/png');
    });

    triggerBlobDownload(pngBlob, `${sanitizeFilename(filenameSlug)}-flowchart.png`);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
