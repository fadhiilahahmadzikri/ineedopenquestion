import type { BubbleTailSide } from './constants';
import { clamp } from './palette';

export const BUBBLE_TAIL_HEIGHT = 12;

export interface UnifiedBubbleContour {
  viewBox: string;
  svgWidth: number;
  svgHeight: number;
  pathD: string;
  shadowPathD: string;
  tipX: number;
  tipY: number;
}

export function resolveBubbleTipRatioX(tailSide: BubbleTailSide): number {
  if (tailSide === 'center') return 0.44;
  if (tailSide === 'right') return 0.76;
  return 0.24;
}

/**
 * Generates a single cohesive SVG contour path unifying the rounded speech bubble body
 * and its slanted pointer tail without any split border or floating seam.
 */
export function buildUnifiedBubbleSvgPath(params: {
  width: number;
  height: number;
  tailSide: BubbleTailSide;
}): UnifiedBubbleContour {
  const bodyW = Math.max(72, Math.round(params.width));
  const bodyH = Math.max(36, Math.round(params.height));
  const tailH = BUBBLE_TAIL_HEIGHT;
  const pad = 2;
  const shadowOffset = 2;
  const svgW = bodyW + pad * 2 + shadowOffset;
  const svgH = bodyH + tailH + pad * 2 + shadowOffset;

  const xL = pad;
  const yT = pad;
  const xR = pad + bodyW;
  const yB = pad + bodyH;
  const radius = Math.min(13, Math.floor(bodyH * 0.34), Math.floor(bodyW * 0.24));

  const tipRatioX = resolveBubbleTipRatioX(params.tailSide);
  const minFlatX = xL + radius + 2;
  const maxFlatX = Math.max(minFlatX + 12, xR - radius - 2);
  const rawTipX = pad + bodyW * tipRatioX;
  const tipX = Number(clamp(rawTipX, minFlatX + 2, maxFlatX - 2).toFixed(2));
  const tipY = yB + tailH;

  const rootWidth = Math.min(16, Math.max(10, Math.floor((maxFlatX - minFlatX) * 0.45)));
  const rawRootLeft =
    params.tailSide === 'right'
      ? tipX - rootWidth - 2
      : params.tailSide === 'left'
        ? tipX + 2
        : tipX - rootWidth * 0.35;
  const rootLeft = Number(clamp(rawRootLeft, minFlatX, maxFlatX - rootWidth).toFixed(2));
  const rootRight = Number((rootLeft + rootWidth).toFixed(2));

  const traceContour = (ox: number, oy: number): string => {
    const rightCtrlX = Number(((rootRight + tipX) * 0.52 + ox).toFixed(2));
    const rightCtrlY = Number((yB + tailH * 0.56 + oy).toFixed(2));
    const leftCtrlX = Number(((rootLeft + tipX) * 0.48 + ox).toFixed(2));
    const leftCtrlY = Number((yB + tailH * 0.48 + oy).toFixed(2));
    return [
      `M ${(xL + radius + ox).toFixed(2)} ${(yT + oy).toFixed(2)}`,
      `L ${(xR - radius + ox).toFixed(2)} ${(yT + oy).toFixed(2)}`,
      `Q ${(xR + ox).toFixed(2)} ${(yT + oy).toFixed(2)} ${(xR + ox).toFixed(2)} ${(yT + radius + oy).toFixed(2)}`,
      `L ${(xR + ox).toFixed(2)} ${(yB - radius + oy).toFixed(2)}`,
      `Q ${(xR + ox).toFixed(2)} ${(yB + oy).toFixed(2)} ${(xR - radius + ox).toFixed(2)} ${(yB + oy).toFixed(2)}`,
      `L ${(rootRight + ox).toFixed(2)} ${(yB + oy).toFixed(2)}`,
      `Q ${rightCtrlX} ${rightCtrlY} ${(tipX + ox).toFixed(2)} ${(tipY + oy).toFixed(2)}`,
      `Q ${leftCtrlX} ${leftCtrlY} ${(rootLeft + ox).toFixed(2)} ${(yB + oy).toFixed(2)}`,
      `L ${(xL + radius + ox).toFixed(2)} ${(yB + oy).toFixed(2)}`,
      `Q ${(xL + ox).toFixed(2)} ${(yB + oy).toFixed(2)} ${(xL + ox).toFixed(2)} ${(yB - radius + oy).toFixed(2)}`,
      `L ${(xL + ox).toFixed(2)} ${(yT + radius + oy).toFixed(2)}`,
      `Q ${(xL + ox).toFixed(2)} ${(yT + oy).toFixed(2)} ${(xL + radius + ox).toFixed(2)} ${(yT + oy).toFixed(2)}`,
      'Z',
    ].join(' ');
  };

  return {
    viewBox: `0 0 ${svgW} ${svgH}`,
    svgWidth: svgW,
    svgHeight: svgH,
    pathD: traceContour(0, 0),
    shadowPathD: traceContour(shadowOffset, shadowOffset),
    tipX,
    tipY,
  };
}
