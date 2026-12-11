import type { AmbientAudioSource } from './ambient-audio-source';

interface SmokePlume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  life: number;
  hueMix: number;
}

export interface FluidPointerState {
  x: number;
  active: boolean;
}

export type FluidWaveTone = 'cobalt' | 'obsidian';

export interface FluidRenderOptions {
  withBackdrop: boolean;
  tone?: FluidWaveTone;
  smokeCount?: number;
  disableCpuBlur?: boolean;
  pointer?: FluidPointerState;
  pulseEnergy?: number;
  /** Raises wave baseline up from the bottom edge (0..0.35), useful for compact square covers. */
  baseLiftRatio?: number;
  /** Multiplier for vertical crest excursion when waves undulate. */
  crestScale?: number;
}

interface FluidWavePalette {
  backdrop: readonly [string, string, string, string];
  sheenInner: (energy: number) => string;
  sheenOuter: string;
  deepVapor: ReadonlyArray<[number, string]>;
  beam: (alpha: number) => readonly [string, string, string];
  smokeA: (alpha: number) => readonly [string, string, string];
  smokeB: (alpha: number) => readonly [string, string, string];
  backWave: ReadonlyArray<[number, string]>;
  midWave: ReadonlyArray<[number, string]>;
  foregroundWave: ReadonlyArray<[number, string]>;
}

const FLUID_WAVE_PALETTES: Record<FluidWaveTone, FluidWavePalette> = {
  cobalt: {
    backdrop: ['#4f63f6', '#2840ec', '#1a2ee8', '#3e7bfa'],
    sheenInner: (energy) => `rgba(176, 198, 255, ${0.28 + energy * 0.2})`,
    sheenOuter: 'rgba(26, 46, 232, 0)',
    deepVapor: [
      [0.0, 'rgba(94, 114, 255, 0.42)'],
      [0.35, 'rgba(49, 72, 250, 0.54)'],
      [0.72, 'rgba(26, 46, 232, 0.46)'],
      [1.0, 'rgba(16, 28, 128, 0.34)'],
    ],
    beam: (alpha) => [
      `rgba(147, 227, 255, ${alpha * 0.48})`,
      `rgba(56, 152, 255, ${alpha * 0.24})`,
      'rgba(26, 46, 232, 0)',
    ],
    smokeA: (alpha) => [
      `rgba(148, 222, 255, ${alpha})`,
      `rgba(82, 152, 255, ${alpha * 0.42})`,
      'rgba(38, 83, 245, 0)',
    ],
    smokeB: (alpha) => [
      `rgba(186, 242, 255, ${alpha * 0.85})`,
      `rgba(98, 177, 255, ${alpha * 0.36})`,
      'rgba(49, 72, 250, 0)',
    ],
    backWave: [
      [0.0, 'rgba(130, 198, 255, 0.6)'],
      [0.42, 'rgba(72, 136, 255, 0.56)'],
      [0.78, 'rgba(38, 83, 245, 0.42)'],
      [1.0, 'rgba(26, 46, 232, 0.24)'],
    ],
    midWave: [
      [0.0, 'rgba(170, 234, 255, 0.8)'],
      [0.36, 'rgba(98, 177, 255, 0.7)'],
      [0.74, 'rgba(38, 83, 245, 0.44)'],
      [1.0, 'rgba(26, 46, 232, 0.22)'],
    ],
    foregroundWave: [
      [0.0, 'rgba(224, 253, 255, 0.86)'],
      [0.34, 'rgba(166, 234, 255, 0.64)'],
      [0.72, 'rgba(66, 144, 255, 0.36)'],
      [1.0, 'rgba(30, 58, 210, 0.16)'],
    ],
  },
  obsidian: {
    backdrop: ['#090b10', '#0c1018', '#111827', '#080a0f'],
    sheenInner: (energy) => `rgba(226, 232, 240, ${0.14 + energy * 0.14})`,
    sheenOuter: 'rgba(9, 11, 16, 0)',
    deepVapor: [
      [0.0, 'rgba(56, 78, 122, 0.28)'],
      [0.38, 'rgba(24, 34, 56, 0.48)'],
      [0.74, 'rgba(15, 20, 32, 0.56)'],
      [1.0, 'rgba(6, 8, 13, 0.68)'],
    ],
    beam: (alpha) => [
      `rgba(226, 234, 248, ${alpha * 0.34})`,
      `rgba(38, 58, 102, ${alpha * 0.28})`,
      'rgba(9, 11, 16, 0)',
    ],
    smokeA: (alpha) => [
      `rgba(236, 242, 252, ${alpha * 0.72})`,
      `rgba(51, 74, 124, ${alpha * 0.36})`,
      'rgba(10, 14, 22, 0)',
    ],
    smokeB: (alpha) => [
      `rgba(248, 250, 255, ${alpha * 0.65})`,
      `rgba(71, 85, 115, ${alpha * 0.3})`,
      'rgba(9, 11, 16, 0)',
    ],
    backWave: [
      [0.0, 'rgba(148, 163, 184, 0.3)'],
      [0.4, 'rgba(38, 56, 94, 0.42)'],
      [0.78, 'rgba(17, 24, 39, 0.5)'],
      [1.0, 'rgba(7, 9, 14, 0.4)'],
    ],
    midWave: [
      [0.0, 'rgba(226, 232, 240, 0.42)'],
      [0.36, 'rgba(62, 86, 138, 0.38)'],
      [0.74, 'rgba(20, 28, 46, 0.44)'],
      [1.0, 'rgba(8, 10, 15, 0.32)'],
    ],
    foregroundWave: [
      [0.0, 'rgba(248, 250, 252, 0.52)'],
      [0.34, 'rgba(148, 163, 184, 0.28)'],
      [0.72, 'rgba(28, 42, 74, 0.3)'],
      [1.0, 'rgba(8, 10, 15, 0.22)'],
    ],
  },
};

/**
 * Computes a proportional low-resolution backing canvas size so soft Gaussian
 * blur passes execute in a bounded pixel budget across mobile and desktop screens.
 */
export function computeFluidCanvasSize(
  logicalWidth: number,
  logicalHeight: number,
  maxWidth: number,
  maxHeight: number,
  minWidth = 64,
  minHeight = 48,
): { width: number; height: number } {
  const safeW = Math.max(1, logicalWidth);
  const safeH = Math.max(1, logicalHeight);
  const scale = Math.min(1, maxWidth / safeW, maxHeight / safeH);
  const width = Math.max(Math.min(minWidth, Math.round(safeW)), Math.round(safeW * scale));
  const height = Math.max(Math.min(minHeight, Math.round(safeH)), Math.round(safeH * scale));
  return { width, height };
}

function softCeiling(value: number, ceiling: number): number {
  if (value <= 0.02) return 0.02;
  return ceiling * Math.tanh(value / ceiling);
}

function createSmokePlumes(count: number): SmokePlume[] {
  return Array.from({ length: count }, (_, idx) => ({
    x: (idx + 0.5) / count,
    y: 0.74 + Math.random() * 0.22,
    vx: (Math.random() - 0.5) * 0.035,
    vy: -(0.055 + Math.random() * 0.09),
    rx: 0.065 + Math.random() * 0.055,
    ry: 0.14 + Math.random() * 0.12,
    life: Math.random(),
    hueMix: Math.random(),
  }));
}

function drawLiquidWave(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  values: Float32Array,
  baseYRatio: number,
  amplitudeScale: number,
  blurPx: number,
  gradientStops: ReadonlyArray<[number, string]>,
  phaseOffset: number,
  t: number,
  enableBlur: boolean,
) {
  ctx.save();
  const useCpuBlur = enableBlur && 'filter' in ctx;
  const scaledBlur = blurPx * Math.min(1, height / 210);
  if (useCpuBlur && scaledBlur > 0) {
    ctx.filter = `blur(${scaledBlur.toFixed(2)}px)`;
  }
  const edgePad = Math.max(24, Math.ceil(scaledBlur * 2));

  const count = values.length;
  const stepX = width / Math.max(1, count - 1);
  const pts: Array<{ x: number; y: number }> = [];
  let crestTopY = height;

  for (let i = 0; i < count; i++) {
    const swayX = Math.sin(t * 1.32 + i * 0.78 + phaseOffset) * Math.min(10, width * 0.028);
    const x = i * stepX + (i === 0 || i === count - 1 ? 0 : swayX);
    const hVal = Math.max(0.03, softCeiling(values[i] ?? 0.2, 1.38));
    const y = Math.max(2, height * baseYRatio - hVal * height * amplitudeScale);
    if (y < crestTopY) crestTopY = y;
    pts.push({ x, y });
  }

  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) {
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(-edgePad, height + edgePad);
  ctx.lineTo(-edgePad, first.y);

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (!p0 || !p1) continue;
    const cx1 = p0.x + (p1.x - p0.x) * 0.52;
    const cx2 = p0.x + (p1.x - p0.x) * 0.48;
    ctx.bezierCurveTo(cx1, p0.y, cx2, p1.y, p1.x, p1.y);
  }

  ctx.lineTo(width + edgePad, last.y);
  ctx.lineTo(width + edgePad, height + edgePad);
  ctx.closePath();

  const gradTop = Math.max(0, Math.min(height * 0.85, crestTopY - 14));
  const grad = ctx.createLinearGradient(0, gradTop, 0, height);
  for (const [stop, color] of gradientStops) {
    grad.addColorStop(stop, color);
  }
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.restore();
}

/** Shared fluid spring simulation and multi-layer liquid smoke canvas renderer. */
export class FluidWaveRenderer {
  private lobeCount: number;
  private heights: Float32Array;
  private velocities: Float32Array;
  private backHeights: Float32Array;
  private deepVaporHeights: Float32Array;
  private foregroundValues: Float32Array;
  private readonly smokePlumes: SmokePlume[];

  constructor(initialLobes = 11, smokeCount = 22) {
    this.lobeCount = initialLobes;
    this.heights = new Float32Array(initialLobes).fill(0.18);
    this.velocities = new Float32Array(initialLobes).fill(0);
    this.backHeights = new Float32Array(initialLobes).fill(0.28);
    this.deepVaporHeights = new Float32Array(initialLobes).fill(0.36);
    this.foregroundValues = new Float32Array(initialLobes);
    this.smokePlumes = createSmokePlumes(smokeCount);
  }

  setLobeCount(nextCount: number): void {
    if (nextCount === this.lobeCount) return;
    this.lobeCount = nextCount;
    this.heights = new Float32Array(nextCount).fill(0.18);
    this.velocities = new Float32Array(nextCount).fill(0);
    this.backHeights = new Float32Array(nextCount).fill(0.28);
    this.deepVaporHeights = new Float32Array(nextCount).fill(0.36);
    this.foregroundValues = new Float32Array(nextCount);
  }

  renderFrame(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    t: number,
    source: AmbientAudioSource,
    options: FluidRenderOptions,
  ): void {
    const { bands, energy, active } = source.sample(this.lobeCount, t);
    const activityScale = active ? 1.38 + energy * 0.58 : 1.14;
    const pointer = options.pointer;
    const pulseEnergy = options.pulseEnergy ?? 0;
    const baseLift = Math.max(0, Math.min(0.35, options.baseLiftRatio ?? 0));
    const crestScale = Math.max(0.5, options.crestScale ?? 1);
    const enableBlur = !options.disableCpuBlur;
    const palette = FLUID_WAVE_PALETTES[options.tone ?? 'cobalt'];

    for (let i = 0; i < this.lobeCount; i++) {
      const normX = i / Math.max(1, this.lobeCount - 1);
      const centerLift = Math.sin(normX * Math.PI);
      const meshWave =
        Math.sin(t * 2.45 + normX * 7.1) * (0.065 + energy * 0.12) +
        Math.cos(t * 1.72 - normX * 11.3) * (0.045 + energy * 0.085) +
        Math.sin(t * 3.9 + i * 1.87) * (0.025 + energy * 0.06);

      const rawTarget =
        (bands[i] ?? 0.2) * activityScale * (0.94 + centerLift * 0.28) +
        centerLift * energy * 0.24 +
        meshWave;
      let target = softCeiling(rawTarget, 1.24);

      if (pointer?.active) {
        const dist = Math.abs(normX - pointer.x);
        const ripple = Math.exp(-Math.pow(dist / 0.16, 2)) * 0.38;
        target = softCeiling(target + ripple, 1.3);
      }

      if (pulseEnergy > 0.01) {
        target = softCeiling(target + centerLift * pulseEnergy * 0.42, 1.32);
      }

      const curHeight = this.heights[i] ?? 0.2;
      const force = (target - curHeight) * 68;

      const left = i > 0 ? (this.heights[i - 1] ?? curHeight) : curHeight;
      const right = i < this.lobeCount - 1 ? (this.heights[i + 1] ?? curHeight) : curHeight;
      const neighborForce = ((left + right) * 0.5 - curHeight) * 16;

      const nextVel =
        ((this.velocities[i] ?? 0) + (force + neighborForce) * dt) * Math.exp(-8.6 * dt);
      this.velocities[i] = nextVel;
      const nextHeight = Math.max(0.05, softCeiling(curHeight + nextVel * dt, 1.28));
      this.heights[i] = nextHeight;

      const prevBack = this.backHeights[i] ?? 0.28;
      const backDrift = Math.sin(t * 1.45 - normX * 5.6 + 0.9) * (0.06 + energy * 0.09);
      const backTarget = softCeiling(nextHeight * 1.14 + 0.1 + backDrift, 1.34);
      const nextBack = prevBack + (backTarget - prevBack) * Math.min(1, dt * 4.6);
      this.backHeights[i] = nextBack;
      this.deepVaporHeights[i] = softCeiling(
        nextBack * 1.12 + 0.14 + Math.cos(t * 1.12 + normX * 4.4) * 0.05,
        1.38,
      );
    }

    ctx.clearRect(0, 0, width, height);

    if (options.withBackdrop) {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0.0, palette.backdrop[0]);
      bgGrad.addColorStop(0.18, palette.backdrop[1]);
      bgGrad.addColorStop(0.54, palette.backdrop[2]);
      bgGrad.addColorStop(1.0, palette.backdrop[3]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const topSheen = ctx.createRadialGradient(
        width * 0.28,
        -height * 0.12,
        6,
        width * 0.35,
        height * 0.12,
        width * 0.78,
      );
      topSheen.addColorStop(0, palette.sheenInner(energy));
      topSheen.addColorStop(1, palette.sheenOuter);
      ctx.fillStyle = topSheen;
      ctx.fillRect(0, 0, width, height);
    }

    drawLiquidWave(
      ctx,
      width,
      height,
      this.deepVaporHeights,
      Math.max(0.55, 0.94 - baseLift),
      0.52 * crestScale,
      26,
      palette.deepVapor,
      1.8,
      t,
      enableBlur,
    );

    const beamAlpha = active ? 0.34 + energy * 0.54 : 0.18 + energy * 0.25;
    if (beamAlpha > 0.08) {
      const [b0, b1, b2] = palette.beam(beamAlpha);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const ambientBeam = ctx.createRadialGradient(
        width * (0.5 + Math.sin(t * 0.7) * 0.08),
        height * (0.76 - Math.min(0.32, energy * 0.28)),
        Math.max(8, width * 0.04),
        width * 0.5,
        height * 0.74,
        width * 0.48,
      );
      ambientBeam.addColorStop(0.0, b0);
      ambientBeam.addColorStop(0.45, b1);
      ambientBeam.addColorStop(1.0, b2);
      ctx.fillStyle = ambientBeam;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (enableBlur && 'filter' in ctx) {
      const smokeBlur = Math.max(6, Math.round(26 * Math.min(1, height / 210)));
      ctx.filter = `blur(${smokeBlur}px)`;
    }
    for (let i = 0; i < this.smokePlumes.length; i++) {
      const p = this.smokePlumes[i];
      if (!p) continue;
      const lobeIdx = Math.min(this.lobeCount - 1, Math.max(0, Math.floor(p.x * this.lobeCount)));
      const localAudio = this.heights[lobeIdx] ?? 0.18;

      const speedBoost = 1 + localAudio * (active ? 4.2 : 2.4);
      p.y += p.vy * speedBoost * dt;
      p.x += (p.vx + Math.sin(t * 1.4 + i) * 0.022) * dt;
      p.life += dt * (0.24 + localAudio * 0.52);

      if (p.life >= 1 || p.y < 0.22) {
        p.x = (lobeIdx + Math.random()) / this.lobeCount;
        p.y = 0.88 - localAudio * 0.24;
        p.life = 0;
        p.rx = 0.06 + Math.random() * 0.055 + localAudio * 0.03;
        p.ry = 0.13 + Math.random() * 0.1 + localAudio * 0.08;
      }

      const fadeInOut = Math.sin(p.life * Math.PI);
      const topFade = Math.max(0, Math.min(1, (p.y - 0.22) / 0.26));
      const smokeAlpha = fadeInOut * topFade * ((active ? 0.16 : 0.09) + localAudio * 0.22);

      if (smokeAlpha > 0.008) {
        const px = p.x * width;
        const py = p.y * height;
        const rx = Math.max(width * 0.045, p.rx * width) * (0.9 + p.life * 0.55);
        const ry = Math.max(height * 0.09, p.ry * height) * (0.9 + p.life * 0.55);

        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1, ry / rx);
        const mistGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        const [s0, s1, s2] = p.hueMix > 0.45 ? palette.smokeA(smokeAlpha) : palette.smokeB(smokeAlpha);
        mistGrad.addColorStop(0, s0);
        mistGrad.addColorStop(0.55, s1);
        mistGrad.addColorStop(1, s2);
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();

    drawLiquidWave(
      ctx,
      width,
      height,
      this.backHeights,
      Math.max(0.55, 0.95 - baseLift),
      0.49 * crestScale,
      16,
      palette.backWave,
      1.1,
      t,
      enableBlur,
    );

    drawLiquidWave(
      ctx,
      width,
      height,
      this.heights,
      Math.max(0.58, 0.97 - baseLift),
      0.45 * crestScale,
      8,
      palette.midWave,
      0.35,
      t,
      enableBlur,
    );

    for (let i = 0; i < this.lobeCount; i++) {
      this.foregroundValues[i] = Math.max(0.03, (this.heights[i] ?? 0.2) * 0.78 - 0.02);
    }
    drawLiquidWave(
      ctx,
      width,
      height,
      this.foregroundValues,
      Math.max(0.62, 0.99 - baseLift * 0.85),
      0.38 * crestScale,
      4,
      palette.foregroundWave,
      0,
      t,
      enableBlur,
    );

    if (!options.withBackdrop) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      const fadeMask = ctx.createLinearGradient(0, 0, 0, height);
      fadeMask.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      fadeMask.addColorStop(0.34, 'rgba(0, 0, 0, 1)');
      fadeMask.addColorStop(1.0, 'rgba(0, 0, 0, 1)');
      ctx.fillStyle = fadeMask;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}
