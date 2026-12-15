import type { MascotStudioConfig } from '@/shared/config';
import { GRID_SIZE } from './constants';
import { drawOrbitingBats } from './aura-bats-renderer';
import { clamp, hexToRgb, lerp, type RgbColor } from './palette';
import type { GhostEmotion, GhostEyeStyle } from './viseme';

/** Local backing dimensions for the wrapper-anchored eye glow layer covering [-32..160] sprite units. */
export const EYE_FX_BOX_RATIO = 1.5;
export const EYE_FX_PAD_SPRITE = GRID_SIZE * 0.25;
export const EYE_FX_CANVAS_PX = 288;
const EYE_FX_LOCAL_SCALE = EYE_FX_CANVAS_PX / (GRID_SIZE * EYE_FX_BOX_RATIO);

export interface SmoothFaceSnapshot {
  faceCenterX: number;
  faceCenterY: number;
  gazeYaw: number;
  gazePitch: number;
  blinkScaleY: number;
  faceOpacity: number;
  emotion: GhostEmotion;
}

interface EyeShapeMetrics {
  tipX: number;
  tipY: number;
  rx: number;
  ry: number;
}

function traceSmoothEyePath(
  ctx: CanvasRenderingContext2D,
  ecx: number,
  ecy: number,
  isLeft: boolean,
  activeStyle: GhostEyeStyle,
  emotion: GhostEmotion,
  blinkScaleY: number,
  gazeYaw: number,
  eyeScaleMult: number,
  isGlowOn: boolean,
  rawEyeColor: string,
): EyeShapeMetrics {
  const dirSign = isLeft ? -1 : 1;
  ctx.beginPath();

  if (activeStyle === 'sharp') {
    const inX = ecx - dirSign * 5.8 * eyeScaleMult;
    const inY = ecy + 2.5 * eyeScaleMult;
    const outX = ecx + dirSign * 6.6 * eyeScaleMult;
    const outY = ecy - 2.9 * blinkScaleY * eyeScaleMult;
    const midX = ecx + dirSign * 0.4 * eyeScaleMult;
    const topY = ecy - 2.45 * blinkScaleY * eyeScaleMult;
    const botY = ecy + 2.35 * blinkScaleY * eyeScaleMult;
    ctx.moveTo(inX, inY);
    ctx.quadraticCurveTo(midX - dirSign * 0.6 * eyeScaleMult, topY, outX, outY);
    ctx.quadraticCurveTo(midX + dirSign * 1.1 * eyeScaleMult, botY, inX, inY);
    ctx.closePath();
    return { tipX: outX, tipY: outY, rx: 6.2 * eyeScaleMult, ry: 2.8 * blinkScaleY * eyeScaleMult };
  }

  if (activeStyle === 'flat') {
    const w = 4.1 * eyeScaleMult;
    const h = Math.max(0.75, 1.15 * blinkScaleY * eyeScaleMult);
    ctx.roundRect(ecx - w, ecy - h, w * 2, h * 2, h);
    return { tipX: ecx + dirSign * w, tipY: ecy, rx: w, ry: h };
  }

  if (activeStyle === 'halflid') {
    const rx = 4.3 * eyeScaleMult;
    const ry = Math.max(0.9, 3.85 * blinkScaleY * eyeScaleMult);
    ctx.ellipse(ecx, ecy - 0.3, rx, ry, 0, 0, Math.PI, false);
    ctx.closePath();
    return { tipX: ecx + dirSign * rx, tipY: ecy - 0.3, rx, ry };
  }

  if (activeStyle === 'happyarc') {
    const rx = 4.1 * eyeScaleMult;
    const ry = Math.max(0.9, 3.8 * blinkScaleY * eyeScaleMult);
    ctx.ellipse(ecx, ecy + 0.8, rx, ry, 0, Math.PI, 0, false);
    ctx.closePath();
    return { tipX: ecx + dirSign * rx, tipY: ecy + 0.4, rx, ry };
  }

  if (activeStyle === 'pill') {
    const w = 3.05 * eyeScaleMult;
    const h = Math.max(1.0, 4.9 * blinkScaleY * eyeScaleMult);
    ctx.roundRect(ecx - w, ecy - h, w * 2, h * 2, w);
    return { tipX: ecx + dirSign * w, tipY: ecy - h * 0.35, rx: w, ry: h };
  }

  if (activeStyle === 'crescent') {
    const rx = 3.85 * eyeScaleMult;
    const ry = Math.max(0.95, 3.85 * blinkScaleY * eyeScaleMult);
    const cutDir = gazeYaw < -0.15 ? 1 : -1;
    if (cutDir < 0) {
      ctx.moveTo(ecx - rx * 0.25, ecy - ry);
      ctx.bezierCurveTo(ecx + rx * 1.15, ecy - ry * 0.85, ecx + rx * 1.15, ecy + ry * 0.85, ecx - rx * 0.25, ecy + ry);
      ctx.bezierCurveTo(ecx + rx * 0.38, ecy + ry * 0.45, ecx + rx * 0.38, ecy - ry * 0.45, ecx - rx * 0.25, ecy - ry);
    } else {
      ctx.moveTo(ecx + rx * 0.25, ecy - ry);
      ctx.bezierCurveTo(ecx - rx * 1.15, ecy - ry * 0.85, ecx - rx * 1.15, ecy + ry * 0.85, ecx + rx * 0.25, ecy + ry);
      ctx.bezierCurveTo(ecx - rx * 0.38, ecy + ry * 0.45, ecx - rx * 0.38, ecy - ry * 0.45, ecx + rx * 0.25, ecy - ry);
    }
    ctx.closePath();
    return { tipX: ecx + dirSign * rx * 0.85, tipY: ecy - ry * 0.3, rx, ry };
  }

  const isDarkMode = rawEyeColor === 'auto' && !isGlowOn && emotion === 'dark';
  let rx = (isDarkMode ? 3.4 : 3.2) * eyeScaleMult;
  let ry = Math.max(
    0.85,
    (emotion === 'angry' ? 4.65 : isDarkMode ? 5.0 : 5.1) * blinkScaleY * eyeScaleMult,
  );
  if (activeStyle === 'curious') {
    rx = (isLeft ? 2.85 : 4.15) * eyeScaleMult;
    ry = Math.max(0.85, (isLeft ? 3.65 : 4.75) * blinkScaleY * eyeScaleMult);
  }

  if (activeStyle === 'auto' && emotion === 'angry') {
    const topInnerY = ecy - ry * 0.12;
    const topOuterY = ecy - ry * 0.92;
    ctx.moveTo(ecx - dirSign * rx, topInnerY);
    ctx.lineTo(ecx + dirSign * rx, topOuterY);
    ctx.bezierCurveTo(ecx + dirSign * rx * 1.12, ecy + ry * 0.72, ecx + dirSign * rx * 0.35, ecy + ry * 1.05, ecx, ecy + ry * 1.02);
    ctx.bezierCurveTo(ecx - dirSign * rx * 0.45, ecy + ry * 1.0, ecx - dirSign * rx * 1.05, ecy + ry * 0.55, ecx - dirSign * rx, topInnerY);
    ctx.closePath();
    return { tipX: ecx + dirSign * rx, tipY: topOuterY, rx, ry };
  }

  ctx.ellipse(ecx, ecy, rx, ry, 0, 0, Math.PI * 2);
  return { tipX: ecx + dirSign * rx * 0.92, tipY: ecy - ry * 0.32, rx, ry };
}

const TAIL_FIRE_STRANDS = [
  { len: 15.5, lift: 12.2, maxR: 2.35, speed: 11.5, freq: 5.5, phase: 0.0, alpha: 0.34 },
  { len: 12.0, lift: 9.4, maxR: 1.85, speed: 14.5, freq: 7.2, phase: 2.1, alpha: 0.32 },
  { len: 8.8, lift: 14.0, maxR: 1.45, speed: 17.0, freq: 8.5, phase: 4.2, alpha: 0.28 },
] as const;

export function renderEyeGlowOverlay(params: {
  eyeGlowCtx: CanvasRenderingContext2D;
  eyeGlowCanvas: HTMLCanvasElement;
  hadPixels: boolean;
  smoothFace: SmoothFaceSnapshot;
  cfg: MascotStudioConfig;
  vanishAmount: number;
  elapsed: number;
  clothMidX: number;
}): boolean {
  const {
    eyeGlowCtx,
    eyeGlowCanvas,
    hadPixels,
    smoothFace: sf,
    cfg,
    vanishAmount,
    elapsed,
    clothMidX,
  } = params;

  const eyeAlpha = vanishAmount >= 0.68 ? 0 : sf.faceOpacity;

  if (eyeAlpha <= 0.01) {
    if (hadPixels) {
      eyeGlowCtx.setTransform(1, 0, 0, 1, 0, 0);
      eyeGlowCtx.clearRect(0, 0, eyeGlowCanvas.width, eyeGlowCanvas.height);
    }
    return false;
  }

  eyeGlowCtx.setTransform(1, 0, 0, 1, 0, 0);
  eyeGlowCtx.clearRect(0, 0, eyeGlowCanvas.width, eyeGlowCanvas.height);
  eyeGlowCtx.imageSmoothingEnabled = true;

  const activeStyle: GhostEyeStyle =
    cfg.eyeStyle && cfg.eyeStyle !== 'auto'
      ? cfg.eyeStyle
      : sf.emotion === 'angry' && (cfg.eyeGlowWhite || cfg.eyeTailFire)
        ? 'sharp'
        : 'auto';

  const isGlowOn = Boolean(cfg.eyeGlowWhite);
  const isTailFireOn = Boolean(cfg.eyeTailFire);
  const rawEyeColor = cfg.eyeColor;
  const rawEyeGlowColor = cfg.eyeGlowColor;
  const eyeScaleMult = clamp(cfg.eyeScale, 0.5, 1.8);
  const eyeSpacingMult = clamp(cfg.eyeSpacing, 0.6, 1.6);
  const glowMult = clamp(cfg.glowIntensity, 0, 2.5);
  const fireLenMult = clamp(cfg.fireLength, 0.2, 2.5);
  const fireIntMult = clamp(cfg.fireIntensity, 0.1, 2.5);

  let coreRgb: RgbColor = [18, 22, 42];
  let ambientRgb: RgbColor = [56, 189, 248];
  let isWhiteCore = false;

  if (rawEyeColor && rawEyeColor !== 'auto') {
    const parsed = hexToRgb(rawEyeColor);
    const isNearlyWhite = parsed[0] > 235 && parsed[1] > 235 && parsed[2] > 235;
    if (isNearlyWhite) {
      isWhiteCore = true;
      coreRgb = [255, 255, 255];
    } else if (isGlowOn) {
      coreRgb = [
        Math.round(lerp(parsed[0], 255, 0.62)),
        Math.round(lerp(parsed[1], 255, 0.62)),
        Math.round(lerp(parsed[2], 255, 0.62)),
      ];
    } else {
      coreRgb = parsed;
    }
  } else if (isGlowOn) {
    isWhiteCore = true;
    coreRgb = [255, 255, 255];
  } else if (sf.emotion === 'dark') {
    coreRgb =
      cfg.darkVoidColor && cfg.darkVoidColor !== 'auto'
        ? hexToRgb(cfg.darkVoidColor)
        : [6, 8, 16];
  }

  if (rawEyeGlowColor && rawEyeGlowColor !== 'auto') {
    ambientRgb = hexToRgb(rawEyeGlowColor);
  } else if (rawEyeColor && rawEyeColor !== 'auto') {
    const parsed = hexToRgb(rawEyeColor);
    const isNearlyWhite = parsed[0] > 235 && parsed[1] > 235 && parsed[2] > 235;
    ambientRgb = isNearlyWhite ? [56, 189, 248] : parsed;
  }

  const coreCss = `rgb(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]})`;
  const eyeSpacing = (activeStyle === 'sharp' ? 6.8 : 5.4) * eyeSpacingMult;

  eyeGlowCtx.save();
  eyeGlowCtx.setTransform(
    EYE_FX_LOCAL_SCALE,
    0,
    0,
    EYE_FX_LOCAL_SCALE,
    EYE_FX_PAD_SPRITE * EYE_FX_LOCAL_SCALE,
    EYE_FX_PAD_SPRITE * EYE_FX_LOCAL_SCALE,
  );
  eyeGlowCtx.globalAlpha = eyeAlpha;

  for (let e = 0; e < 2; e++) {
    const isLeft = e === 0;
    const dirSign = isLeft ? -1 : 1;
    const ecx = sf.faceCenterX + dirSign * eyeSpacing;
    const ecy =
      activeStyle === 'curious' ? sf.faceCenterY + (isLeft ? 0.9 : -0.7) : sf.faceCenterY;

      const isSleepyCurve = activeStyle === 'auto' && sf.emotion === 'sleepy';
      const isWinkCurve = activeStyle === 'auto' && sf.emotion === 'wink' && !isLeft;

      if (isSleepyCurve || isWinkCurve) {
        eyeGlowCtx.save();
        eyeGlowCtx.lineCap = 'round';
        eyeGlowCtx.lineJoin = 'round';
        eyeGlowCtx.lineWidth = 1.9 * eyeScaleMult;
        eyeGlowCtx.strokeStyle = coreCss;
        if ((isGlowOn || isTailFireOn) && glowMult > 0.05) {
          eyeGlowCtx.shadowColor = `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0.85)`;
          eyeGlowCtx.shadowBlur = 7 * glowMult;
        }
        eyeGlowCtx.beginPath();
        if (isSleepyCurve) {
          eyeGlowCtx.moveTo(ecx - 3.3 * eyeScaleMult, ecy + 1.0);
          eyeGlowCtx.quadraticCurveTo(ecx, ecy + 3.8 * eyeScaleMult, ecx + 3.3 * eyeScaleMult, ecy + 1.0);
        } else {
          eyeGlowCtx.moveTo(ecx + 2.6 * eyeScaleMult, ecy - 2.3 * eyeScaleMult);
          eyeGlowCtx.lineTo(ecx - 2.4 * eyeScaleMult, ecy + 0.1);
          eyeGlowCtx.lineTo(ecx + 2.6 * eyeScaleMult, ecy + 2.2 * eyeScaleMult);
        }
        eyeGlowCtx.stroke();
        eyeGlowCtx.restore();
        continue;
      }

      if (isTailFireOn && fireIntMult > 0.05) {
        const info = traceSmoothEyePath(
          eyeGlowCtx,
          ecx,
          ecy,
          isLeft,
          activeStyle,
          sf.emotion,
          sf.blinkScaleY,
          sf.gazeYaw,
          eyeScaleMult,
          isGlowOn,
          rawEyeColor,
        );
        const rootX = lerp(ecx, info.tipX, 0.55);
        const rootY = lerp(ecy, info.tipY, 0.65);
        const windLagX = clamp(clothMidX * 0.22, -4.0, 4.0);

        eyeGlowCtx.save();
        eyeGlowCtx.globalCompositeOperation = 'lighter';
        for (const fl of TAIL_FIRE_STRANDS) {
          const samples = 15;
          for (let k = 0; k < samples; k++) {
            const u = k / (samples - 1);
            const wave =
              Math.sin(u * fl.freq - elapsed * fl.speed + fl.phase + e * 1.5) *
              1.35 *
              Math.pow(u, 0.85);
            const px = rootX + dirSign * (u * fl.len * fireLenMult) + windLagX * Math.pow(u, 1.35) + wave * 0.28;
            const py = rootY - Math.pow(u, 1.28) * fl.lift * fireLenMult + wave * 0.65;
            const rad = Math.max(0.35, fl.maxR * eyeScaleMult * Math.pow(1 - u, 0.82) * (0.85 + 0.15 * sf.blinkScaleY));
            const a = clamp(fl.alpha * Math.pow(1 - u, 1.15) * fireIntMult, 0, 0.85);
            if (a <= 0.008) continue;

            const hotMix = Math.pow(1 - u, 2.2);
            const rF = Math.round(lerp(ambientRgb[0], isWhiteCore ? 255 : coreRgb[0], hotMix));
            const gF = Math.round(lerp(ambientRgb[1], isWhiteCore ? 255 : coreRgb[1], hotMix));
            const bF = Math.round(lerp(ambientRgb[2], isWhiteCore ? 255 : coreRgb[2], hotMix));
            const puffGrad = eyeGlowCtx.createRadialGradient(px, py, rad * 0.08, px, py, rad * 1.65);
            puffGrad.addColorStop(0.0, `rgba(${rF}, ${gF}, ${bF}, ${a.toFixed(3)})`);
            puffGrad.addColorStop(0.48, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${(a * 0.55).toFixed(3)})`);
            puffGrad.addColorStop(1.0, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0)`);
            eyeGlowCtx.fillStyle = puffGrad;
            eyeGlowCtx.beginPath();
            eyeGlowCtx.arc(px, py, rad * 1.65, 0, Math.PI * 2);
            eyeGlowCtx.fill();
          }
        }

        for (let w = 0; w < 4; w++) {
          const wp = (elapsed * (1.65 + w * 0.35) + w * 0.27 + e * 0.45) % 1;
          const wx = info.tipX + dirSign * (4.0 + wp * 11.5 * fireLenMult) + windLagX * wp + Math.sin(elapsed * 8.5 + w * 2.1) * 1.15;
          const wy = info.tipY - (2.2 + wp * 11.5 * fireLenMult);
          const wr = (1.35 - wp * 0.95) * eyeScaleMult;
          const wa = clamp(Math.sin(wp * Math.PI) * 0.45 * fireIntMult, 0, 0.9);
          if (wr > 0.2 && wa > 0.01) {
            const spGrad = eyeGlowCtx.createRadialGradient(wx, wy, 0.1, wx, wy, wr * 1.7);
            spGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(wa * 0.9).toFixed(3)})`);
            spGrad.addColorStop(0.45, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${(wa * 0.65).toFixed(3)})`);
            spGrad.addColorStop(1.0, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0)`);
            eyeGlowCtx.fillStyle = spGrad;
            eyeGlowCtx.beginPath();
            eyeGlowCtx.arc(wx, wy, wr * 1.7, 0, Math.PI * 2);
            eyeGlowCtx.fill();
          }
        }
        eyeGlowCtx.restore();
      }

      if ((isGlowOn || isTailFireOn) && glowMult > 0.02) {
        const info = traceSmoothEyePath(
          eyeGlowCtx,
          ecx,
          ecy,
          isLeft,
          activeStyle,
          sf.emotion,
          sf.blinkScaleY,
          sf.gazeYaw,
          eyeScaleMult,
          isGlowOn,
          rawEyeColor,
        );
        const ambientRad = Math.max(info.rx, info.ry) * (1.7 + glowMult * 0.85);
        const ambGrad = eyeGlowCtx.createRadialGradient(ecx, ecy, Math.min(info.rx, info.ry) * 0.2, ecx, ecy, ambientRad);
        ambGrad.addColorStop(
          0.0,
          isWhiteCore
            ? `rgba(255, 255, 255, ${clamp(0.55 * glowMult, 0, 0.9).toFixed(3)})`
            : `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${clamp(0.5 * glowMult, 0, 0.85).toFixed(3)})`,
        );
        ambGrad.addColorStop(0.42, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${clamp(0.32 * glowMult, 0, 0.7).toFixed(3)})`);
        ambGrad.addColorStop(0.78, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${clamp(0.1 * glowMult, 0, 0.35).toFixed(3)})`);
        ambGrad.addColorStop(1.0, `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0)`);

        eyeGlowCtx.save();
        eyeGlowCtx.fillStyle = ambGrad;
        eyeGlowCtx.beginPath();
        eyeGlowCtx.arc(ecx, ecy, ambientRad, 0, Math.PI * 2);
        eyeGlowCtx.fill();
        eyeGlowCtx.restore();
      }

      eyeGlowCtx.save();
      const info = traceSmoothEyePath(
        eyeGlowCtx,
        ecx,
        ecy,
        isLeft,
        activeStyle,
        sf.emotion,
        sf.blinkScaleY,
        sf.gazeYaw,
        eyeScaleMult,
        isGlowOn,
        rawEyeColor,
      );
      if ((isGlowOn || isTailFireOn) && glowMult > 0.05) {
        eyeGlowCtx.shadowColor = `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0.92)`;
        eyeGlowCtx.shadowBlur = 5.5 * glowMult;
      }
      eyeGlowCtx.fillStyle = coreCss;
      eyeGlowCtx.fill();

      const isDarkVoidEyes = rawEyeColor === 'auto' && !isGlowOn && !isTailFireOn && sf.emotion === 'dark';
      const showGlints =
        !isGlowOn &&
        !isTailFireOn &&
        !isWhiteCore &&
        !isDarkVoidEyes &&
        (activeStyle === 'auto' || activeStyle === 'curious') &&
        sf.blinkScaleY > 0.45;

      if (showGlints) {
        eyeGlowCtx.shadowBlur = 0;
        const glint1X = ecx - info.rx * 0.28 + sf.gazeYaw * 0.65;
        const glint1Y = ecy - info.ry * 0.32 + sf.gazePitch * 0.55;
        eyeGlowCtx.fillStyle = 'rgba(244, 248, 255, 0.94)';
        eyeGlowCtx.beginPath();
        eyeGlowCtx.arc(glint1X, glint1Y, 1.05 * eyeScaleMult, 0, Math.PI * 2);
        eyeGlowCtx.fill();

        if (sf.emotion !== 'angry' && sf.blinkScaleY > 0.65) {
          const glint2X = ecx + info.rx * 0.28 + sf.gazeYaw * 0.35;
          const glint2Y = ecy + info.ry * 0.35 + sf.gazePitch * 0.35;
          eyeGlowCtx.fillStyle = 'rgba(186, 206, 255, 0.8)';
          eyeGlowCtx.beginPath();
          eyeGlowCtx.arc(glint2X, glint2Y, 0.65 * eyeScaleMult, 0, Math.PI * 2);
          eyeGlowCtx.fill();
        }
      }
      eyeGlowCtx.restore();
    }
  eyeGlowCtx.restore();
  return true;
}

export function renderFrontBatsOverlay(params: {
  frontBatsCtx: CanvasRenderingContext2D;
  frontBatsCanvas: HTMLCanvasElement;
  hadPixels: boolean;
  darkBlend: number;
  vanishAmount: number;
  elapsed: number;
  posX: number;
  posY: number;
  depthScale: number;
  batCount: number;
  batSpeed: number;
}): boolean {
  const {
    frontBatsCtx,
    frontBatsCanvas,
    hadPixels,
    darkBlend,
    vanishAmount,
    elapsed,
    posX,
    posY,
    depthScale,
    batCount,
    batSpeed,
  } = params;

  const hasFrontBats = darkBlend > 0.015 && vanishAmount < 0.72;
  if (!hasFrontBats) {
    if (hadPixels) {
      frontBatsCtx.clearRect(0, 0, frontBatsCanvas.width, frontBatsCanvas.height);
    }
    return false;
  }

  frontBatsCtx.clearRect(0, 0, frontBatsCanvas.width, frontBatsCanvas.height);
  frontBatsCtx.imageSmoothingEnabled = true;
  drawOrbitingBats(frontBatsCtx, {
    elapsed,
    ghostX: posX,
    ghostY: posY,
    depthScale,
    darkBlend,
    vanishAmount,
    batCount,
    batSpeed,
    layer: 'front',
  });
  return true;
}
