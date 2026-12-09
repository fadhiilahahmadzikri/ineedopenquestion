export interface CoverCropRect {
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  destWidth: number;
  destHeight: number;
}

export function computeCoverCropRect(input: {
  srcWidth: number;
  srcHeight: number;
  targetAspect: number;
  maxEdgePx: number;
}): CoverCropRect {
  const srcWidth = Math.max(1, Math.floor(input.srcWidth));
  const srcHeight = Math.max(1, Math.floor(input.srcHeight));
  const targetAspect =
    Number.isFinite(input.targetAspect) && input.targetAspect > 0 ? input.targetAspect : 1;
  const maxEdgePx = Math.max(64, Math.floor(input.maxEdgePx));

  const srcAspect = srcWidth / srcHeight;
  let cropW = srcWidth;
  let cropH = srcHeight;
  let cropX = 0;
  let cropY = 0;

  if (srcAspect > targetAspect) {
    // Source is wider than target frame -> trim left and right evenly.
    cropH = srcHeight;
    cropW = Math.max(1, Math.min(srcWidth, Math.round(cropH * targetAspect)));
    cropX = Math.max(0, Math.floor((srcWidth - cropW) / 2));
  } else if (srcAspect < targetAspect) {
    // Source is taller than target frame -> trim top and bottom evenly.
    cropW = srcWidth;
    cropH = Math.max(1, Math.min(srcHeight, Math.round(cropW / targetAspect)));
    cropY = Math.max(0, Math.floor((srcHeight - cropH) / 2));
  }

  const longestCropEdge = Math.max(cropW, cropH);
  const scale = longestCropEdge > maxEdgePx ? maxEdgePx / longestCropEdge : 1;
  const destWidth = Math.max(1, Math.round(cropW * scale));
  const destHeight = Math.max(1, Math.round(cropH * scale));

  return {
    cropX,
    cropY,
    cropW,
    cropH,
    destWidth,
    destHeight,
  };
}
