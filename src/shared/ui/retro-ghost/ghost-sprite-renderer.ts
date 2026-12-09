import {
  BAYER_2X2,
  GHOST_HEAD_CENTER_Y,
  GHOST_HEAD_R,
  GHOST_HEM_BASE_Y,
  GHOST_SHADOW_CY,
  GRID_SIZE,
} from './constants';
import { drawGhostFaceAndEmoteFx } from './ghost-face-renderer';
import { clamp, smoothstep, type GhostPalette } from './palette';
import {
  VISEME_SHAPES,
  type GhostEmotion,
  type GhostEyeStyle,
  type MouthShapeSpec,
} from './viseme';

export interface GhostFrameParams {
  t: number;
  bobOffset: number;
  spineBend: number;
  clothMidX: number;
  clothTailX: number;
  clothTailY: number;
  clothPhase: number;
  clothFlutterPhase: number;
  clothEnergy: number;
  gazeYaw: number;
  gazePitch: number;
  blinkScaleY: number;
  eyeWideFactor: number;
  emotion?: GhostEmotion;
  eyeStyle?: GhostEyeStyle;
  showMouth?: boolean;
  mouth?: MouthShapeSpec;
  voiceEnergy?: number;
  palette: GhostPalette;
}

function sampleClothCenterX(
  u: number,
  clothMidX: number,
  clothTailX: number,
  clothPhase: number,
  clothFlutterPhase: number,
  clothEnergy: number,
): number {
  const s = clamp(u, 0, 1.25);
  const s01 = Math.min(1, s);
  const bezierLag = 2 * (1 - s01) * s01 * clothMidX + s01 * s01 * clothTailX;
  const extraTail = s > 1 ? (s - 1) * (clothTailX - clothMidX) * 1.15 : 0;
  const windRipple =
    Math.sin(clothPhase - s * 3.4) * (1.35 + clothEnergy * 1.65) * Math.pow(s01, 0.82) +
    Math.sin(clothFlutterPhase - s * 5.6) * (0.45 + clothEnergy * 0.65) * s01;
  return bezierLag + extraTail + windRipple;
}

function drawFloorShadow(data: Uint8ClampedArray, cx: number, bobOffset: number): void {
  const shadowCy = GHOST_SHADOW_CY;
  const shadowRx = clamp(19.5 - bobOffset * 0.65, 11, 24);
  const shadowRy = clamp(4.3 - bobOffset * 0.14, 2.4, 5.4);

  for (let y = Math.floor(shadowCy - shadowRy - 2); y <= Math.ceil(shadowCy + shadowRy + 2); y++) {
    if (y < 0 || y >= GRID_SIZE) continue;
    const bayerRow = BAYER_2X2[y & 1]!;
    for (let x = Math.floor(cx - shadowRx - 2); x <= Math.ceil(cx + shadowRx + 2); x++) {
      if (x < 0 || x >= GRID_SIZE) continue;
      const dx = (x - cx) / shadowRx;
      const dy = (y - shadowCy) / shadowRy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1.0) continue;

      const strength = (1.0 - d2) * 0.72;
      if (strength > bayerRow[x & 1]! * 0.85) {
        const pIdx = (y * GRID_SIZE + x) * 4;
        data[pIdx] = 10;
        data[pIdx + 1] = 12;
        data[pIdx + 2] = 24;
        data[pIdx + 3] = strength > 0.45 ? 155 : 95;
      }
    }
  }
}

function drawHollowCavity(
  data: Uint8ClampedArray,
  cx: number,
  clothStartY: number,
  clothSpanY: number,
  hemBaseY: number,
  headR: number,
  params: GhostFrameParams,
): void {
  const { clothMidX, clothTailX, clothTailY, clothPhase, clothFlutterPhase, clothEnergy, gazeYaw, palette } =
    params;

  for (
    let y = Math.floor(hemBaseY - 9 + clothTailY * 0.45);
    y <= Math.ceil(hemBaseY + 15 + clothTailY);
    y++
  ) {
    if (y < 0 || y >= GRID_SIZE) continue;
    const bayerRow = BAYER_2X2[y & 1]!;
    const uCloth = clamp((y - clothStartY) / clothSpanY, 0, 1.3);
    const lagX = sampleClothCenterX(
      uCloth,
      clothMidX,
      clothTailX,
      clothPhase,
      clothFlutterPhase,
      clothEnergy,
    );

    const minBX = Math.max(6, Math.floor(cx + lagX - 38));
    const maxBX = Math.min(GRID_SIZE - 7, Math.ceil(cx + lagX + 38));

    for (let x = minBX; x <= maxBX; x++) {
      const relX = x - (cx + lagX);
      const halfW = headR + 14.8 * Math.pow(Math.min(1.15, uCloth), 1.08);
      if (Math.abs(relX) > halfW * 0.85) continue;

      const nx = relX / Math.max(1, halfW);
      const backDragSkew = clamp(clothTailX * 0.04, -0.52, 0.52) * Math.min(1, uCloth);
      const backPhase = (nx - gazeYaw * 0.12) * Math.PI * 2.5 - backDragSkew;
      const flutter =
        Math.cos(backPhase + Math.PI) * (2.8 + clothEnergy * 1.1) +
        Math.cos(Math.abs(nx) * 4.4 - clothPhase) * (1.45 + clothEnergy * 0.65);
      const bottomLimit = hemBaseY + 4.8 + clothTailY * 0.45 + flutter * 0.72 - nx * nx * 2.6;

      if (y <= bottomLimit && y >= hemBaseY - 8) {
        const shade = clamp((bottomLimit - y) / 10.2, 0, 1);
        if (shade + bayerRow[x & 1]! * 0.25 > 0.14) {
          const pIdx = (y * GRID_SIZE + x) * 4;
          data[pIdx] = palette.cavity[0];
          data[pIdx + 1] = palette.cavity[1];
          data[pIdx + 2] = palette.cavity[2];
          data[pIdx + 3] = 255;
        }
      }
    }
  }
}

function drawGhostBody(
  data: Uint8ClampedArray,
  cx: number,
  headCenterY: number,
  clothStartY: number,
  clothSpanY: number,
  hemBaseY: number,
  headR: number,
  params: GhostFrameParams,
): void {
  const {
    spineBend,
    clothMidX,
    clothTailX,
    clothTailY,
    clothPhase,
    clothFlutterPhase,
    clothEnergy,
    gazeYaw,
    palette,
  } = params;
  const voiceBoost = clamp(params.voiceEnergy ?? 0, 0, 1);
  const topLimitY = Math.max(2, Math.floor(headCenterY - headR - 4));
  const botLimitY = Math.min(GRID_SIZE - 2, Math.ceil(hemBaseY + 17 + Math.max(0, clothTailY)));

  for (let y = topLimitY; y <= botLimitY; y++) {
    const bayerRow = BAYER_2X2[y & 1]!;
    const uCloth = clamp((y - clothStartY) / clothSpanY, 0, 1.35);
    const u01 = Math.min(1, uCloth);

    const headShift = -spineBend * (1 - smoothstep(0, 0.45, u01)) * 3.0;
    const clothLagX =
      y > clothStartY
        ? sampleClothCenterX(
            uCloth,
            clothMidX,
            clothTailX,
            clothPhase,
            clothFlutterPhase,
            clothEnergy,
          )
        : 0;
    const centerLineX = cx + headShift + clothLagX;

    let halfWidth = 0;
    if (y < headCenterY) {
      const dy = headCenterY - y;
      if (dy > headR) continue;
      const domeW = Math.sqrt(Math.max(0, headR * headR - dy * dy));
      const shoulderBlend = smoothstep(clothStartY, headCenterY, y);
      halfWidth = domeW + shoulderBlend * Math.sin(clothPhase) * 0.45;
    } else {
      const skirtU = clamp((y - headCenterY) / (hemBaseY - headCenterY), 0, 1.32);
      const billowMask = Math.pow(Math.min(1, skirtU), 0.78);
      const bellWave =
        Math.sin(clothPhase - skirtU * 3.9) * (2.15 + clothEnergy * 1.35 + voiceBoost * 0.4) * billowMask;
      const fineRipple =
        Math.cos(clothFlutterPhase - skirtU * 6.2) * (0.55 + clothEnergy * 0.55) * billowMask;
      const flare = 16.0 * Math.pow(skirtU, 1.12) + bellWave + fineRipple + clothTailY * 0.28 * billowMask;
      halfWidth = Math.max(4, headR + flare);
    }

    const minX = Math.max(2, Math.floor(centerLineX - halfWidth - 2));
    const maxX = Math.min(GRID_SIZE - 3, Math.ceil(centerLineX + halfWidth + 2));

    for (let x = minX; x <= maxX; x++) {
      const relX = x - centerLineX;
      if (Math.abs(relX) > halfWidth) continue;

      const nx = clamp(relX / Math.max(0.001, halfWidth), -1, 1);
      const bodyTurnShift = gazeYaw * 0.14;
      const dragSkew = clamp(clothLagX * 0.045, -0.58, 0.58) * Math.pow(u01, 0.75);
      const windPhaseShift = Math.sin(clothPhase - u01 * 3.1) * 0.18 * u01;
      const foldPhase = (nx - bodyTurnShift) * Math.PI * 2.5 - dragSkew + windPhaseShift;

      if (y > headCenterY + 12) {
        const radialBreath = Math.sin(clothPhase - Math.abs(nx) * 2.9);
        const tipFlutter =
          Math.sin(nx * Math.PI * 4.5 + clothFlutterPhase) * (0.65 + clothEnergy * 0.85);
        const hemWave =
          Math.cos(foldPhase) * (4.4 + radialBreath * 1.15 + clothEnergy * 1.1) +
          Math.cos(Math.abs(nx) * Math.PI * 2.0 - clothPhase * 0.85) * 1.45 +
          tipFlutter;
        const localHemY =
          hemBaseY + clothTailY * 0.45 + hemWave * smoothstep(0.45, 1.0, uCloth) - nx * nx * 2.4;
        if (y > localHemY) continue;
      }

      const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx));
      const ny = y < headCenterY ? clamp((y - headCenterY) / headR, -1, 0) : -0.08 + u01 * 0.14;
      const foldStrength = smoothstep(0.14, 0.72, uCloth);
      const pleatPulse = 1.0 + Math.sin(clothPhase - u01 * 3.8) * (0.2 + clothEnergy * 0.12);
      const foldVal = Math.cos(foldPhase) * foldStrength * pleatPulse;
      const foldNormalShift = -Math.sin(foldPhase) * 0.42 * foldStrength * pleatPulse;

      const diffuse = clamp((nx + foldNormalShift) * -0.52 + ny * -0.56 + nz * 0.64, 0, 1);
      const rim = Math.pow(1 - nz, 2.1) * (nx > 0 ? 0.34 : 0.18);
      const valleyAO = Math.max(0, -foldVal) * 0.27;
      const hemLift = smoothstep(0.8, 1.0, uCloth) * 0.1;

      const lum = clamp(
        0.23 + diffuse * 0.72 + rim - valleyAO + hemLift + voiceBoost * 0.05,
        0,
        0.999,
      );
      const scaled = lum * (palette.ramp.length - 1);
      const baseBand = Math.floor(scaled);
      const frac = scaled - baseBand;
      const bayer = bayerRow[x & 1]!;
      const band =
        frac > 0.16 + bayer * 0.68 ? Math.min(palette.ramp.length - 1, baseBand + 1) : baseBand;

      const col = palette.ramp[band]!;
      const pIdx = (y * GRID_SIZE + x) * 4;
      data[pIdx] = col[0];
      data[pIdx + 1] = col[1];
      data[pIdx + 2] = col[2];
      data[pIdx + 3] = 255;
    }
  }
}

/**
 * Paints one 128x128 pixel-art frame featuring boneless 2-tier Bezier cloth,
 * polarized/legacy eyes, optional mouthless or A/I/U/E/O morphing mouth, and cartoon emote FX.
 */
export function renderGhostPixelFrame(
  ctx: CanvasRenderingContext2D,
  imageData: ImageData,
  params: GhostFrameParams,
): void {
  const data = imageData.data;
  data.fill(0);

  const cx = GRID_SIZE * 0.5;
  const headCenterY = GHOST_HEAD_CENTER_Y + params.bobOffset;
  const headR = GHOST_HEAD_R;
  const clothStartY = headCenterY - 4;
  const hemBaseY = GHOST_HEM_BASE_Y + params.bobOffset;
  const clothSpanY = hemBaseY - clothStartY;

  drawFloorShadow(data, cx, params.bobOffset);
  drawHollowCavity(data, cx, clothStartY, clothSpanY, hemBaseY, headR, params);
  drawGhostBody(data, cx, headCenterY, clothStartY, clothSpanY, hemBaseY, headR, params);

  const headShiftX = -params.spineBend * 2.6 + params.clothMidX * 0.12;
  drawGhostFaceAndEmoteFx(data, {
    t: params.t,
    cx,
    headCenterY,
    headR,
    headShiftX,
    gazeYaw: params.gazeYaw,
    gazePitch: params.gazePitch,
    blinkScaleY: params.blinkScaleY,
    eyeWideFactor: params.eyeWideFactor,
    emotion: params.emotion ?? 'happy',
    eyeStyle: params.eyeStyle ?? 'expressive',
    showMouth: params.showMouth ?? true,
    mouth: params.mouth ?? VISEME_SHAPES.SMILE,
    palette: params.palette,
  });

  ctx.putImageData(imageData, 0, 0);
}
