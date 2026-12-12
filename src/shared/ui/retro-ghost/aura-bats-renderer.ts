import {
  BLUR_PIXEL_RATIO,
  FX_PIXEL_RATIO,
  GRID_SIZE,
  HISTORY_FRAMES,
} from './constants';
import {
  buildFlameRampFromRgb,
  clamp,
  lerp,
  smoothstep,
  type RgbColor,
} from './palette';

export interface HistorySlot {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  speed: number;
  valid: boolean;
}

export type AngryUpdraftParticle =
  | {
      kind: 'streak';
      x: number;
      y: number;
      vx: number;
      vy: number;
      len: number;
      width: number;
      age: number;
      life: number;
      bright: number;
    }
  | {
      kind: 'flame';
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      stretchY: number;
      wiggleAmp: number;
      wiggleFreq: number;
      phase: number;
      age: number;
      life: number;
    };

export interface AuraUpdraftState {
  angryUpdraftParticles: AngryUpdraftParticle[];
  angrySpawnCooldown: number;
}

export function renderAngryUpdraftAura(params: {
  fxCtx: CanvasRenderingContext2D;
  state: AuraUpdraftState;
  dt: number;
  elapsed: number;
  ghostX: number;
  ghostY: number;
  depthScale: number;
  auraIntensity: number;
  auraMult: number;
  angryAuraRgb: RgbColor;
}): void {
  const {
    fxCtx,
    state,
    dt,
    elapsed,
    ghostX,
    ghostY,
    depthScale,
    auraIntensity,
    auraMult,
    angryAuraRgb,
  } = params;

  if (auraIntensity <= 0.015) return;

  const inv = 1 / FX_PIXEL_RATIO;
  const s = clamp(depthScale, 0.5, 1.65);
  const gx = ghostX * inv;
  const gy = ghostY * inv;
  const flame = buildFlameRampFromRgb(angryAuraRgb);

  state.angrySpawnCooldown -= dt;
  if (state.angrySpawnCooldown <= 0) {
    state.angrySpawnCooldown = 0.022;
    for (let k = 0; k < 2; k++) {
      state.angryUpdraftParticles.push({
        kind: 'streak',
        x: ghostX + (Math.random() - 0.5) * 145 * s,
        y: ghostY + (36 + Math.random() * 58) * s,
        vx: (Math.random() - 0.5) * 18 * s,
        vy: -(390 + Math.random() * 440) * s,
        len: (42 + Math.random() * 76) * s,
        width: (1.5 + Math.random() * 3.0) * s,
        age: 0,
        life: 0.24 + Math.random() * 0.2,
        bright: Math.random(),
      });
    }
    if (Math.random() < 0.78) {
      const flameSpread = (Math.random() - 0.5) * 98 * s;
      state.angryUpdraftParticles.push({
        kind: 'flame',
        x: ghostX + flameSpread,
        y: ghostY + (30 + Math.random() * 38) * s,
        vx: -flameSpread * 0.45 + (Math.random() - 0.5) * 28 * s,
        vy: -(160 + Math.random() * 210) * s,
        radius: (10 + Math.random() * 16) * s,
        stretchY: 1.7 + Math.random() * 1.1,
        wiggleAmp: (5 + Math.random() * 11) * s,
        wiggleFreq: 10 + Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        age: 0,
        life: 0.34 + Math.random() * 0.24,
      });
    }
  }

  fxCtx.save();
  fxCtx.globalCompositeOperation = 'lighter';

  const haloW = 78 * s * inv;
  const haloH = 112 * s * inv;
  fxCtx.save();
  fxCtx.translate(gx, gy - 14 * s * inv);
  fxCtx.scale(1.0, haloH / Math.max(1, haloW));
  const haloGrad = fxCtx.createRadialGradient(0, 0, 8 * s * inv, 0, 0, haloW);
  haloGrad.addColorStop(0.0, `rgba(${flame.bright[0]}, ${flame.bright[1]}, ${flame.bright[2]}, ${(0.24 * auraIntensity).toFixed(3)})`);
  haloGrad.addColorStop(0.45, `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(0.2 * auraIntensity).toFixed(3)})`);
  haloGrad.addColorStop(0.78, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, ${(0.1 * auraIntensity).toFixed(3)})`);
  haloGrad.addColorStop(1.0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
  fxCtx.fillStyle = haloGrad;
  fxCtx.beginPath();
  fxCtx.arc(0, 0, haloW, 0, Math.PI * 2);
  fxCtx.fill();
  fxCtx.restore();

  const auraLayers = [
    { scaleX: 1.16, scaleY: 1.18, speed: 11.5, alpha: 0.34, rgbMid: flame.deep, rgbTop: flame.mid },
    { scaleX: 0.96, scaleY: 1.02, speed: 14.5, alpha: 0.36, rgbMid: flame.mid, rgbTop: flame.bright },
    { scaleX: 0.76, scaleY: 0.84, speed: 17.5, alpha: 0.3, rgbMid: flame.bright, rgbTop: flame.core },
  ];

  for (let l = 0; l < auraLayers.length; l++) {
    const lay = auraLayers[l]!;
    const baseY = gy + 44 * s * inv;
    const topY = gy - 118 * s * lay.scaleY * inv;
    const halfW = 54 * s * lay.scaleX * inv;

    const flameGrad = fxCtx.createLinearGradient(gx, baseY, gx, topY);
    flameGrad.addColorStop(0.0, `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, 0)`);
    flameGrad.addColorStop(0.22, `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, ${(lay.alpha * 0.55 * auraIntensity).toFixed(3)})`);
    flameGrad.addColorStop(0.52, `rgba(${lay.rgbTop[0]}, ${lay.rgbTop[1]}, ${lay.rgbTop[2]}, ${(lay.alpha * auraIntensity).toFixed(3)})`);
    flameGrad.addColorStop(0.84, `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, ${(lay.alpha * 0.45 * auraIntensity).toFixed(3)})`);
    flameGrad.addColorStop(1.0, `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, 0)`);

    const pts: Array<{ x: number; y: number }> = [];
    const count = 13;
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const ang = lerp(Math.PI * 1.05, -Math.PI * 0.05, u);
      const topBias = Math.sin(u * Math.PI);
      const lick =
        Math.sin(elapsed * lay.speed + i * 2.15 + l * 1.9) * 0.22 +
        Math.cos(elapsed * (lay.speed * 0.65) - i * 3.1) * 0.14;
      const spikeBoost = i % 2 === 1 ? 1.18 + lick : 0.84 + lick * 0.55;
      const rx = halfW * (0.86 + (1 - topBias) * 0.22) * spikeBoost;
      const ry = (64 + topBias * 58) * s * lay.scaleY * spikeBoost * inv;
      const sway = Math.sin(elapsed * 8.5 + i * 1.3 + l) * 6 * s * topBias * inv;
      pts.push({
        x: gx + Math.cos(ang) * rx + sway,
        y: gy + 18 * s * inv - Math.sin(Math.max(0, ang)) * ry,
      });
    }

    fxCtx.save();
    fxCtx.fillStyle = flameGrad;
    fxCtx.beginPath();
    fxCtx.moveTo(gx - halfW * 0.68, baseY);
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i]!;
      if (i === 0) {
        fxCtx.quadraticCurveTo(gx - halfW * 0.92, gy + 24 * s * inv, pt.x, pt.y);
      } else {
        const prev = pts[i - 1]!;
        fxCtx.quadraticCurveTo(prev.x, prev.y, (prev.x + pt.x) * 0.5, (prev.y + pt.y) * 0.5);
      }
    }
    const lastPt = pts[pts.length - 1]!;
    fxCtx.quadraticCurveTo(lastPt.x, lastPt.y, gx + halfW * 0.68, baseY);
    fxCtx.lineTo(gx, baseY - 10 * s * inv);
    fxCtx.closePath();
    fxCtx.fill();
    fxCtx.restore();
  }

  for (let i = state.angryUpdraftParticles.length - 1; i >= 0; i--) {
    const p = state.angryUpdraftParticles[i]!;
    p.age += dt;
    if (p.age >= p.life) {
      state.angryUpdraftParticles.splice(i, 1);
      continue;
    }
    const t = p.age / p.life;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const alpha = t < 0.16 ? smoothstep(0, 0.16, t) : Math.pow(1 - smoothstep(0.18, 1, t), 1.25);

    if (p.kind === 'streak') {
      const sx = p.x * inv;
      const sy = p.y * inv;
      const len = p.len * (0.75 + t * 0.5) * inv;
      const grad = fxCtx.createLinearGradient(sx, sy + len, sx, sy);
      grad.addColorStop(0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
      grad.addColorStop(0.45, `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(alpha * 0.62 * clamp(auraMult, 0.2, 2.0)).toFixed(3)})`);
      grad.addColorStop(0.85, `rgba(${flame.core[0]}, ${flame.core[1]}, ${flame.core[2]}, ${(alpha * (0.55 + p.bright * 0.35)).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      fxCtx.strokeStyle = grad;
      fxCtx.lineWidth = Math.max(1, p.width * inv * (1 - t * 0.45));
      fxCtx.lineCap = 'round';
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy + len);
      fxCtx.lineTo(sx, sy);
      fxCtx.stroke();
    } else {
      const wiggleX = Math.sin(p.age * p.wiggleFreq + p.phase) * p.wiggleAmp * t;
      const sx = (p.x + wiggleX) * inv;
      const sy = p.y * inv;
      const rad = Math.max(1.5, p.radius * (1 - t * 0.58) * inv);
      fxCtx.save();
      fxCtx.translate(sx, sy);
      fxCtx.scale(0.68, p.stretchY);
      const grad = fxCtx.createRadialGradient(0, rad * 0.18, rad * 0.08, 0, 0, rad);
      grad.addColorStop(0.0, `rgba(${flame.core[0]}, ${flame.core[1]}, ${flame.core[2]}, ${(alpha * 0.78).toFixed(3)})`);
      grad.addColorStop(0.42, `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(alpha * 0.58).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, ${(alpha * 0.28).toFixed(3)})`);
      grad.addColorStop(1.0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
      fxCtx.fillStyle = grad;
      fxCtx.beginPath();
      fxCtx.arc(0, 0, rad, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    }
  }
  fxCtx.restore();
}

const BAT_PRESETS = [
  { rx: 64, ry: 18, yOff: -24, speed: 2.05, phase: 0.2, tilt: -0.22, flapSpeed: 15.5, size: 1.05 },
  { rx: 78, ry: 24, yOff: 4, speed: -1.75, phase: 1.65, tilt: 0.18, flapSpeed: 14.0, size: 0.95 },
  { rx: 56, ry: 15, yOff: -42, speed: 2.35, phase: 3.1, tilt: 0.14, flapSpeed: 17.0, size: 0.84 },
  { rx: 84, ry: 26, yOff: 22, speed: 1.6, phase: 4.35, tilt: -0.16, flapSpeed: 13.5, size: 1.0 },
  { rx: 70, ry: 20, yOff: -10, speed: -2.15, phase: 5.4, tilt: 0.25, flapSpeed: 16.2, size: 0.88 },
  { rx: 60, ry: 17, yOff: 32, speed: 1.9, phase: 0.9, tilt: 0.21, flapSpeed: 14.8, size: 0.9 },
  { rx: 88, ry: 25, yOff: -34, speed: -1.85, phase: 2.5, tilt: -0.19, flapSpeed: 15.2, size: 0.96 },
  { rx: 68, ry: 19, yOff: 12, speed: 2.25, phase: 3.8, tilt: 0.12, flapSpeed: 16.5, size: 0.82 },
  { rx: 76, ry: 22, yOff: -16, speed: -2.0, phase: 4.9, tilt: -0.24, flapSpeed: 14.4, size: 0.92 },
  { rx: 62, ry: 16, yOff: 26, speed: 1.7, phase: 5.9, tilt: 0.17, flapSpeed: 15.8, size: 0.86 },
] as const;

export function drawOrbitingBats(
  targetCtx: CanvasRenderingContext2D | null,
  params: {
    elapsed: number;
    ghostX: number;
    ghostY: number;
    depthScale: number;
    darkBlend: number;
    vanishAmount: number;
    batCount: number;
    batSpeed: number;
    layer: 'back' | 'front';
  },
): void {
  const count = Math.round(clamp(params.batCount, 0, 10));
  const speedMult = clamp(params.batSpeed, 0.1, 3.0);
  if (!targetCtx || count <= 0) return;

  const batVisibility = params.darkBlend * smoothstep(0.72, 0.06, params.vanishAmount);
  if (batVisibility <= 0.015) return;

  const s = clamp(params.depthScale, 0.48, 1.65);
  targetCtx.save();
  targetCtx.imageSmoothingEnabled = true;

  for (let i = 0; i < count; i++) {
    const b = BAT_PRESETS[i % BAT_PRESETS.length]!;
    const ang = params.elapsed * b.speed * speedMult + b.phase;
    const depth = Math.sin(ang);
    if (params.layer === 'back' && depth >= 0) continue;
    if (params.layer === 'front' && depth < 0) continue;

    const ox = Math.cos(ang) * b.rx * s;
    const oy = depth * b.ry * s + b.yOff * s + Math.sin(params.elapsed * 3.2 + b.phase) * 4 * s;
    const bx = params.ghostX + ox * Math.cos(b.tilt) - oy * Math.sin(b.tilt);
    const by = params.ghostY + ox * Math.sin(b.tilt) + oy * Math.cos(b.tilt);

    const persp = 0.8 + depth * 0.22;
    const bs = s * b.size * persp * (0.72 + 0.28 * batVisibility);
    const flap = Math.sin(params.elapsed * b.flapSpeed + b.phase * 2.1);
    const wingSpan = (12.5 - Math.abs(flap) * 2.4) * bs;
    const wingTipY = (-4.5 + flap * 6.2) * bs;
    const wingMidY = (-5.5 + flap * 2.8) * bs;
    const alpha = clamp(batVisibility * (0.82 + depth * 0.16), 0, 0.96);

    targetCtx.save();
    targetCtx.translate(bx, by);
    targetCtx.rotate(Math.cos(ang) * (b.speed > 0 ? 0.14 : -0.14));
    targetCtx.fillStyle = `rgba(8, 10, 22, ${alpha.toFixed(3)})`;
    targetCtx.strokeStyle = `rgba(129, 140, 248, ${(alpha * 0.48).toFixed(3)})`;
    targetCtx.lineWidth = Math.max(0.8, 1.05 * bs);
    targetCtx.lineJoin = 'round';

    targetCtx.beginPath();
    targetCtx.moveTo(-2.4 * bs, -2.2 * bs);
    targetCtx.lineTo(-2.9 * bs, -5.4 * bs);
    targetCtx.lineTo(-0.9 * bs, -3.3 * bs);
    targetCtx.lineTo(0.9 * bs, -3.3 * bs);
    targetCtx.lineTo(2.9 * bs, -5.4 * bs);
    targetCtx.lineTo(2.4 * bs, -2.2 * bs);
    targetCtx.quadraticCurveTo(wingSpan * 0.56, wingMidY, wingSpan, wingTipY);
    targetCtx.quadraticCurveTo(wingSpan * 0.74, wingTipY + 3.6 * bs, wingSpan * 0.52, 2.2 * bs);
    targetCtx.quadraticCurveTo(wingSpan * 0.3, 1.0 * bs, 1.9 * bs, 3.4 * bs);
    targetCtx.lineTo(0, 4.7 * bs);
    targetCtx.lineTo(-1.9 * bs, 3.4 * bs);
    targetCtx.quadraticCurveTo(-wingSpan * 0.3, 1.0 * bs, -wingSpan * 0.52, 2.2 * bs);
    targetCtx.quadraticCurveTo(-wingSpan * 0.74, wingTipY + 3.6 * bs, -wingSpan, wingTipY);
    targetCtx.quadraticCurveTo(-wingSpan * 0.56, wingMidY, -2.4 * bs, -2.2 * bs);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();

    targetCtx.fillStyle = `rgba(226, 232, 255, ${(alpha * 0.92).toFixed(3)})`;
    const eyeR = Math.max(0.65, 0.85 * bs);
    targetCtx.beginPath();
    targetCtx.arc(-1.05 * bs, -1.35 * bs, eyeR, 0, Math.PI * 2);
    targetCtx.arc(1.05 * bs, -1.35 * bs, eyeR, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.restore();
  }
  targetCtx.restore();
}

export function renderMotionAndHeatBlur(params: {
  blurCtx: CanvasRenderingContext2D;
  blurCanvas: HTMLCanvasElement;
  spriteCanvas: HTMLCanvasElement;
  tintCanvas: HTMLCanvasElement | null;
  tintCtx: CanvasRenderingContext2D | null;
  fxState: { blurHadPixels: boolean };
  historyBuffers: HistorySlot[];
  historyHead: number;
  baseSizePx: number;
  totalMotion: number;
  motionBlurMult: number;
  angryBlend: number;
  vanishAmount: number;
  auraHeat: number;
  angryAuraRgb: RgbColor;
  elapsed: number;
  posX: number;
  posY: number;
  tiltDeg: number;
  scaleX: number;
  scaleY: number;
  depthScale: number;
}): void {
  const {
    blurCtx,
    blurCanvas,
    spriteCanvas,
    tintCanvas,
    tintCtx,
    fxState,
    historyBuffers,
    historyHead,
    baseSizePx,
    totalMotion,
    motionBlurMult,
    angryBlend,
    vanishAmount,
    auraHeat,
    angryAuraRgb,
    elapsed,
    posX,
    posY,
    tiltDeg,
    scaleX,
    scaleY,
    depthScale,
  } = params;

  const blurMult = clamp(motionBlurMult, 0, 2.5);
  const motionFade = smoothstep(95, 290, totalMotion) * blurMult;
  const angryUpBlur = angryBlend * smoothstep(0.8, 0.1, vanishAmount) * auraHeat;

  if (motionFade <= 0.01 && angryUpBlur <= 0.02) {
    if (fxState.blurHadPixels) {
      blurCtx.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
      fxState.blurHadPixels = false;
    }
    return;
  }

  blurCtx.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
  fxState.blurHadPixels = true;
  blurCtx.imageSmoothingEnabled = true;
  const invB = 1 / BLUR_PIXEL_RATIO;
  const drawDim = baseSizePx * invB;

  if (motionFade > 0.01) {
    const subSteps = 14;
    for (let age = 1; age < HISTORY_FRAMES - 1; age++) {
      const idxA = (historyHead - 1 - age + HISTORY_FRAMES) % HISTORY_FRAMES;
      const idxB = (historyHead - age + HISTORY_FRAMES) % HISTORY_FRAMES;
      const snapA = historyBuffers[idxA];
      const snapB = historyBuffers[idxB];
      if (!snapA || !snapB || !snapA.valid || !snapB.valid) continue;

      for (let s = 0; s < subSteps; s++) {
        const frac = s / subSteps;
        const ix = lerp(snapA.x, snapB.x, frac);
        const iy = lerp(snapA.y, snapB.y, frac);
        const irot = lerp(snapA.rot, snapB.rot, frac);
        const isx = lerp(snapA.sx, snapB.sx, frac);
        const isy = lerp(snapA.sy, snapB.sy, frac);

        const continuousAge = age - frac;
        const falloff = Math.pow(1 - continuousAge / HISTORY_FRAMES, 1.85);
        const alpha = clamp(motionFade * (totalMotion / 1250) * falloff * 0.048, 0, 0.075);
        if (alpha < 0.003) continue;

        blurCtx.save();
        blurCtx.globalAlpha = alpha;
        blurCtx.translate(ix * invB, iy * invB);
        blurCtx.rotate(irot);
        blurCtx.scale(isx, isy);
        blurCtx.drawImage(snapA.canvas, -drawDim * 0.5, -drawDim * 0.5, drawDim, drawDim);
        blurCtx.restore();
      }
    }
  }

  if (angryUpBlur > 0.02 && tintCanvas && tintCtx) {
    tintCtx.globalCompositeOperation = 'source-over';
    tintCtx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
    tintCtx.drawImage(spriteCanvas, 0, 0);
    tintCtx.globalCompositeOperation = 'source-atop';
    tintCtx.fillStyle = `rgba(${angryAuraRgb[0]}, ${angryAuraRgb[1]}, ${angryAuraRgb[2]}, 0.72)`;
    tintCtx.fillRect(0, 0, GRID_SIZE, GRID_SIZE);
    tintCtx.globalCompositeOperation = 'source-over';

    const microLayers = 22;
    const driftPulse = (elapsed * 3.6) % 1;
    blurCtx.save();
    blurCtx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < microLayers; k++) {
      const frac = (k + driftPulse * 0.35) / microLayers;
      const liftPx = frac * 46 * depthScale;
      const swayPx = Math.sin(elapsed * 9 + frac * 4.5) * 1.6 * depthScale;
      const env = Math.sin(frac * Math.PI) * Math.pow(1 - frac, 1.15);
      const alpha = env * 0.068 * angryUpBlur;
      if (alpha < 0.003) continue;

      blurCtx.save();
      blurCtx.globalAlpha = alpha;
      blurCtx.translate((posX + swayPx) * invB, (posY - liftPx) * invB);
      blurCtx.rotate((tiltDeg * Math.PI) / 180);
      blurCtx.scale(scaleX * (1 + frac * 0.05), scaleY * (1 + frac * 0.24));
      blurCtx.drawImage(tintCanvas, -drawDim * 0.5, -drawDim * 0.5, drawDim, drawDim);
      blurCtx.restore();
    }
    blurCtx.restore();
  }
}
