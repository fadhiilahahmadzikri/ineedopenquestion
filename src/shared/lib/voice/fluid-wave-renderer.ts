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

export interface FluidRenderOptions {
  withBackdrop: boolean;
  smokeCount?: number;
  disableCpuBlur?: boolean;
  pointer?: FluidPointerState;
  pulseEnergy?: number;
  /** Raises wave baseline up from the bottom edge (0..0.35), useful for compact square covers. */
  baseLiftRatio?: number;
  /** Multiplier for vertical crest excursion when waves undulate. */
  crestScale?: number;
}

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
    const swayX = Math.sin(t * 1.15 + i * 0.72 + phaseOffset) * Math.min(8, width * 0.025);
    const x = i * stepX + (i === 0 || i === count - 1 ? 0 : swayX);
    const hVal = Math.max(0.03, Math.min(1.18, values[i] ?? 0.18));
    const y = height * baseYRatio - hVal * height * amplitudeScale;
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

  const gradTop = Math.max(0, Math.min(height * 0.85, crestTopY - 12));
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
    const activityScale = active ? 1.24 + energy * 0.45 : 1.04;
    const pointer = options.pointer;
    const pulseEnergy = options.pulseEnergy ?? 0;
    const baseLift = Math.max(0, Math.min(0.35, options.baseLiftRatio ?? 0));
    const crestScale = Math.max(0.5, options.crestScale ?? 1);
    const enableBlur = !options.disableCpuBlur;

    for (let i = 0; i < this.lobeCount; i++) {
      const normX = i / Math.max(1, this.lobeCount - 1);
      let target = Math.min(1.12, (bands[i] ?? 0.18) * activityScale);

      if (pointer?.active) {
        const dist = Math.abs(normX - pointer.x);
        const ripple = Math.exp(-Math.pow(dist / 0.16, 2)) * 0.36;
        target = Math.min(1.12, target + ripple);
      }

      if (pulseEnergy > 0.01) {
        target = Math.min(1.14, target + Math.sin(normX * Math.PI) * pulseEnergy * 0.4);
      }

      const curHeight = this.heights[i] ?? 0.18;
      const force = (target - curHeight) * 62;

      const left = i > 0 ? (this.heights[i - 1] ?? curHeight) : curHeight;
      const right = i < this.lobeCount - 1 ? (this.heights[i + 1] ?? curHeight) : curHeight;
      const neighborForce = ((left + right) * 0.5 - curHeight) * 18;

      const nextVel =
        ((this.velocities[i] ?? 0) + (force + neighborForce) * dt) * Math.exp(-9.4 * dt);
      this.velocities[i] = nextVel;
      const nextHeight = Math.max(0.04, Math.min(1.15, curHeight + nextVel * dt));
      this.heights[i] = nextHeight;

      const prevBack = this.backHeights[i] ?? 0.28;
      const nextBack = prevBack + (nextHeight * 1.2 + 0.08 - prevBack) * Math.min(1, dt * 4.2);
      this.backHeights[i] = nextBack;
      this.deepVaporHeights[i] = Math.min(1.15, nextBack * 1.18 + 0.12);
    }

    ctx.clearRect(0, 0, width, height);

    if (options.withBackdrop) {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0.0, '#4f63f6');
      bgGrad.addColorStop(0.18, '#2840ec');
      bgGrad.addColorStop(0.54, '#1a2ee8');
      bgGrad.addColorStop(1.0, '#3e7bfa');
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
      topSheen.addColorStop(0, `rgba(176, 198, 255, ${0.28 + energy * 0.2})`);
      topSheen.addColorStop(1, 'rgba(26, 46, 232, 0)');
      ctx.fillStyle = topSheen;
      ctx.fillRect(0, 0, width, height);
    }

    drawLiquidWave(
      ctx,
      width,
      height,
      this.deepVaporHeights,
      Math.max(0.55, 0.95 - baseLift),
      0.64 * crestScale,
      28,
      [
        [0.0, 'rgba(94, 114, 255, 0.42)'],
        [0.35, 'rgba(49, 72, 250, 0.54)'],
        [0.72, 'rgba(26, 46, 232, 0.46)'],
        [1.0, 'rgba(16, 28, 128, 0.34)'],
      ],
      1.8,
      t,
      enableBlur,
    );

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
        if (p.hueMix > 0.45) {
          mistGrad.addColorStop(0, `rgba(148, 222, 255, ${smokeAlpha})`);
          mistGrad.addColorStop(0.55, `rgba(82, 152, 255, ${smokeAlpha * 0.42})`);
          mistGrad.addColorStop(1, 'rgba(38, 83, 245, 0)');
        } else {
          mistGrad.addColorStop(0, `rgba(186, 242, 255, ${smokeAlpha * 0.85})`);
          mistGrad.addColorStop(0.52, `rgba(98, 177, 255, ${smokeAlpha * 0.36})`);
          mistGrad.addColorStop(1, 'rgba(49, 72, 250, 0)');
        }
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
      0.58 * crestScale,
      16,
      [
        [0.0, 'rgba(130, 198, 255, 0.58)'],
        [0.42, 'rgba(72, 136, 255, 0.56)'],
        [0.78, 'rgba(38, 83, 245, 0.42)'],
        [1.0, 'rgba(26, 46, 232, 0.24)'],
      ],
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
      0.52 * crestScale,
      8,
      [
        [0.0, 'rgba(170, 234, 255, 0.78)'],
        [0.36, 'rgba(98, 177, 255, 0.68)'],
        [0.74, 'rgba(38, 83, 245, 0.44)'],
        [1.0, 'rgba(26, 46, 232, 0.22)'],
      ],
      0.35,
      t,
      enableBlur,
    );

    for (let i = 0; i < this.lobeCount; i++) {
      this.foregroundValues[i] = Math.max(0.03, (this.heights[i] ?? 0.18) * 0.82 - 0.02);
    }
    drawLiquidWave(
      ctx,
      width,
      height,
      this.foregroundValues,
      Math.max(0.62, 0.99 - baseLift * 0.85),
      0.44 * crestScale,
      4,
      [
        [0.0, 'rgba(224, 253, 255, 0.82)'],
        [0.34, 'rgba(166, 234, 255, 0.6)'],
        [0.72, 'rgba(66, 144, 255, 0.34)'],
        [1.0, 'rgba(30, 58, 210, 0.16)'],
      ],
      0,
      t,
      enableBlur,
    );

    if (!options.withBackdrop) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      const fadeMask = ctx.createLinearGradient(0, 0, 0, height);
      fadeMask.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      fadeMask.addColorStop(0.24, 'rgba(0, 0, 0, 1)');
      fadeMask.addColorStop(1.0, 'rgba(0, 0, 0, 1)');
      ctx.fillStyle = fadeMask;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}
