'use client';

import { useEffect, useRef } from 'react';
import { FLUID_AMBIENT_LOBES, ambientAudioSource } from '@/shared/lib/voice';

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

const SMOKE_COUNT = 22;

function computeLobeCount(width: number): number {
  return Math.max(FLUID_AMBIENT_LOBES, Math.min(29, Math.round(width / 44)));
}

/**
 * Uncaged full-width cobalt-to-pastel-cyan fluid wave & blurred smoke mist
 * adapted from designtaste.tsx, emerging organically from `#060911`.
 */
export function FluidAmbientWave() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 800;
    let height = 260;
    let lobeCount = computeLobeCount(width);
    let heights = new Float32Array(lobeCount).fill(0.18);
    let velocities = new Float32Array(lobeCount).fill(0);
    let backHeights = new Float32Array(lobeCount).fill(0.28);
    let deepVaporHeights = new Float32Array(lobeCount).fill(0.36);
    let foregroundValues = new Float32Array(lobeCount);

    const resizeWaveBuffers = (nextCount: number) => {
      if (nextCount === lobeCount) return;
      lobeCount = nextCount;
      heights = new Float32Array(lobeCount).fill(0.18);
      velocities = new Float32Array(lobeCount).fill(0);
      backHeights = new Float32Array(lobeCount).fill(0.28);
      deepVaporHeights = new Float32Array(lobeCount).fill(0.36);
      foregroundValues = new Float32Array(lobeCount);
    };

    const smokePlumes: SmokePlume[] = Array.from({ length: SMOKE_COUNT }, (_, idx) => ({
      x: (idx + 0.5) / SMOKE_COUNT,
      y: 0.74 + Math.random() * 0.22,
      vx: (Math.random() - 0.5) * 0.035,
      vy: -(0.055 + Math.random() * 0.09),
      rx: 0.065 + Math.random() * 0.055,
      ry: 0.14 + Math.random() * 0.12,
      life: Math.random(),
      hueMix: Math.random(),
    }));

    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let animationId: number | null = null;
    let lastTime = performance.now();

    const drawLiquidWave = (
      values: Float32Array,
      baseYRatio: number,
      amplitudeScale: number,
      blurPx: number,
      gradientStops: ReadonlyArray<[number, string]>,
      phaseOffset: number,
      t: number,
    ) => {
      ctx.save();
      if (blurPx > 0 && 'filter' in ctx) {
        ctx.filter = `blur(${blurPx}px)`;
      }

      const count = values.length;
      const stepX = width / Math.max(1, count - 1);
      const pts: Array<{ x: number; y: number }> = [];
      let crestTopY = height;

      for (let i = 0; i < count; i++) {
        const swayX = Math.sin(t * 1.15 + i * 0.72 + phaseOffset) * 8;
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
      ctx.moveTo(-48, height + 48);
      ctx.lineTo(-48, first.y);

      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        if (!p0 || !p1) continue;
        const cx1 = p0.x + (p1.x - p0.x) * 0.52;
        const cx2 = p0.x + (p1.x - p0.x) * 0.48;
        ctx.bezierCurveTo(cx1, p0.y, cx2, p1.y, p1.x, p1.y);
      }

      ctx.lineTo(width + 48, last.y);
      ctx.lineTo(width + 48, height + 48);
      ctx.closePath();

      const gradTop = Math.max(0, Math.min(height * 0.85, crestTopY - 12));
      const grad = ctx.createLinearGradient(0, gradTop, 0, height);
      for (const [stop, color] of gradientStops) {
        grad.addColorStop(stop, color);
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    const drawCurrentScene = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      // Gently soften idle drift speed only when OS prefers-reduced-motion, without ever freezing waves
      const t = (now / 1000) * (reducedMotion ? 0.55 : 1);

      const { bands, energy, active } = ambientAudioSource.sample(lobeCount, t);
      const activityScale = active ? 1.24 + energy * 0.45 : 1.04;

      for (let i = 0; i < lobeCount; i++) {
        const target = Math.min(1.12, (bands[i] ?? 0.18) * activityScale);
        const curHeight = heights[i] ?? 0.18;
        const force = (target - curHeight) * 62;

        const left = i > 0 ? (heights[i - 1] ?? curHeight) : curHeight;
        const right = i < lobeCount - 1 ? (heights[i + 1] ?? curHeight) : curHeight;
        const neighborForce = ((left + right) * 0.5 - curHeight) * 18;

        const nextVel =
          ((velocities[i] ?? 0) + (force + neighborForce) * dt) * Math.exp(-9.4 * dt);
        velocities[i] = nextVel;
        const nextHeight = Math.max(0.04, Math.min(1.15, curHeight + nextVel * dt));
        heights[i] = nextHeight;

        const prevBack = backHeights[i] ?? 0.28;
        const nextBack = prevBack + (nextHeight * 1.2 + 0.08 - prevBack) * Math.min(1, dt * 4.2);
        backHeights[i] = nextBack;
        deepVaporHeights[i] = Math.min(1.15, nextBack * 1.18 + 0.12);
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Wide blurred deep cobalt vapor wave (builds soft atmospheric silhouette instead of a flat rect)
      drawLiquidWave(
        deepVaporHeights,
        0.95,
        0.64,
        28,
        [
          [0.0, 'rgba(94, 114, 255, 0.42)'],
          [0.35, 'rgba(49, 72, 250, 0.54)'],
          [0.72, 'rgba(26, 46, 232, 0.46)'],
          [1.0, 'rgba(16, 28, 128, 0.34)'],
        ],
        1.8,
        t,
      );

      // 2. Soft diffuse billowing smoke mist blended with heavy Gaussian blur (never crisp circles)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      if ('filter' in ctx) {
        ctx.filter = 'blur(26px)';
      }
      for (let i = 0; i < smokePlumes.length; i++) {
        const p = smokePlumes[i];
        if (!p) continue;
        const lobeIdx = Math.min(lobeCount - 1, Math.max(0, Math.floor(p.x * lobeCount)));
        const localAudio = heights[lobeIdx] ?? 0.18;

        const speedBoost = 1 + localAudio * (active ? 4.2 : 2.4);
        p.y += p.vy * speedBoost * dt;
        p.x += (p.vx + Math.sin(t * 1.4 + i) * 0.022) * dt;
        p.life += dt * (0.24 + localAudio * 0.52);

        if (p.life >= 1 || p.y < 0.22) {
          p.x = (lobeIdx + Math.random()) / lobeCount;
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
          const rx = Math.max(38, p.rx * width) * (0.9 + p.life * 0.55);
          const ry = Math.max(24, p.ry * height) * (0.9 + p.life * 0.55);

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

      // 3. Layer 1 — Ethereal Sky/Periwinkle Mist Wave
      drawLiquidWave(
        backHeights,
        0.95,
        0.58,
        16,
        [
          [0.0, 'rgba(130, 198, 255, 0.58)'],
          [0.42, 'rgba(72, 136, 255, 0.56)'],
          [0.78, 'rgba(38, 83, 245, 0.42)'],
          [1.0, 'rgba(26, 46, 232, 0.24)'],
        ],
        1.1,
        t,
      );

      // 4. Layer 2 — Mid Translucent Pastel Sky-Cyan Liquid Wave
      drawLiquidWave(
        heights,
        0.97,
        0.52,
        8,
        [
          [0.0, 'rgba(170, 234, 255, 0.78)'],
          [0.36, 'rgba(98, 177, 255, 0.68)'],
          [0.74, 'rgba(38, 83, 245, 0.44)'],
          [1.0, 'rgba(26, 46, 232, 0.22)'],
        ],
        0.35,
        t,
      );

      // 5. Layer 3 — Luminous Icy-Pastel Fluid Crests
      for (let i = 0; i < lobeCount; i++) {
        foregroundValues[i] = Math.max(0.03, (heights[i] ?? 0.18) * 0.82 - 0.02);
      }
      drawLiquidWave(
        foregroundValues,
        0.99,
        0.44,
        4,
        [
          [0.0, 'rgba(224, 253, 255, 0.82)'],
          [0.34, 'rgba(166, 234, 255, 0.6)'],
          [0.72, 'rgba(66, 144, 255, 0.34)'],
          [1.0, 'rgba(30, 58, 210, 0.16)'],
        ],
        0,
        t,
      );
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || canvas.clientWidth || 800;
      height = rect.height || canvas.clientHeight || 260;
      resizeWaveBuffers(computeLobeCount(width));
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCurrentScene(performance.now());
    };

    handleResize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(canvas);

    const tick = (now: number) => {
      drawCurrentScene(now);
      animationId = requestAnimationFrame(tick);
    };

    animationId = requestAnimationFrame(tick);

    return () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
      }
      resizeObserver?.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[250px] sm:h-[280px]"
      style={{
        maskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.08) 12%, rgba(0, 0, 0, 0.34) 26%, rgba(0, 0, 0, 0.72) 42%, rgba(0, 0, 0, 0.94) 56%, black 70%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.08) 12%, rgba(0, 0, 0, 0.34) 26%, rgba(0, 0, 0, 0.72) 42%, rgba(0, 0, 0, 0.94) 56%, black 70%)',
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
