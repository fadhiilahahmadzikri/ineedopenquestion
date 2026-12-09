import { getNodesBounds, getSmoothStepPath, Position } from '@xyflow/react';
import { triggerBlobDownload } from '@/shared/lib/utils';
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
  const defaultHeight =
    node.type === 'boundary' ? FLOWCHART_BOUNDARY_HEIGHT : FLOWCHART_QUESTION_HEIGHT;
  return {
    width: node.measured?.width ?? node.width ?? defaultWidth,
    height: node.measured?.height ?? node.height ?? defaultHeight,
  };
}

function sourceHandleCoordinates(
  node: FlowchartNode,
  handleId: string | null | undefined,
): { x: number; y: number } {
  const { width, height } = nodeDimensions(node);
  let yRatio = 0.5;
  if (node.type === 'question' && node.data.question.type === 'binary') {
    yRatio = handleId === 'negativeNext' ? 0.68 : 0.32;
  }
  return {
    x: node.position.x + width,
    y: node.position.y + height * yRatio,
  };
}

function targetHandleCoordinates(node: FlowchartNode): { x: number; y: number } {
  const { height } = nodeDimensions(node);
  return {
    x: node.position.x,
    y: node.position.y + height * 0.5,
  };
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

      const src = sourceHandleCoordinates(sourceNode, edge.sourceHandle);
      const tgt = targetHandleCoordinates(targetNode);
      const { targetOffsetY, stepOffset } = computeConvergingTargetOffset(
        edge.data?.targetSlotIndex,
        edge.data?.targetSlotCount,
      );
      const [path, labelX, labelY] = getSmoothStepPath({
        sourceX: src.x + offsetX,
        sourceY: src.y + offsetY,
        sourcePosition: Position.Right,
        targetX: tgt.x + offsetX,
        targetY: tgt.y + offsetY + targetOffsetY,
        targetPosition: Position.Left,
        borderRadius: 16,
        offset: stepOffset,
      });

      const strokeColor = edge.data?.strokeColor ?? FLOWCHART_EDGE_COLORS.next;
      const markerId = `arrow-${strokeColor.replace('#', '')}`;
      const dashAttr = edge.data?.disabled ? ' stroke-dasharray="4 4"' : '';

      const labelText = typeof edge.label === 'string' ? edge.label.trim() : '';
      const labelPill = labelText
        ? `<g transform="translate(${labelX}, ${labelY})"><rect x="-24" y="-11" width="48" height="22" rx="6" fill="#0f172a" stroke="${escapeXml(strokeColor)}" stroke-width="1"/><text x="0" y="3.5" text-anchor="middle" fill="#f1f5f9" font-size="10" font-weight="600">${escapeXml(fitSvgLine(labelText, 8))}</text></g>`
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
      const accentColor = isDisabled
        ? '#64748b'
        : q.type === 'binary'
          ? '#f59e0b'
          : '#38bdf8';
      const typeLabel = q.type === 'binary' ? 'Pilihan' : 'Suara';
      const opacityAttr = isDisabled ? ' opacity="0.6"' : '';
      const line1 = fitSvgLine(q.prompt.trim() || '(Belum ditulis)', 26);
      const subMeta = isDisabled ? `${typeLabel} · Nonaktif` : typeLabel;

      return `<g transform="translate(${x}, ${y})"${opacityAttr}><rect width="${dims.width}" height="${dims.height}" rx="12" fill="#131926" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1"/><rect x="10" y="14" width="32" height="32" rx="9" fill="#0b1220" stroke="${accentColor}" stroke-opacity="0.4" stroke-width="1"/><text x="26" y="34" text-anchor="middle" fill="${accentColor}" font-size="12" font-weight="700">${node.data.orderNumber}</text><text x="52" y="29" fill="#f8fafc" font-size="12" font-weight="600">${escapeXml(line1)}</text><text x="52" y="48" fill="#94a3b8" font-size="10.5">${escapeXml(subMeta)}</text></g>`;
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
