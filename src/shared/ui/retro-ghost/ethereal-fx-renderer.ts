import { FX_PIXEL_RATIO } from './constants';
import {
  renderAngryUpdraftAura,
  type AngryUpdraftParticle,
} from './aura-bats-renderer';
import { clamp, hexToRgb, lerp, smoothstep, type RgbColor } from './palette';

export interface CloudLobe {
  ox: number;
  oy: number;
  rScale: number;
  lightBias: number;
}

export type MistParticle =
  | {
      kind: 'cloud';
      x: number;
      y: number;
      vx: number;
      vy: number;
      angle: number;
      spin: number;
      radius: number;
      stretch: number;
      lobes: CloudLobe[];
      curlAmp: number;
      curlFreq: number;
      phase: number;
      age: number;
      life: number;
    }
  | {
      kind: 'orb';
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      wobbleAmp: number;
      phase: number;
      age: number;
      life: number;
    };

export interface BreadcrumbNode {
  x: number;
  y: number;
  radius: number;
  age: number;
  life: number;
  phase: number;
}

export interface EtherealFxState {
  mistParticles: MistParticle[];
  breadcrumbNodes: BreadcrumbNode[];
  angryUpdraftParticles: AngryUpdraftParticle[];
  angrySpawnCooldown: number;
  fxHadPixels: boolean;
  blurHadPixels: boolean;
}

export function createEtherealFxState(): EtherealFxState {
  return {
    mistParticles: [],
    breadcrumbNodes: [],
    angryUpdraftParticles: [],
    angrySpawnCooldown: 0,
    fxHadPixels: false,
    blurHadPixels: false,
  };
}

export function spawnEtherealWake(params: {
  fxState: EtherealFxState;
  originX: number;
  originY: number;
  dirX: number;
  dirY: number;
  depthScale: number;
  mode: 'trail' | 'vanish-out' | 'reappear' | 'spoof';
  mistDensity: number;
}): void {
  const { fxState, originX, originY, dirX, dirY, depthScale, mode, mistDensity } = params;
  if (mistDensity <= 0.02) return;

  const mag = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / mag;
  const ny = dirY / mag;
  const px = -ny;
  const py = nx;
  const s = clamp(depthScale, 0.48, 1.65);
  const baseAngle = Math.atan2(ny, nx);

  if (mode === 'trail' || mode === 'vanish-out' || mode === 'reappear') {
    fxState.breadcrumbNodes.push({
      x: originX + (Math.random() - 0.5) * 8 * s,
      y: originY + (Math.random() - 0.5) * 8 * s,
      radius: (mode === 'trail' ? 24 : 32) * s * lerp(0.7, 1.25, mistDensity * 0.5),
      age: 0,
      life: mode === 'trail' ? 0.62 : 0.58,
      phase: Math.random() * Math.PI * 2,
    });
    if (fxState.breadcrumbNodes.length > 44) fxState.breadcrumbNodes.shift();
  }

  const rawWisp = mode === 'vanish-out' ? 8 : mode === 'reappear' || mode === 'spoof' ? 7 : 3;
  const wispCount = Math.max(1, Math.round(rawWisp * mistDensity));

  for (let i = 0; i < wispCount; i++) {
    const lateral = (Math.random() - 0.5) * (mode === 'trail' ? 28 : 44) * s;
    const backOffset = (Math.random() * 14 + 2) * s;
    const driftAngle =
      mode === 'reappear'
        ? (i / wispCount) * Math.PI * 2 + Math.random() * 0.45
        : baseAngle + Math.PI + (Math.random() - 0.5) * 1.1;

    const driftSpeed =
      mode === 'trail'
        ? (14 + Math.random() * 34) * s
        : mode === 'reappear'
          ? (28 + Math.random() * 48) * s
          : (36 + Math.random() * 68) * s;

    const baseRadius =
      (mode === 'trail' ? 20 + Math.random() * 16 : 26 + Math.random() * 20) * s;

    const lobes: CloudLobe[] = [
      { ox: 0, oy: 0, rScale: 1.0, lightBias: 0.65 },
      {
        ox: (Math.random() - 0.5) * baseRadius * 0.85,
        oy: -baseRadius * (0.18 + Math.random() * 0.25),
        rScale: 0.72 + Math.random() * 0.22,
        lightBias: 0.9,
      },
      {
        ox: (Math.random() - 0.5) * baseRadius * 0.95,
        oy: baseRadius * (0.14 + Math.random() * 0.24),
        rScale: 0.78 + Math.random() * 0.22,
        lightBias: 0.35,
      },
    ];

    fxState.mistParticles.push({
      kind: 'cloud',
      x: originX - nx * backOffset + px * lateral,
      y: originY - ny * backOffset + py * lateral,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed - 10 * s,
      angle: baseAngle + (Math.random() - 0.5) * 0.45,
      spin: (Math.random() - 0.5) * 0.9,
      radius: baseRadius,
      stretch: mode === 'trail' ? 1.28 + Math.random() * 0.25 : 1.12 + Math.random() * 0.2,
      lobes,
      curlAmp: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 16) * s,
      curlFreq: 4.2 + Math.random() * 3.0,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      life: (mode === 'trail' ? 0.54 : 0.72) + Math.random() * 0.26,
    });
  }

  const rawOrb =
    mode === 'vanish-out'
      ? 5
      : mode === 'reappear' || mode === 'spoof'
        ? 4
        : Math.random() < 0.72
          ? 1
          : 0;
  const orbCount = Math.round(rawOrb * mistDensity);

  for (let i = 0; i < orbCount; i++) {
    const lateral = (Math.random() - 0.5) * 48 * s;
    const speed = (18 + Math.random() * 48) * s;
    const emitAngle = baseAngle + Math.PI + (Math.random() - 0.5) * 1.45;
    fxState.mistParticles.push({
      kind: 'orb',
      x: originX - nx * (6 + Math.random() * 18) * s + px * lateral,
      y: originY - ny * (6 + Math.random() * 18) * s + py * lateral,
      vx: Math.cos(emitAngle) * speed,
      vy: Math.sin(emitAngle) * speed - (8 + Math.random() * 12) * s,
      radius: (5.5 + Math.random() * 6.5) * s,
      wobbleAmp: (4 + Math.random() * 6) * s,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      life: 0.52 + Math.random() * 0.36,
    });
  }
}

function drawSoftCloudPuff(
  fxCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rad: number,
  rgbLit: RgbColor,
  rgbMid: RgbColor,
  rgbHaze: RgbColor,
  opacity: number,
  lightBias = 0.6,
): void {
  if (rad < 1.2 || opacity <= 0.008) return;
  const rCore = Math.round(lerp(rgbMid[0], rgbLit[0], lightBias));
  const gCore = Math.round(lerp(rgbMid[1], rgbLit[1], lightBias));
  const bCore = Math.round(lerp(rgbMid[2], rgbLit[2], lightBias));

  const grad = fxCtx.createRadialGradient(x - rad * 0.16, y - rad * 0.18, rad * 0.05, x, y, rad);
  grad.addColorStop(0.0, `rgba(${rCore}, ${gCore}, ${bCore}, ${(opacity * 0.82).toFixed(3)})`);
  grad.addColorStop(0.36, `rgba(${rgbMid[0]}, ${rgbMid[1]}, ${rgbMid[2]}, ${(opacity * 0.56).toFixed(3)})`);
  grad.addColorStop(0.72, `rgba(${rgbHaze[0]}, ${rgbHaze[1]}, ${rgbHaze[2]}, ${(opacity * 0.22).toFixed(3)})`);
  grad.addColorStop(1.0, `rgba(${rgbHaze[0]}, ${rgbHaze[1]}, ${rgbHaze[2]}, 0)`);

  fxCtx.fillStyle = grad;
  fxCtx.beginPath();
  fxCtx.arc(x, y, rad, 0, Math.PI * 2);
  fxCtx.fill();
}

export function updateAndDrawEtherealMist(params: {
  fxCtx: CanvasRenderingContext2D;
  fxCanvas: HTMLCanvasElement;
  fxState: EtherealFxState;
  dt: number;
  elapsed: number;
  ghostX: number;
  ghostY: number;
  depthScale: number;
  angryBlend: number;
  vanishAmount: number;
  mistDensity: number;
  auraHeat: number;
  smokeColor: string;
  bodyRgb: RgbColor;
  angryAuraRgb: RgbColor;
}): void {
  const {
    fxCtx,
    fxCanvas,
    fxState,
    dt,
    elapsed,
    ghostX,
    ghostY,
    depthScale,
    angryBlend,
    vanishAmount,
    smokeColor,
    bodyRgb,
    angryAuraRgb,
  } = params;

  const mistMult = clamp(params.mistDensity, 0, 2.5);
  const auraMult = clamp(params.auraHeat, 0, 2.5);
  const auraIntensity = angryBlend * auraMult * smoothstep(0.85, 0.1, vanishAmount);

  if (
    fxState.mistParticles.length === 0 &&
    fxState.breadcrumbNodes.length === 0 &&
    fxState.angryUpdraftParticles.length === 0 &&
    auraIntensity <= 0.01
  ) {
    if (fxState.fxHadPixels) {
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      fxState.fxHadPixels = false;
    }
    return;
  }

  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  fxState.fxHadPixels = true;
  fxCtx.imageSmoothingEnabled = true;

  const inv = 1 / FX_PIXEL_RATIO;
  const smokeBase: RgbColor =
    smokeColor && smokeColor !== 'auto'
      ? hexToRgb(smokeColor)
      : [Math.round(bodyRgb[0]), Math.round(bodyRgb[1]), Math.round(bodyRgb[2])];

  const rgbLit: RgbColor = [
    clamp(smokeBase[0] + 18, 0, 255),
    clamp(smokeBase[1] + 18, 0, 255),
    clamp(smokeBase[2] + 16, 0, 255),
  ];
  const rgbMid: RgbColor = [
    Math.round(smokeBase[0] * 0.8 + 14),
    Math.round(smokeBase[1] * 0.82 + 16),
    clamp(Math.round(smokeBase[2] * 0.92 + 20), 0, 255),
  ];
  const rgbHaze: RgbColor = [
    Math.round(smokeBase[0] * 0.46 + 18),
    Math.round(smokeBase[1] * 0.5 + 22),
    clamp(Math.round(smokeBase[2] * 0.72 + 32), 0, 255),
  ];

  for (let i = fxState.breadcrumbNodes.length - 1; i >= 0; i--) {
    const n = fxState.breadcrumbNodes[i]!;
    n.age += dt;
    n.y -= 9 * dt;
    if (n.age >= n.life) fxState.breadcrumbNodes.splice(i, 1);
  }

  if (fxState.breadcrumbNodes.length >= 2 && mistMult > 0.02) {
    for (let i = 0; i < fxState.breadcrumbNodes.length - 1; i++) {
      const a = fxState.breadcrumbNodes[i]!;
      const b = fxState.breadcrumbNodes[i + 1]!;
      const segDist = Math.hypot(b.x - a.x, b.y - a.y);
      if (segDist > 180) continue;
      const lifeF = Math.min(1 - a.age / a.life, 1 - b.age / b.life);
      if (lifeF <= 0.02) continue;
      const steps = Math.max(1, Math.min(6, Math.ceil(segDist / 13)));
      for (let s = 0; s < steps; s++) {
        const f = s / steps;
        const px = lerp(a.x, b.x, f) * inv;
        const py = lerp(a.y, b.y, f) * inv;
        const ageExpand = 1.0 + (1 - lifeF) * 0.48;
        const rad = lerp(a.radius, b.radius, f) * ageExpand * (0.45 + lifeF * 0.55) * inv;
        const alpha = clamp(Math.pow(lifeF, 1.35) * 0.24 * mistMult, 0, 0.45);
        drawSoftCloudPuff(fxCtx, px, py, rad, rgbLit, rgbMid, rgbHaze, alpha, 0.55);
      }
    }
  }

  for (let i = fxState.mistParticles.length - 1; i >= 0; i--) {
    const p = fxState.mistParticles[i]!;
    p.age += dt;
    if (p.age >= p.life) {
      fxState.mistParticles.splice(i, 1);
      continue;
    }
    const t = p.age / p.life;
    const drag = Math.pow(0.11, dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    fxCtx.save();
    if (p.kind === 'cloud') {
      const curl = Math.sin(p.age * p.curlFreq + p.phase) * p.curlAmp * t;
      const sx = (p.x - Math.sin(p.angle) * curl) * inv;
      const sy = (p.y + Math.cos(p.angle) * curl) * inv;
      const expand = 0.72 + smoothstep(0, 0.55, t) * 0.78;
      const alpha =
        t < 0.16 ? smoothstep(0, 0.16, t) : Math.pow(1.0 - smoothstep(0.18, 1.0, t), 1.35);

      fxCtx.translate(sx, sy);
      fxCtx.rotate(p.angle + p.spin * p.age);
      fxCtx.scale(p.stretch, 1.0);
      for (const lb of p.lobes) {
        drawSoftCloudPuff(
          fxCtx,
          lb.ox * expand * inv,
          lb.oy * expand * inv,
          p.radius * lb.rScale * expand * inv,
          rgbLit,
          rgbMid,
          rgbHaze,
          clamp(alpha * 0.44 * mistMult, 0, 0.8),
          lb.lightBias,
        );
      }
    } else {
      const sx = (p.x + Math.sin(p.age * 3.8 + p.phase) * p.wobbleAmp * t) * inv;
      const sy = p.y * inv;
      const rad = Math.max(1.5, p.radius * (0.85 + t * 0.35) * inv);
      const alpha =
        t < 0.15 ? smoothstep(0, 0.15, t) : Math.pow(1.0 - smoothstep(0.22, 1.0, t), 1.3);
      drawSoftCloudPuff(
        fxCtx,
        sx,
        sy,
        rad * 1.35,
        rgbLit,
        rgbMid,
        rgbHaze,
        clamp(alpha * 0.58 * mistMult, 0, 0.85),
        0.85,
      );
    }
    fxCtx.restore();
  }

  renderAngryUpdraftAura({
    fxCtx,
    state: fxState,
    dt,
    elapsed,
    ghostX,
    ghostY,
    depthScale,
    auraIntensity,
    auraMult,
    angryAuraRgb,
  });
}
