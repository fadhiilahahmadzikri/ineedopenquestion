import { BAYER_2X2, GRID_SIZE } from './constants';
import { clamp, smoothstep, type GhostPalette } from './palette';

export interface GhostFrameParams {
  t: number;
  bobOffset: number;
  trailX: number;
  flareVert: number;
  gazeYaw: number;
  gazePitch: number;
  blinkScaleY: number;
  eyeWideFactor: number;
  voiceEnergy?: number;
  palette: GhostPalette;
}

function drawFloorShadow(data: Uint8ClampedArray, cx: number, bobOffset: number): void {
  const shadowCy = 95.5;
  const shadowRx = clamp(18.5 - bobOffset * 0.65, 11, 22);
  const shadowRy = clamp(4.2 - bobOffset * 0.14, 2.4, 5.2);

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
  skirtTopY: number,
  hemBaseY: number,
  headR: number,
  params: GhostFrameParams,
): void {
  const { t, trailX, gazeYaw, palette } = params;

  for (let y = Math.floor(hemBaseY - 8); y <= Math.ceil(hemBaseY + 11); y++) {
    if (y < 0 || y >= GRID_SIZE) continue;
    const bayerRow = BAYER_2X2[y & 1]!;
    for (let x = 22; x < 90; x++) {
      const flex = smoothstep(skirtTopY, hemBaseY, y);
      const lagX = trailX * flex;
      const relX = x - (cx + lagX);
      const halfW = headR + 12.5 * Math.pow(flex, 1.15);
      if (Math.abs(relX) > halfW * 0.82) continue;

      const nx = relX / Math.max(1, halfW);
      const backDragSkew = clamp(trailX * 0.03, -0.35, 0.35) * flex;
      const backPhase = (nx - gazeYaw * 0.12) * Math.PI * 2.5 - backDragSkew;
      const backWave =
        Math.cos(backPhase + Math.PI) * 2.4 + Math.cos(Math.abs(nx) * 4.2 - t * 2.1) * 1.45;
      const bottomLimit = hemBaseY + 4.4 + backWave * 0.65 - nx * nx * 2.6;

      if (y <= bottomLimit && y >= hemBaseY - 7) {
        const shade = clamp((bottomLimit - y) / 9.5, 0, 1);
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
  hemBaseY: number,
  headR: number,
  params: GhostFrameParams,
): void {
  const { t, trailX, flareVert, gazeYaw, palette } = params;
  const topLimitY = Math.max(2, Math.floor(headCenterY - headR - 3));
  const botLimitY = Math.min(GRID_SIZE - 2, Math.ceil(hemBaseY + 12));

  for (let y = topLimitY; y <= botLimitY; y++) {
    const bayerRow = BAYER_2X2[y & 1]!;
    const vNorm = clamp((y - (headCenterY - headR)) / (hemBaseY - (headCenterY - headR)), 0, 1.25);
    const flex = Math.pow(smoothstep(0.28, 1.0, vNorm), 1.45);
    const lagX = trailX * flex;

    let halfWidth = 0;
    if (y < headCenterY) {
      const dy = headCenterY - y;
      if (dy > headR) continue;
      halfWidth = Math.sqrt(Math.max(0, headR * headR - dy * dy));
    } else {
      const voiceBoost = clamp(params.voiceEnergy ?? 0, 0, 1);
      const u = clamp((y - headCenterY) / (hemBaseY - headCenterY), 0, 1.25);
      const bellPulse = Math.sin(t * (2.4 + voiceBoost * 5.2) - u * 3.6) * (1.65 + voiceBoost * 1.45) * flex;
      const flare = 13.8 * Math.pow(u, 1.28) + bellPulse + flareVert * flex;
      halfWidth = headR + flare;
    }

    const minX = Math.max(2, Math.floor(cx + lagX - halfWidth - 2));
    const maxX = Math.min(GRID_SIZE - 3, Math.ceil(cx + lagX + halfWidth + 2));

    for (let x = minX; x <= maxX; x++) {
      const relX = x - (cx + lagX);
      if (Math.abs(relX) > halfWidth) continue;

      const nx = clamp(relX / Math.max(0.001, halfWidth), -1, 1);
      const bodyTurnShift = gazeYaw * 0.16;
      const dragSkew = clamp(trailX * 0.036, -0.4, 0.4) * flex;
      const foldPhase = (nx - bodyTurnShift) * Math.PI * 2.5 - dragSkew;

      if (y > headCenterY + 14) {
        const radialBreath = Math.sin(t * 2.4 - Math.abs(nx) * 2.6);
        const hemWave =
          Math.cos(foldPhase) * (3.6 + radialBreath * 0.85) +
          Math.cos(Math.abs(nx) * Math.PI * 2.0 - t * 2.0) * 1.15;
        const localHemY = hemBaseY + hemWave * smoothstep(0.55, 1.0, vNorm) - nx * nx * 2.2;
        if (y > localHemY) continue;
      }

      const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx));
      const ny = y < headCenterY ? clamp((y - headCenterY) / headR, -1, 0) : -0.08 + flex * 0.12;

      const foldStrength = smoothstep(0.32, 0.95, vNorm);
      const pleatPulse = 1.0 + Math.sin(t * 2.4 - vNorm * 3.4) * 0.16;
      const foldVal = Math.cos(foldPhase) * foldStrength * pleatPulse;
      const foldNormalShift = -Math.sin(foldPhase) * 0.36 * foldStrength * pleatPulse;

      // Soft upper-left key light and subtle right rim.
      const diffuse = clamp((nx + foldNormalShift) * -0.52 + ny * -0.56 + nz * 0.64, 0, 1);
      const rim = Math.pow(1 - nz, 2.2) * (nx > 0 ? 0.32 : 0.16);
      const valleyAO = Math.max(0, -foldVal) * 0.24;
      const hemLift = smoothstep(0.84, 1.0, vNorm) * 0.08;

      const lum = clamp(
        0.24 + diffuse * 0.72 + rim - valleyAO + hemLift + clamp(params.voiceEnergy ?? 0, 0, 1) * 0.08,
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

function drawGhostEyes(
  data: Uint8ClampedArray,
  cx: number,
  headCenterY: number,
  params: GhostFrameParams,
): void {
  const { gazeYaw, gazePitch, blinkScaleY, eyeWideFactor, palette } = params;
  const eyeOffsetX = gazeYaw * 5.2;
  const eyeOffsetY = gazePitch * 2.8;
  const eyeBaseY = headCenterY + 2.6 + eyeOffsetY;
  const eyeRx = 3.1 * eyeWideFactor;
  const eyeRy = Math.max(0.75, 5.25 * blinkScaleY * eyeWideFactor);

  for (const ecx of [cx - 5.1 + eyeOffsetX, cx + 5.1 + eyeOffsetX]) {
    const minEX = Math.max(0, Math.floor(ecx - eyeRx - 1));
    const maxEX = Math.min(GRID_SIZE - 1, Math.ceil(ecx + eyeRx + 1));
    const minEY = Math.max(0, Math.floor(eyeBaseY - eyeRy - 1));
    const maxEY = Math.min(GRID_SIZE - 1, Math.ceil(eyeBaseY + eyeRy + 1));

    for (let y = minEY; y <= maxEY; y++) {
      for (let x = minEX; x <= maxEX; x++) {
        const dx = (x - ecx) / eyeRx;
        const dy = (y - eyeBaseY) / eyeRy;
        if (dx * dx + dy * dy > 1.0) continue;

        const pIdx = (y * GRID_SIZE + x) * 4;
        if (data[pIdx + 3] === 0) continue;

        const isGlint =
          blinkScaleY > 0.55 &&
          Math.abs(x - Math.round(ecx - eyeRx * 0.32)) <= 0.5 &&
          Math.abs(y - Math.round(eyeBaseY - eyeRy * 0.34)) <= 0.5;

        const col = isGlint ? palette.eyeGlint : palette.eyeDark;
        data[pIdx] = col[0];
        data[pIdx + 1] = col[1];
        data[pIdx + 2] = col[2];
        data[pIdx + 3] = 255;
      }
    }
  }
}

/**
 * Paints one 112x112 pixel-art frame of the ghost mascot directly into ImageData.
 */
export function renderGhostPixelFrame(
  ctx: CanvasRenderingContext2D,
  imageData: ImageData,
  params: GhostFrameParams,
): void {
  const data = imageData.data;
  data.fill(0);

  const cx = 56;
  const headCenterY = 34 + params.bobOffset;
  const headR = 17.5;
  const hemBaseY = 79 + params.bobOffset;

  drawFloorShadow(data, cx, params.bobOffset);
  drawHollowCavity(data, cx, headCenterY, hemBaseY, headR, params);
  drawGhostBody(data, cx, headCenterY, hemBaseY, headR, params);
  drawGhostEyes(data, cx, headCenterY, params);

  ctx.putImageData(imageData, 0, 0);
}
