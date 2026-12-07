import { clamp, lerp, smoothstep } from './palette';

export type SmokeBurstMode = 'dash' | 'brake' | 'spoof';

interface PuffLobe {
  ox: number;
  oy: number;
  rScale: number;
}

type SmokeParticle =
  | {
      kind: 'wind';
      x: number;
      y: number;
      vx: number;
      vy: number;
      angle: number;
      length: number;
      age: number;
      life: number;
    }
  | {
      kind: 'ring';
      x: number;
      y: number;
      vx: number;
      vy: number;
      angle: number;
      radius: number;
      maxRadius: number;
      age: number;
      life: number;
    }
  | {
      kind: 'puff';
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      lobes: readonly PuffLobe[];
      age: number;
      life: number;
    };

export interface SmokeFxState {
  particles: SmokeParticle[];
  hadPixels: boolean;
}

const OUTLINE_COLOR = '#5C63B8';
const SHADOW_FILL = '#B9C3FF';
const WHITE_FILL = '#FFFFFF';
export const FX_PIXEL_RATIO = 2;

export function createSmokeFxState(): SmokeFxState {
  return { particles: [], hadPixels: false };
}

/**
 * Spawns cel-shaded retro smoke bursts (ring, multi-lobe cloud puffs, and wind streaks).
 */
export function spawnAnimeSmokeBurst(
  fxState: SmokeFxState,
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  depthScale = 1,
  mode: SmokeBurstMode = 'dash',
): void {
  const mag = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / mag;
  const ny = dirY / mag;
  const px = -ny;
  const py = nx;
  const s = clamp(depthScale, 0.45, 1.6);
  const baseAngle = Math.atan2(ny, nx);

  if (mode === 'dash' || mode === 'spoof') {
    fxState.particles.push({
      kind: 'ring',
      x: originX - nx * 10 * s,
      y: originY - ny * 10 * s,
      vx: -nx * (mode === 'spoof' ? 34 : 58) * s,
      vy: -ny * (mode === 'spoof' ? 34 : 58) * s,
      angle: baseAngle,
      radius: (mode === 'spoof' ? 22 : 15) * s,
      maxRadius: (mode === 'spoof' ? 54 : 34) * s,
      age: 0,
      life: mode === 'spoof' ? 0.56 : 0.42,
    });
  }

  const puffCount = mode === 'spoof' ? 7 : mode === 'dash' ? 5 : 3;
  for (let i = 0; i < puffCount; i++) {
    const spread = (Math.random() - 0.5) * (mode === 'spoof' ? 6.28 : 1.75);
    const speed = (mode === 'spoof' ? 55 + Math.random() * 115 : 42 + Math.random() * 98) * s;
    const emitAngle = mode === 'spoof' ? spread : baseAngle + Math.PI + spread;
    const r = (mode === 'brake' ? 7 + Math.random() * 6 : 9 + Math.random() * 10) * s;

    const lobes: PuffLobe[] = [
      { ox: 0, oy: 0, rScale: 1.0 },
      {
        ox: (Math.random() > 0.5 ? 1 : -1) * r * (0.55 + Math.random() * 0.25),
        oy: r * (0.12 + Math.random() * 0.22),
        rScale: 0.68 + Math.random() * 0.16,
      },
      {
        ox: (Math.random() - 0.5) * r * 0.75,
        oy: -r * (0.45 + Math.random() * 0.2),
        rScale: 0.58 + Math.random() * 0.18,
      },
    ];

    fxState.particles.push({
      kind: 'puff',
      x: originX + px * (Math.random() - 0.5) * 26 * s - nx * 8 * s,
      y: originY + py * (Math.random() - 0.5) * 22 * s - ny * 8 * s,
      vx: Math.cos(emitAngle) * speed,
      vy: Math.sin(emitAngle) * speed - 12 * s,
      radius: r,
      lobes,
      age: 0,
      life: (mode === 'spoof' ? 0.58 : 0.44) + Math.random() * 0.18,
    });
  }

  const streakCount = mode === 'brake' ? 1 : 3;
  for (let i = 0; i < streakCount; i++) {
    const side = (Math.random() - 0.5) * 52 * s;
    fxState.particles.push({
      kind: 'wind',
      x: originX + px * side,
      y: originY + py * side,
      vx: -nx * (110 + Math.random() * 75) * s,
      vy: -ny * (110 + Math.random() * 75) * s,
      angle: baseAngle,
      length: (18 + Math.random() * 20) * s,
      age: 0,
      life: 0.24 + Math.random() * 0.1,
    });
  }
}

function drawPuffLobesLayer(
  ctx: CanvasRenderingContext2D,
  lobes: readonly PuffLobe[],
  fillStyle: string,
  sx: number,
  sy: number,
  baseR: number,
  popScale: number,
  inv: number,
  options?: { radiusOffset?: number; radiusMult?: number; shiftFactor?: readonly [number, number] },
): void {
  ctx.fillStyle = fillStyle;
  const radiusOffset = options?.radiusOffset ?? 0;
  const radiusMult = options?.radiusMult ?? 1;
  const [shiftX, shiftY] = options?.shiftFactor ?? [0, 0];

  for (const lb of lobes) {
    const lr = baseR * lb.rScale;
    ctx.beginPath();
    ctx.arc(
      sx + lb.ox * popScale * inv - lr * shiftX,
      sy + lb.oy * popScale * inv - lr * shiftY,
      lr * radiusMult + radiusOffset,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawSmokeRing(
  ctx: CanvasRenderingContext2D,
  p: Extract<SmokeParticle, { kind: 'ring' }>,
  t: number,
  inv: number,
): void {
  const sx = p.x * inv;
  const sy = p.y * inv;
  const rad = lerp(p.radius, p.maxRadius, 1 - Math.pow(1 - t, 3)) * inv;
  const rx = Math.max(1.5, rad * 0.42);
  const ry = Math.max(2.5, rad);
  const lobes = 8;

  ctx.translate(sx, sy);
  ctx.rotate(p.angle);

  const traceScallopRing = (scaleR: number) => {
    ctx.beginPath();
    const steps = 28;
    for (let k = 0; k <= steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      const wave = 1 + Math.sin(a * lobes) * 0.12;
      const pxR = Math.cos(a) * rx * wave * scaleR;
      const pyR = Math.sin(a) * ry * wave * scaleR;
      if (k === 0) ctx.moveTo(pxR, pyR);
      else ctx.lineTo(pxR, pyR);
    }
    ctx.closePath();
  };

  const ringThick = Math.max(1.4, (4.8 - t * 2.8) * (inv * 1.1));
  traceScallopRing(1.0);
  ctx.strokeStyle = OUTLINE_COLOR;
  ctx.lineWidth = ringThick + 2.2;
  ctx.stroke();

  traceScallopRing(1.0);
  ctx.strokeStyle = SHADOW_FILL;
  ctx.lineWidth = ringThick;
  ctx.stroke();

  ctx.translate(-0.7, -0.7);
  traceScallopRing(0.98);
  ctx.strokeStyle = WHITE_FILL;
  ctx.lineWidth = Math.max(1, ringThick * 0.56);
  ctx.stroke();
}

export function updateAndDrawAnimeSmoke(
  fxState: SmokeFxState,
  fxCtx: CanvasRenderingContext2D | null,
  fxCanvas: HTMLCanvasElement | null,
  dt: number,
): void {
  if (!fxCtx || !fxCanvas) return;

  if (fxState.particles.length === 0) {
    if (fxState.hadPixels) {
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      fxState.hadPixels = false;
    }
    return;
  }

  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  fxState.hadPixels = true;

  const inv = 1 / FX_PIXEL_RATIO;

  for (let i = fxState.particles.length - 1; i >= 0; i--) {
    const p = fxState.particles[i]!;
    p.age += dt;
    if (p.age >= p.life) {
      fxState.particles.splice(i, 1);
      continue;
    }

    const t = p.age / p.life;
    const drag = Math.pow(0.06, dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const popScale =
      t < 0.22
        ? smoothstep(0, 0.22, t) * 1.12
        : t > 0.62
          ? 1.0 - smoothstep(0.62, 1.0, t) * 0.92
          : lerp(1.12, 1.0, (t - 0.22) / 0.4);
    const alpha = t > 0.72 ? 1.0 - (t - 0.72) / 0.28 : 1.0;

    fxCtx.save();
    fxCtx.globalAlpha = clamp(alpha, 0, 1);

    if (p.kind === 'wind') {
      const sx = p.x * inv;
      const sy = p.y * inv;
      const len = p.length * inv * (1 - t * 0.45);
      fxCtx.strokeStyle = t < 0.45 ? WHITE_FILL : SHADOW_FILL;
      fxCtx.lineWidth = 1.25;
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy);
      fxCtx.lineTo(sx - Math.cos(p.angle) * len, sy - Math.sin(p.angle) * len);
      fxCtx.stroke();
    } else if (p.kind === 'ring') {
      drawSmokeRing(fxCtx, p, t, inv);
    } else {
      const sx = p.x * inv;
      const sy = p.y * inv;
      const baseR = p.radius * popScale * inv;
      if (baseR > 0.9) {
        drawPuffLobesLayer(fxCtx, p.lobes, OUTLINE_COLOR, sx, sy, baseR, popScale, inv, {
          radiusOffset: 1.35,
        });
        drawPuffLobesLayer(fxCtx, p.lobes, SHADOW_FILL, sx, sy, baseR, popScale, inv);
        drawPuffLobesLayer(fxCtx, p.lobes, WHITE_FILL, sx, sy, baseR, popScale, inv, {
          radiusMult: 0.85,
          shiftFactor: [0.18, 0.22],
        });

        fxCtx.strokeStyle = OUTLINE_COLOR;
        fxCtx.lineWidth = 1;
        fxCtx.beginPath();
        fxCtx.arc(
          sx - baseR * 0.08,
          sy - baseR * 0.04,
          baseR * 0.45,
          Math.PI * 1.15,
          Math.PI * 1.72,
        );
        fxCtx.stroke();
      }
    }

    fxCtx.restore();
  }
}
