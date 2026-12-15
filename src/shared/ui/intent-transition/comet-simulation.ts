import { INTENT_TRANSITION_CONFIG, type IntentTransitionPalette } from '@/shared/config';
import type {
  CometFrameRenderParams,
  CometParticle,
  CometRibbonNode,
  CometViewportBounds,
  IntentTransitionPhase,
} from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const scaled = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return scaled * scaled * (3 - 2 * scaled);
}

export function computeGranularPhase(progress: number): IntentTransitionPhase {
  if (progress < 0.26) return 0;
  if (progress < 0.5) return 1;
  if (progress < 0.64) return 2;
  return 3;
}

const WARM_MOONLIGHT_CREAM = [0.98, 0.96, 0.88] as const;
const PURE_STAR_WHITE = [0.96, 0.99, 1.0] as const;

/**
 * Stateful spring choreography, plasma tail strip vertices, and particle pool
 * simulation separated cleanly from React and WebGL so GPU uploads stay zero-alloc.
 */
export class CometTransitionSimulation {
  readonly ribbonCount: number;
  readonly maxParticles: number;
  readonly ribbonData: Float32Array;
  readonly particleData: Float32Array;

  active = false;
  elapsedMs = 0;
  totalTimeSec = 0;
  lastPhase: IntentTransitionPhase | -1 = -1;
  midpointFired = false;
  completedFired = false;

  posX = 0;
  posY = -0.95;
  vx = 0;
  vy = 0;
  angle = 0;
  stretchX = 0.85;
  stretchY = 1.2;
  lookX = 0;
  lookY = 0.25;
  cloudScroll = 0;

  pointerX = 0;
  pointerY = 0;
  pointerActive = false;

  private ribbonNodes: CometRibbonNode[] = [];
  private particles: CometParticle[] = [];

  constructor(
    ribbonCount = INTENT_TRANSITION_CONFIG.RIBBON_TRAIL_POINTS,
    maxParticles = INTENT_TRANSITION_CONFIG.MAX_DYNAMIC_PARTICLES,
  ) {
    this.ribbonCount = ribbonCount;
    this.maxParticles = maxParticles;
    this.ribbonData = new Float32Array(ribbonCount * 2 * 5);
    this.particleData = new Float32Array(maxParticles * 8);
  }

  reset(bounds: Pick<CometViewportBounds, 'halfW' | 'halfH'>, palette: IntentTransitionPalette): void {
    const halfH = bounds.halfH || 0.5;
    const halfW = bounds.halfW || 0.28;

    this.active = true;
    this.elapsedMs = 0;
    this.lastPhase = -1;
    this.midpointFired = false;
    this.completedFired = false;

    const startY = -halfH - 0.36;
    this.posX = 0;
    this.posY = startY;
    this.vx = 0;
    this.vy = 2.6;
    this.angle = 0;
    this.stretchX = 0.84;
    this.stretchY = 1.24;
    this.lookX = 0;
    this.lookY = 0.25;
    this.cloudScroll = 0;

    this.ribbonNodes = [];
    for (let i = 0; i < this.ribbonCount; i++) {
      const v = i / (this.ribbonCount - 1);
      this.ribbonNodes.push({
        x: 0,
        y: startY - v * (halfH + 0.55),
      });
    }

    const particleColors = [
      palette.accent1,
      WARM_MOONLIGHT_CREAM,
      palette.accent3,
      PURE_STAR_WHITE,
    ] as const;

    const totalPool = Math.min(this.maxParticles, 160);
    const ambientCount = Math.min(INTENT_TRANSITION_CONFIG.AMBIENT_PARTICLE_COUNT, totalPool);
    this.particles = [];
    for (let i = 0; i < totalPool; i++) {
      const isBottomSparkle = i < ambientCount;
      const color = particleColors[i % particleColors.length] ?? PURE_STAR_WHITE;
      const kind: 0 | 1 | 2 = isBottomSparkle
        ? i % 2 === 0
          ? 1
          : 0
        : i % 5 === 0
          ? 2
          : i % 2 === 1
            ? 1
            : 0;

      this.particles.push({
        x: (Math.random() - 0.5) * (halfW * 2.05),
        y: isBottomSparkle ? -halfH - 0.04 + Math.random() * (halfH * 0.92) : startY - 0.06,
        vx: (Math.random() - 0.5) * 0.08,
        vy: isBottomSparkle ? 0.16 + Math.random() * 0.34 : -(0.35 + Math.random() * 0.75),
        size: isBottomSparkle
          ? 0.014 + Math.random() * 0.022
          : 0.012 + Math.random() * 0.024,
        life: isBottomSparkle ? Math.random() : 0,
        maxLife: isBottomSparkle ? 0.95 + Math.random() * 1.15 : 0.3 + Math.random() * 0.45,
        kind,
        ambient: isBottomSparkle,
        color,
      });
    }
  }

  step(
    dtSec: number,
    durationMs: number,
    interactiveFollow: boolean,
    bounds: Pick<CometViewportBounds, 'halfW' | 'halfH'>,
    palette: IntentTransitionPalette,
  ): {
    frame: CometFrameRenderParams;
    phaseChangedTo: IntentTransitionPhase | null;
    shouldFireMidpoint: boolean;
    shouldFireComplete: boolean;
  } {
    const dt = clamp(dtSec, 0.001, 0.033);
    this.totalTimeSec += dt;
    this.elapsedMs += dt * 1000;

    const safeDuration = Math.max(700, durationMs);
    const t = clamp(this.elapsedMs / safeDuration, 0, 1);

    const granularPhase = computeGranularPhase(t);
    let phaseChangedTo: IntentTransitionPhase | null = null;
    if (granularPhase !== this.lastPhase) {
      this.lastPhase = granularPhase;
      phaseChangedTo = granularPhase;
    }

    const halfW = bounds.halfW || 0.28;
    const halfH = bounds.halfH || 0.5;
    const boost = smoothstep(0.52, 0.62, t);
    const whiteMerge = smoothstep(0.57, 0.66, t);

    let blinkCurve = 0;
    if (t > 0.33 && t < 0.41) {
      blinkCurve = Math.sin(((t - 0.33) / 0.08) * Math.PI);
    }

    let targetX = 0;
    let targetY = 0;
    let stiffness = 55;
    let damping = 10;
    let targetStretchX = 1.0;
    let targetStretchY = 1.0;

    if (t < 0.24) {
      const u = smoothstep(0.0, 0.24, t);
      targetY = -halfH - 0.36 + (halfH + 0.38) * u;
      targetX = Math.sin(u * Math.PI) * 0.025;
      stiffness = 78;
      damping = 11.5;
      targetStretchX = 0.88 + 0.12 * u;
      targetStretchY = 1.18 - 0.18 * u;
    } else if (t < 0.48) {
      const hoverPhase = (t - 0.24) / 0.24;
      const swayX = Math.sin(hoverPhase * Math.PI * 2.0) * 0.032;
      const swayY = Math.sin(hoverPhase * Math.PI * 3.0) * 0.022;
      const followX = interactiveFollow && this.pointerActive ? this.pointerX * 0.085 : 0;
      const followY = interactiveFollow && this.pointerActive ? this.pointerY * 0.045 : 0;
      targetX = swayX + followX;
      targetY = 0.015 + swayY + followY;
      stiffness = 46;
      damping = 8.2;
      targetStretchX = 1.0 + Math.sin(this.totalTimeSec * 6.0) * 0.02;
      targetStretchY = 1.0 - Math.sin(this.totalTimeSec * 6.0) * 0.02;
    } else if (t < 0.54) {
      const dip = Math.sin(((t - 0.48) / 0.06) * Math.PI * 0.85);
      targetX = 0;
      targetY = -0.095 * dip;
      stiffness = 95;
      damping = 12;
      targetStretchX = 1.0 + 0.15 * dip;
      targetStretchY = 1.0 - 0.14 * dip;
    } else {
      const b = clamp((t - 0.54) / 0.16, 0, 1);
      const accel = b * b * b;
      targetX = 0;
      targetY = -0.05 + (halfH + 1.05) * accel;
      stiffness = 135;
      damping = 13.5;
      targetStretchX = 1.0 - 0.22 * smoothstep(0.0, 0.55, b);
      targetStretchY = 1.0 + 0.36 * smoothstep(0.0, 0.55, b);
    }

    const ax = (targetX - this.posX) * stiffness - this.vx * damping;
    const ay = (targetY - this.posY) * stiffness - this.vy * damping;
    this.vx += ax * dt;
    this.vy += ay * dt;
    this.posX += this.vx * dt;
    this.posY += this.vy * dt;

    const desiredAngle = clamp(-this.vx * 0.24, -0.26, 0.26) * (1.0 - boost * 0.9);
    this.angle += (desiredAngle - this.angle) * Math.min(1, dt * 12);
    this.stretchX += (targetStretchX - this.stretchX) * Math.min(1, dt * 14);
    this.stretchY += (targetStretchY - this.stretchY) * Math.min(1, dt * 14);

    const desiredLookX = clamp(this.vx * 0.65, -0.75, 0.75) * (1.0 - boost);
    const desiredLookY = clamp(this.vy * 0.25 + boost * 0.55, -0.4, 0.7);
    this.lookX += (desiredLookX - this.lookX) * Math.min(1, dt * 10);
    this.lookY += (desiredLookY - this.lookY) * Math.min(1, dt * 10);

    let shouldFireMidpoint = false;
    if (t >= INTENT_TRANSITION_CONFIG.MIDPOINT_PROGRESS && !this.midpointFired) {
      this.midpointFired = true;
      shouldFireMidpoint = true;
    }

    this.updateRibbonMesh(dt, halfW, halfH, boost, whiteMerge);

    const splashEnvelope = smoothstep(0.0, 0.08, t) * (1 - smoothstep(0.685, 0.705, t));
    const tailFade = smoothstep(0.02, 0.08, t) * (1 - smoothstep(0.685, 0.705, t));
    const whiteFog = smoothstep(0.59, 0.67, t) * (1 - smoothstep(0.71, 0.82, t));
    const cloudCover = smoothstep(0.65, 0.71, t);
    const cloudOpen = smoothstep(0.70, 0.99, t);
    const cloudFade = 1 - smoothstep(0.84, 1.0, t);
    const bottomSparkleEnv = smoothstep(0.02, 0.12, t) * (1 - smoothstep(0.82, 0.96, t));
    const mascotAlpha = 1 - smoothstep(0.675, 0.7, t);

    const activeParticleCount = this.updateParticles(
      dt,
      t,
      halfW,
      halfH,
      boost,
      splashEnvelope,
      bottomSparkleEnv,
    );

    this.cloudScroll += dt * (0.14 + boost * 1.25);
    const cloudPart = smoothstep(0.52, 0.68, t);
    const shockProgress = t >= 0.53 && t <= 0.69 ? (t - 0.53) / 0.16 : 0.0;

    let shouldFireComplete = false;
    if (t >= 1.0) {
      this.active = false;
      if (!this.completedFired) {
        this.completedFired = true;
        shouldFireComplete = true;
      }
    }

    return {
      frame: {
        time: this.totalTimeSec,
        progress: t,
        splashEnvelope,
        tailFade,
        cloudPart,
        cloudScroll: this.cloudScroll,
        boost,
        shockProgress,
        whiteMerge,
        whiteFog,
        cloudCover,
        cloudOpen,
        cloudFade,
        bottomSparkleEnv,
        mascotAlpha,
        blinkCurve,
        posX: this.posX,
        posY: this.posY,
        angle: this.angle,
        stretchX: this.stretchX,
        stretchY: this.stretchY,
        lookX: this.lookX,
        lookY: this.lookY,
        activeParticleCount,
        palette,
      },
      phaseChangedTo,
      shouldFireMidpoint,
      shouldFireComplete,
    };
  }

  private updateRibbonMesh(
    dt: number,
    halfW: number,
    halfH: number,
    boost: number,
    whiteMerge: number,
  ): void {
    const headTailY = this.posY - 0.032;
    const bottomReachY = -halfH - 0.45;
    const tailSpan = Math.max(0.55, headTailY - bottomReachY);
    const neckHalfW = 0.052;
    const flaredBaseHalfW = halfW * (1.18 + boost * 0.48 + whiteMerge * 1.15);

    for (let i = 0; i < this.ribbonCount; i++) {
      const v = i / (this.ribbonCount - 1);
      const node = this.ribbonNodes[i]!;
      const targetNodeY = headTailY - v * tailSpan;
      const lagFollow = Math.exp(-v * 2.2) * (1.0 - boost * 0.82);
      const targetNodeX = this.posX * (0.25 + 0.75 * lagFollow);

      if (i === 0) {
        node.x = this.posX;
        node.y = headTailY;
      } else {
        const followRate = Math.min(1, dt * (22.0 - v * 10.0 + boost * 14.0));
        node.x += (targetNodeX - node.x) * followRate;
        node.y = targetNodeY;
      }
    }

    for (let i = 0; i < this.ribbonCount; i++) {
      const v = i / (this.ribbonCount - 1);
      const curr = this.ribbonNodes[i]!;
      const prev = this.ribbonNodes[Math.max(0, i - 1)]!;
      const next = this.ribbonNodes[Math.min(this.ribbonCount - 1, i + 1)]!;

      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      tx /= tLen;
      ty /= tLen;

      const nx = -ty;
      const ny = tx;

      const flareCurve = Math.pow(smoothstep(0.15, 0.96, v), 2.15);
      const stripeHalfW =
        neckHalfW +
        (flaredBaseHalfW - neckHalfW) * flareCurve +
        whiteMerge * halfW * 1.3 * smoothstep(0.0, 0.25, v);
      const meshHalfW = stripeHalfW + 0.09;

      const o = i * 10;
      this.ribbonData[o + 0] = curr.x - nx * meshHalfW;
      this.ribbonData[o + 1] = curr.y - ny * meshHalfW;
      this.ribbonData[o + 2] = -meshHalfW;
      this.ribbonData[o + 3] = v;
      this.ribbonData[o + 4] = stripeHalfW;

      this.ribbonData[o + 5] = curr.x + nx * meshHalfW;
      this.ribbonData[o + 6] = curr.y + ny * meshHalfW;
      this.ribbonData[o + 7] = meshHalfW;
      this.ribbonData[o + 8] = v;
      this.ribbonData[o + 9] = stripeHalfW;
    }
  }

  private updateParticles(
    dt: number,
    t: number,
    halfW: number,
    halfH: number,
    boost: number,
    splashEnvelope: number,
    bottomSparkleEnv: number,
  ): number {
    const cometVisible = this.posY < halfH + 0.65;
    let activeParticleCount = 0;

    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i]!;
      pt.life += dt;

      if (pt.ambient) {
        if (pt.life >= pt.maxLife || pt.y > halfH + 0.18) {
          pt.x = (Math.random() - 0.5) * (halfW * 2.05);
          pt.y = -halfH - 0.04 + Math.random() * 0.24;
          pt.vx = (Math.random() - 0.5) * 0.07;
          pt.vy = 0.18 + Math.random() * 0.36 + boost * 0.42;
          pt.life = 0;
          pt.maxLife = 0.9 + Math.random() * 1.1;
        }
        pt.x += (pt.vx + Math.sin(this.totalTimeSec * 2.4 + i) * 0.035) * dt;
        pt.y += (pt.vy + boost * 0.35) * dt;
      } else {
        if ((pt.life >= pt.maxLife || pt.y < -halfH - 0.2) && cometVisible && t < 0.67) {
          const spreadX = (Math.random() - 0.5) * 0.13;
          pt.x = this.posX + spreadX;
          pt.y = this.posY - 0.06 - Math.random() * 0.06;
          pt.vx = spreadX * 2.8 + (Math.random() - 0.5) * 0.2;
          pt.vy = -(0.45 + Math.random() * 0.95 + boost * 1.25);
          pt.life = 0;
          pt.maxLife = 0.24 + Math.random() * 0.38;
        }
        pt.x += pt.vx * dt;
        pt.y += (pt.vy - boost * 0.65) * dt;
        pt.vx *= Math.pow(0.28, dt);
      }

      const lifeNorm = clamp(pt.life / pt.maxLife, 0, 1);
      const fadeLife = smoothstep(0, 0.18, lifeNorm) * (1 - smoothstep(0.58, 1.0, lifeNorm));
      const pAlpha = fadeLife * (pt.ambient ? bottomSparkleEnv * 0.85 : splashEnvelope);

      if (pAlpha > 0.005) {
        const o = activeParticleCount * 8;
        this.particleData[o + 0] = pt.x;
        this.particleData[o + 1] = pt.y;
        this.particleData[o + 2] = pt.size * (pt.kind === 2 ? 1.55 : 1.0);
        this.particleData[o + 3] = pAlpha;
        this.particleData[o + 4] = pt.kind;
        this.particleData[o + 5] = pt.color[0];
        this.particleData[o + 6] = pt.color[1];
        this.particleData[o + 7] = pt.color[2];
        activeParticleCount++;
      }
    }

    return activeParticleCount;
  }
}
