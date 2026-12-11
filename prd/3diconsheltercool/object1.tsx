import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Play, Pause, RotateCcw, Sparkles, Repeat, Square } from 'lucide-react';

/**
 * ============================================================================
 * MATH & MONOTONIC SPINNER PHYSICS UTILITIES
 * ============================================================================
 */

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/** Clamp a numeric value between min and max. */
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Monotonic Cubic Hermite Deceleration:
 * Maps x in [0, 1] -> [0, 1] with H(0) = 0, H'(0) = m0, H(1) = 1, H'(1) = 0.
 * Guaranteed strictly increasing (zero reverse, zero overshoot) for 0 < m0 <= 3.
 * Produces a weighted ball-bearing spinner coast-to-stop feel.
 */
function hermiteDecel(x, m0) {
  const t = clamp(x, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;
  return m0 * t + (3 - 2 * m0) * t2 + (m0 - 2) * t3;
}

/**
 * Monotonic Cubic Hermite Acceleration:
 * Maps x in [0, 1] -> [0, 1] with A(0) = 0, A'(0) = 0, A(1) = 1, A'(1) = m1.
 * Guaranteed strictly increasing (zero reverse) for 0 < m1 <= 3.
 * Smoothly launches forward from rest into exact cruising spinner velocity.
 */
function hermiteAccel(x, m1) {
  const t = clamp(x, 0, 1);
  return 1 - hermiteDecel(1 - t, m1);
}

/**
 * ============================================================================
 * 3D VECTOR & GEOMETRY HELPERS
 * ============================================================================
 */

function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vecDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecNormalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Transform a local vertex of a standing 3D stainless slab into world space:
 * 1. Rotate around local VERTICAL Y-axis by phi (keeps vertical side edges upright)
 * 2. Pitch around horizontal X-axis by pitchAlpha (camera looking slightly down)
 * 3. Translate to fixed circular ring station (cx, cy, 0) in XY plane
 * 4. Optional subtle interactive pointer tilt
 */
function transformSlabVertex(local, cx, cy, phi, pitchAlpha, tiltX = 0, tiltY = 0) {
  const cPhi = Math.cos(phi);
  const sPhi = Math.sin(phi);

  const x1 = local[0] * cPhi + local[2] * sPhi;
  const y1 = local[1];
  const z1 = -local[0] * sPhi + local[2] * cPhi;

  const a = pitchAlpha + tiltX;
  const cA = Math.cos(a);
  const sA = Math.sin(a);
  const x2 = x1;
  const y2 = y1 * cA - z1 * sA;
  const z2 = y1 * sA + z1 * cA;

  let wx = x2 + cx;
  let wy = y2 + cy;
  let wz = z2;

  if (Math.abs(tiltY) > 0.0001) {
    const cY = Math.cos(tiltY);
    const sY = Math.sin(tiltY);
    const rx = wx * cY + wz * sY;
    const rz = -wx * sY + wz * cY;
    wx = rx;
    wz = rz;
  }

  return [wx, wy, wz];
}

/**
 * ============================================================================
 * STUDIO STAINLESS & CHROME SHADING MODEL
 * ============================================================================
 */
function sampleStudioLight(normal, viewDir, lightShift = 0) {
  const n = vecNormalize(normal);
  const v = vecNormalize(viewDir);

  const ndotv = Math.max(0, vecDot(n, v));
  const rx = 2 * ndotv * n[0] - v[0];
  const ry = 2 * ndotv * n[1] - v[1];
  const rz = 2 * ndotv * n[2] - v[2];
  const r = vecNormalize([rx, ry, rz]);

  const sx = Math.sin(lightShift) * 0.07;
  const sy = Math.cos(lightShift) * 0.04;

  // Deep obsidian stainless ambient floor for dramatic forged contrast
  let lum = 0.06;

  // 1. Primary Right-Lower Softbox (gleaming mirror chrome on slanted faces)
  const keyRight = vecNormalize([0.76 + sx, -0.44 + sy, 0.48]);
  const dotRight = Math.max(0, vecDot(r, keyRight));
  lum += Math.pow(dotRight, 2.35) * 1.28 + Math.pow(dotRight, 11) * 0.44;

  // 2. Secondary Left-Lower Softbox (polished bright silver)
  const keyLeft = vecNormalize([-0.74 + sx, -0.42 - sy, 0.52]);
  const dotLeft = Math.max(0, vecDot(r, keyLeft));
  lum += Math.pow(dotLeft, 2.65) * 0.96 + Math.pow(dotLeft, 12) * 0.30;

  // 3. Lower Bounce Strip (crisp vertical edge illumination)
  const lowBounce = vecNormalize([0.04, -0.86, 0.51]);
  const dotLow = Math.max(0, vecDot(r, lowBounce));
  lum += Math.pow(dotLow, 3.6) * 0.36;

  // 4. Grazing Fresnel Metallic Sheen
  lum += Math.pow(1 - ndotv, 2.7) * 0.16;

  // 5. Dark Central Studio Flag (sleek forged dark steel on front-facing 0 deg slabs)
  const centerFlag =
    Math.exp(-Math.pow(r[0] * 3.1, 2)) * clamp(0.66 - r[1] * 0.4, 0, 1);
  lum *= 1 - centerFlag * 0.56;

  // 6. Dark Overhead Ceiling Flag (pitch-black top slab thickness edges)
  const topDarkness = clamp(r[1] * 1.2, 0, 1);
  lum *= 1 - topDarkness * 0.88;

  // High-contrast stainless S-curve
  const c = clamp(lum, 0.025, 1.0);
  return clamp(
    c < 0.5
      ? 0.5 * Math.pow(c * 2, 1.14)
      : 1 - 0.5 * Math.pow((1 - c) * 2, 0.80),
    0.025,
    1.0
  );
}

/** Cool polished stainless steel RGB string from luminance [0..1]. */
function stainlessColor(lum, alpha = 1) {
  const l = clamp(lum, 0, 1);
  const r = Math.round(l * 246);
  const g = Math.round(l * 248);
  const b = Math.round(Math.min(255, l * 253 + 2));
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

/**
 * ============================================================================
 * FORGED OBSIDIAN BLACK STAINLESS SHELL (ULTRA-DEEP BLACK + SILHOUETTE SHIMMER)
 * ============================================================================
 */

function buildSquirclePath(ctx, cx, cy, halfSize, exponent = 4.65, steps = 180) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * TAU;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const x = cx + Math.sign(ct) * Math.pow(Math.abs(ct), 2 / exponent) * halfSize;
    const y = cy + Math.sign(st) * Math.pow(Math.abs(st), 2 / exponent) * halfSize;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Generates the cached ultra-deep Forged Obsidian Black stainless shell:
 * - Pitch-black forged steel body (#07080a -> #010102, zero muddy grey)
 * - Whisper-fine brushed dark stainless streaks
 * - Subtle forged crystalline micro-grain
 */
function createForgedBlackCache(pixelSize) {
  const off = document.createElement('canvas');
  off.width = pixelSize;
  off.height = pixelSize;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const cx = pixelSize * 0.5;
  const cy = pixelSize * 0.5;
  const halfSize = pixelSize * 0.442;

  // Pitch-black outer canvas backdrop
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  ctx.save();
  buildSquirclePath(ctx, cx, cy, halfSize, 4.65, 200);
  ctx.clip();

  // 1. Deepest Forged Obsidian Black body gradient
  const bodyGrad = ctx.createLinearGradient(
    cx - halfSize,
    cy - halfSize,
    cx + halfSize,
    cy + halfSize
  );
  bodyGrad.addColorStop(0.0, '#08090b');
  bodyGrad.addColorStop(0.28, '#040406');
  bodyGrad.addColorStop(0.62, '#020203');
  bodyGrad.addColorStop(1.0, '#000001');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  // 2. Whisper-subtle diagonal dark-steel silhouette sheen
  const anisoGrad = ctx.createLinearGradient(
    cx + halfSize * 0.95,
    cy - halfSize * 0.95,
    cx - halfSize * 0.95,
    cy + halfSize * 0.95
  );
  anisoGrad.addColorStop(0.0, 'rgba(200, 210, 224, 0.008)');
  anisoGrad.addColorStop(0.22, 'rgba(215, 224, 238, 0.048)');
  anisoGrad.addColorStop(0.42, 'rgba(160, 170, 184, 0.015)');
  anisoGrad.addColorStop(0.75, 'rgba(10, 12, 16, 0.0)');
  anisoGrad.addColorStop(0.9, 'rgba(190, 200, 215, 0.025)');
  anisoGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = anisoGrad;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  // 3. Ultra-fine forged brushed stainless micro-streaks (rotated -36 deg)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-36 * DEG);
  let lineSeed = 48271;
  const diagSpan = halfSize * 2.9;
  const streakCount = Math.min(480, Math.max(200, Math.floor(pixelSize * 0.75)));
  ctx.lineWidth = Math.max(0.55, pixelSize * 0.0012);

  for (let i = 0; i < streakCount; i++) {
    lineSeed = (lineSeed * 1664525 + 1013904223) | 0;
    const yPos = (((lineSeed >>> 16) & 0xffff) / 65535 - 0.5) * diagSpan;
    lineSeed = (lineSeed * 1664525 + 1013904223) | 0;
    const isBright = ((lineSeed >>> 20) & 1) === 1;
    const alpha = 0.007 + (((lineSeed >>> 8) & 0xff) / 255) * 0.018;
    ctx.strokeStyle = isBright
      ? `rgba(225, 232, 245, ${alpha.toFixed(4)})`
      : `rgba(0, 0, 0, ${(alpha * 2.0).toFixed(4)})`;
    ctx.beginPath();
    ctx.moveTo(-diagSpan * 0.55, yPos);
    ctx.lineTo(diagSpan * 0.55, yPos);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Forged obsidian fine metallic grain (dark-calibrated, never muddy)
  try {
    const imgData = ctx.getImageData(0, 0, pixelSize, pixelSize);
    const data = imgData.data;
    let seed = 918273;
    const grainStrength = 6.2;
    for (let i = 0; i < data.length; i += 4) {
      // Check alpha/squircle interior via coordinate or slight base luminance
      if (data[i] + data[i + 1] + data[i + 2] > 0) {
        seed = (seed * 1664525 + 1013904223) | 0;
        const rVal = ((seed >>> 16) & 0xff) / 255 - 0.5;
        // Occasional crisp forged micro-speckle
        const glint = rVal > 0.468 ? 8 : 0;
        const delta = rVal * grainStrength + glint;
        data[i] = clamp(data[i] + delta, 0, 255);
        data[i + 1] = clamp(data[i + 1] + delta, 0, 255);
        data[i + 2] = clamp(data[i + 2] + delta * 1.05, 0, 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Gracefully skip pixel grain if readback is unavailable
  }

  // 5. Deep pitch-black central void beneath the floating chrome slabs
  const wellGrad = ctx.createRadialGradient(
    cx,
    cy,
    halfSize * 0.05,
    cx,
    cy,
    halfSize * 0.72
  );
  wellGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  wellGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.32)');
  wellGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wellGrad;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  ctx.restore();
  return off;
}

/**
 * Draws the tight, crisp stainless silhouette shimmer sweeping softly across
 * the pitch-black forged shell and gliding around its machined rim bevel.
 */
function drawForgedBlackShimmer(ctx, pixelSize, timeSec) {
  const cx = pixelSize * 0.5;
  const cy = pixelSize * 0.5;
  const halfSize = pixelSize * 0.442;

  const phase = (timeSec / 2.9) * TAU;
  const sweep = Math.sin(phase);

  ctx.save();
  buildSquirclePath(ctx, cx, cy, halfSize, 4.65, 180);
  ctx.clip();

  // 1. Tight specular forged-steel shimmer ribbon (keeps background pitch black elsewhere)
  const offset = sweep * halfSize * 0.48;
  const shimmerGrad = ctx.createLinearGradient(
    cx - halfSize * 1.15 + offset,
    cy - halfSize * 1.15 - offset * 0.32,
    cx + halfSize * 1.15 + offset,
    cy + halfSize * 1.15 - offset * 0.32
  );
  shimmerGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  shimmerGrad.addColorStop(0.40, 'rgba(215, 224, 238, 0.0)');
  shimmerGrad.addColorStop(0.49, 'rgba(235, 242, 252, 0.055)');
  shimmerGrad.addColorStop(0.52, 'rgba(255, 255, 255, 0.075)');
  shimmerGrad.addColorStop(0.58, 'rgba(210, 220, 235, 0.018)');
  shimmerGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shimmerGrad;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  // 2. Subtle corner specular stainless reflection (upper-right silhouette glow)
  const spotX1 = cx + halfSize * (0.56 + Math.cos(phase) * 0.10);
  const spotY1 = cy - halfSize * (0.54 + Math.sin(phase) * 0.09);
  const lobe1 = ctx.createRadialGradient(
    spotX1,
    spotY1,
    halfSize * 0.02,
    spotX1,
    spotY1,
    halfSize * 0.78
  );
  lobe1.addColorStop(0.0, 'rgba(235, 242, 255, 0.072)');
  lobe1.addColorStop(0.4, 'rgba(190, 200, 216, 0.018)');
  lobe1.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = lobe1;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  // 3. Inner machined chamfer hairline
  buildSquirclePath(ctx, cx, cy, halfSize - Math.max(1.2, pixelSize * 0.003), 4.65, 180);
  const innerBevel = ctx.createLinearGradient(
    cx - halfSize * Math.cos(phase * 0.4 + 0.65),
    cy - halfSize,
    cx + halfSize * Math.cos(phase * 0.4 + 0.65),
    cy + halfSize
  );
  innerBevel.addColorStop(0.0, 'rgba(235, 242, 252, 0.14)');
  innerBevel.addColorStop(0.26, 'rgba(140, 148, 160, 0.035)');
  innerBevel.addColorStop(0.72, 'rgba(40, 44, 52, 0.015)');
  innerBevel.addColorStop(1.0, 'rgba(215, 224, 238, 0.11)');
  ctx.strokeStyle = innerBevel;
  ctx.lineWidth = Math.max(1.1, pixelSize * 0.0036);
  ctx.stroke();

  ctx.restore();

  // 4. Crisp shimmering stainless silhouette bevel rim around the pitch-black shell
  buildSquirclePath(ctx, cx, cy, halfSize, 4.65, 180);
  const rimAngle = phase * 0.5 - 0.55;
  const rx = Math.cos(rimAngle) * halfSize * 1.05;
  const ry = Math.sin(rimAngle) * halfSize * 1.05;
  const outerRim = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  outerRim.addColorStop(0.0, 'rgba(240, 245, 252, 0.44)');
  outerRim.addColorStop(0.18, 'rgba(180, 190, 205, 0.16)');
  outerRim.addColorStop(0.48, 'rgba(35, 38, 46, 0.05)');
  outerRim.addColorStop(0.80, 'rgba(175, 185, 200, 0.18)');
  outerRim.addColorStop(1.0, 'rgba(235, 242, 252, 0.38)');
  ctx.strokeStyle = outerRim;
  ctx.lineWidth = Math.max(1.1, pixelSize * 0.0032);
  ctx.stroke();
}

/**
 * ============================================================================
 * ZERO-REVERSE SEQUENTIAL SPINNER CHOREOGRAPHY ENGINE
 * ============================================================================
 * Key guarantees:
 * 1. Fixed ring coordinates: every blade stays anchored on its exact station
 *    theta_idx = -idx * 45 deg (never drifts or jumps backward on settle).
 * 2. Continuous `loop` mode (T_SPIN = 1.45s):
 *    Seamless C-infinity traveling Mobius wave around all 8 blades.
 *    Adjacent blades cascade by -22.5 deg (forming the cohesive "bulat utuh" ring)
 *    with zero seam between blade 7 and blade 0, zero pauses, zero jerks.
 * 3. `mp4` 10-second mode (00:00 -> 00:09.99):
 *    - 00:00.00 -> 00:06.00: Crisp fluid cruising spinner wave.
 *    - 00:06.00 -> 00:08.05: Silky ball-bearing Hermite deceleration forward-only
 *      (strictly monotonic, ZERO reverse!) settling crisply onto exact 00:08 detents.
 *    - 00:08.05 -> 00:09.25: Crisp resting 00:08 / 00:09 static mark.
 *    - 00:09.25 -> 00:10.00: Smooth forward-only Hermite spin-up back into exact
 *      t = 0.00 cruising position & velocity (zero jump, zero reverse).
 */
const T_SPIN = 1.45; // Snappy, fluid 180-deg wave period at 1x speed
const WAVE_MOD = 0.24; // Subtle rhythmic spinner velocity pulse (min speed = 0.76x, never stalls)

const T_DECEL_START = 6.0;
const T_STOP = 8.05;
const T_LAUNCH_START = 9.25;
const T_MP4_TOTAL = 10.0;

/** Monotonic cruising wave progress (in half-turns, 1.0 = 180 deg). */
function waveProgress(u) {
  return u - (WAVE_MOD / TAU) * Math.sin(TAU * u);
}

/** Strictly positive cruising angular velocity (half-turns per second). */
function waveVelocity(u) {
  return (1 - WAVE_MOD * Math.cos(TAU * u)) / T_SPIN;
}

function computeBladeStates(timeSec, mode = 'mp4') {
  const N = 8;
  const states = new Array(N);

  // Static resting icon mark (00:08 & 00:09)
  if (mode === 'static') {
    for (let idx = 0; idx < N; idx++) {
      const theta = -idx * (Math.PI / 4);
      states[idx] = { theta, phi: theta };
    }
    return states;
  }

  // Infinite butter-smooth continuous sequential spinner loop
  if (mode === 'loop') {
    for (let idx = 0; idx < N; idx++) {
      const theta = -idx * (Math.PI / 4);
      const u = timeSec / T_SPIN - idx / N;
      const progress = waveProgress(u);
      // Strictly forward clockwise rotation
      const phi = theta - progress * Math.PI;
      states[idx] = { theta, phi };
    }
    return states;
  }

  // Exact 10.0s timeline with zero-reverse spinner deceleration & launch
  const tMod = ((timeSec % T_MP4_TOTAL) + T_MP4_TOTAL) % T_MP4_TOTAL;
  const dDecel = T_STOP - T_DECEL_START;
  const dLaunch = T_MP4_TOTAL - T_LAUNCH_START;

  for (let idx = 0; idx < N; idx++) {
    const theta = -idx * (Math.PI / 4);

    if (tMod <= T_DECEL_START) {
      // Phase 1: Full fluid cruising sequential wave
      const u = tMod / T_SPIN - idx / N;
      const progress = waveProgress(u);
      states[idx] = { theta, phi: theta - progress * Math.PI };
      continue;
    }

    // Compute exact C1 exit state at T_DECEL_START for this blade
    const uDecel0 = T_DECEL_START / T_SPIN - idx / N;
    const pDecel0 = waveProgress(uDecel0);
    const vDecel0 = waveVelocity(uDecel0);

    // Choose the next FORWARD integer detent (K * PI) so m0 <= 2.15 (guaranteed zero reverse!)
    const minForwardDecel = (vDecel0 * dDecel) / 2.15;
    const kRest = Math.ceil(pDecel0 + Math.max(0.72, minForwardDecel));

    if (tMod < T_STOP) {
      // Phase 2: Silky forward-only spinner deceleration to crisp 00:08 magnetic stop
      const deltaDecel = kRest - pDecel0;
      const m0 = (vDecel0 * dDecel) / deltaDecel;
      const x = (tMod - T_DECEL_START) / dDecel;
      const progress = pDecel0 + deltaDecel * hermiteDecel(x, m0);
      states[idx] = { theta, phi: theta - progress * Math.PI };
      continue;
    }

    if (tMod <= T_LAUNCH_START) {
      // Phase 3: Crisp resting 00:08 / 00:09 static cardinal star
      states[idx] = { theta, phi: theta - kRest * Math.PI };
      continue;
    }

    // Phase 4: Forward-only smooth Hermite launch from rest back into exact t = 0.0 cruise
    const uCruise0 = -idx / N;
    const pCruise0 = waveProgress(uCruise0);
    const vCruise0 = waveVelocity(uCruise0);

    // Forward distance mod 1 from integer kRest to pCruise0 (mod 1)
    let deltaLaunch = ((pCruise0 % 1) + 1) % 1;
    const minForwardLaunch = Math.max(0.32, (vCruise0 * dLaunch) / 2.15);
    while (deltaLaunch < minForwardLaunch) {
      deltaLaunch += 1.0;
    }

    const m1 = (vCruise0 * dLaunch) / deltaLaunch;
    const xLaunch = (tMod - T_LAUNCH_START) / dLaunch;
    const progress = kRest + deltaLaunch * hermiteAccel(xLaunch, m1);
    states[idx] = { theta, phi: theta - progress * Math.PI };
  }

  return states;
}

/**
 * ============================================================================
 * 3D STANDING STAINLESS SLAB FACES (VERIFIED OUTWARD WINDING)
 * ============================================================================
 */
const SLAB_FACES = [
  { indices: [0, 3, 2, 1], kind: 'broad' },  // +Z broad mirror face
  { indices: [5, 6, 7, 4], kind: 'broad' },  // -Z broad mirror face
  { indices: [4, 0, 1, 5], kind: 'top' },    // +Y top thickness edge (obsidian black)
  { indices: [3, 7, 6, 2], kind: 'bottom' }, // -Y bottom thickness edge
  { indices: [1, 2, 6, 5], kind: 'end' },    // +X vertical side edge (polished silver)
  { indices: [4, 7, 3, 0], kind: 'end' },    // -X vertical side edge (polished silver)
];

/**
 * ============================================================================
 * REUSABLE STANDALONE 1:1 REACT COMPONENT
 * ============================================================================
 */
export function KineticApertureIcon({
  time = null,
  playing = true,
  mode = 'mp4',
  speed = 1,
  interactive = false,
  onTimeUpdate = null,
  className = '',
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const shellCacheRef = useRef({ size: 0, canvas: null });

  const internalTimeRef = useRef(0);
  const lastFrameRef = useRef(null);
  const pointerTiltRef = useRef({ targetX: 0, targetY: 0, curX: 0, curY: 0 });
  const propsRef = useRef({ time, playing, mode, speed, interactive, onTimeUpdate });

  useEffect(() => {
    propsRef.current = { time, playing, mode, speed, interactive, onTimeUpdate };
    if (typeof time === 'number') {
      internalTimeRef.current = time;
    }
  }, [time, playing, mode, speed, interactive, onTimeUpdate]);

  const renderScene = useCallback((ctx, pixelSize, currentTime, tiltX, tiltY, currentMode) => {
    // 1. Cached Forged Obsidian Black stainless base
    if (!shellCacheRef.current.canvas || shellCacheRef.current.size !== pixelSize) {
      shellCacheRef.current = {
        size: pixelSize,
        canvas: createForgedBlackCache(pixelSize),
      };
    }

    ctx.drawImage(shellCacheRef.current.canvas, 0, 0);

    // 2. Crisp real-time forged-steel silhouette shimmer & rim highlight
    const shimmerClock = currentMode === 'static' ? 0.55 : currentTime;
    drawForgedBlackShimmer(ctx, pixelSize, shimmerClock);

    // 3. Calibrated 3D dimensions
    const S = pixelSize;
    const cxCenter = S * 0.5;
    const cyCenter = S * 0.5;

    const ringRadius = S * 0.194;
    const halfW = S * 0.071;
    const halfH = S * 0.068;
    const halfT = S * 0.0125;
    const pitchAlpha = 45.5 * DEG;

    const cameraZ = S * 2.35;
    const focal = cameraZ;

    const localVerts = [
      [-halfW, halfH, halfT],
      [halfW, halfH, halfT],
      [halfW, -halfH, halfT],
      [-halfW, -halfH, halfT],
      [-halfW, halfH, -halfT],
      [halfW, halfH, -halfT],
      [halfW, -halfH, -halfT],
      [-halfW, -halfH, -halfT],
    ];

    const bladeStates = computeBladeStates(currentTime, currentMode);
    const lightShift = (shimmerClock / 2.9) * TAU;

    // 4. Deep grounded ambient occlusion under each floating stainless slab
    ctx.save();
    for (let k = 0; k < bladeStates.length; k++) {
      const { theta } = bladeStates[k];
      const bx = cxCenter + Math.cos(theta) * ringRadius;
      const by = cyCenter - Math.sin(theta) * ringRadius + S * 0.018;
      const aoGrad = ctx.createRadialGradient(bx, by, S * 0.01, bx, by, S * 0.105);
      aoGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
      aoGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.30)');
      aoGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aoGrad;
      ctx.beginPath();
      ctx.arc(bx, by, S * 0.105, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // 5. Project all visible 3D faces across all 8 blades
    const renderQuads = [];

    for (let k = 0; k < bladeStates.length; k++) {
      const { theta, phi } = bladeStates[k];
      const bx = Math.cos(theta) * ringRadius;
      const by = Math.sin(theta) * ringRadius;

      const worldVerts = new Array(8);
      const screenVerts = new Array(8);

      for (let i = 0; i < 8; i++) {
        const w = transformSlabVertex(
          localVerts[i],
          bx,
          by,
          phi,
          pitchAlpha,
          tiltX,
          tiltY
        );
        worldVerts[i] = w;
        const scale = focal / (cameraZ - w[2]);
        screenVerts[i] = [
          cxCenter + w[0] * scale,
          cyCenter - w[1] * scale,
        ];
      }

      for (let f = 0; f < SLAB_FACES.length; f++) {
        const face = SLAB_FACES[f];
        const [i0, i1, i2, i3] = face.indices;

        const v0 = worldVerts[i0];
        const v1 = worldVerts[i1];
        const v2 = worldVerts[i2];
        const v3 = worldVerts[i3];

        const e1 = vecSub(v1, v0);
        const e2 = vecSub(v3, v0);
        const normal = vecNormalize(vecCross(e1, e2));

        const cx = (v0[0] + v1[0] + v2[0] + v3[0]) * 0.25;
        const cy = (v0[1] + v1[1] + v2[1] + v3[1]) * 0.25;
        const cz = (v0[2] + v1[2] + v2[2] + v3[2]) * 0.25;

        const viewVec = vecNormalize([-cx, -cy, cameraZ - cz]);
        const facing = vecDot(normal, viewVec);
        if (facing <= 0.002) continue;

        const viewTop = vecNormalize([-v0[0], -v0[1], cameraZ - v0[2]]);
        const viewBot = vecNormalize([-v2[0], -v2[1], cameraZ - v2[2]]);

        const nTop = vecNormalize([normal[0] - 0.06, normal[1] + 0.14, normal[2]]);
        const nBot = vecNormalize([normal[0] + 0.06, normal[1] - 0.14, normal[2]]);

        let lumTop = sampleStudioLight(nTop, viewTop, lightShift);
        let lumMid = sampleStudioLight(normal, viewVec, lightShift);
        let lumBot = sampleStudioLight(nBot, viewBot, lightShift);

        const lowerLeftBoost = clamp(
          (-bx / ringRadius) * 0.07 + (-by / ringRadius) * 0.12,
          -0.06,
          0.16
        );

        if (face.kind === 'top') {
          lumTop = clamp(lumTop * 0.28, 0.02, 0.09);
          lumMid = clamp(lumMid * 0.32, 0.025, 0.11);
          lumBot = clamp(lumBot * 0.38, 0.03, 0.13);
        } else if (face.kind === 'end') {
          lumTop = clamp(lumTop * 0.85 + 0.26, 0.24, 0.82);
          lumMid = clamp(lumMid * 0.96 + 0.34 + lowerLeftBoost * 0.4, 0.34, 0.95);
          lumBot = clamp(lumBot * 1.05 + 0.42 + lowerLeftBoost * 0.5, 0.46, 0.99);
        } else if (face.kind === 'broad') {
          lumTop = clamp(lumTop * 0.92 + lowerLeftBoost * 0.5, 0.04, 0.97);
          lumMid = clamp(lumMid * 1.02 + lowerLeftBoost * 0.85, 0.05, 1.0);
          lumBot = clamp(lumBot * 1.12 + lowerLeftBoost * 1.05, 0.07, 1.0);
        }

        const depthKey = cz - cy * 0.08;

        renderQuads.push({
          pts: [screenVerts[i0], screenVerts[i1], screenVerts[i2], screenVerts[i3]],
          depth: depthKey,
          kind: face.kind,
          lumTop,
          lumMid,
          lumBot,
        });
      }
    }

    // 6. Back-to-front painter's sort
    renderQuads.sort((a, b) => a.depth - b.depth);

    // 7. Rasterize machined stainless steel polygons
    const strokeW = Math.max(0.75, S * 0.0017);

    for (let q = 0; q < renderQuads.length; q++) {
      const quad = renderQuads[q];
      const [p0, p1, p2, p3] = quad.pts;

      const grad = ctx.createLinearGradient(p0[0], p0[1], p2[0], p2[1]);
      grad.addColorStop(0.0, stainlessColor(quad.lumTop));
      grad.addColorStop(0.5, stainlessColor(quad.lumMid));
      grad.addColorStop(1.0, stainlessColor(quad.lumBot));

      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.lineTo(p3[0], p3[1]);
      ctx.closePath();

      ctx.fillStyle = grad;
      ctx.fill();

      if (quad.kind === 'top') {
        ctx.strokeStyle = stainlessColor(0.16, 0.38);
      } else if (quad.kind === 'end') {
        ctx.strokeStyle = stainlessColor(clamp(quad.lumBot + 0.06, 0.4, 0.98), 0.72);
      } else {
        const rimLum = clamp(quad.lumMid * 0.85 + 0.14, 0.14, 0.94);
        ctx.strokeStyle = stainlessColor(rimLum, 0.46);
      }
      ctx.lineWidth = strokeW;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }, []);

  // Main 60/120fps animation loop & HiDPI ResizeObserver
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let pixelSize = 512;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const cssSize = Math.max(64, Math.round(Math.min(rect.width, rect.height)));
      pixelSize = Math.round(cssSize * dpr);
      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    const tick = (now) => {
      const {
        time: controlledTime,
        playing: isPlaying,
        mode: curMode,
        speed: curSpeed,
        interactive: isInteractive,
        onTimeUpdate: notifyTime,
      } = propsRef.current;

      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      if (isPlaying && curMode !== 'static') {
        if (curMode === 'loop') {
          // Seamless continuous accumulation (wraps cleanly on exact T_SPIN*2 period)
          internalTimeRef.current =
            (internalTimeRef.current + dt * curSpeed) % (T_SPIN * 2);
        } else {
          internalTimeRef.current =
            (internalTimeRef.current + dt * curSpeed) % T_MP4_TOTAL;
        }
        if (notifyTime) {
          notifyTime(internalTimeRef.current);
        }
      } else if (typeof controlledTime === 'number') {
        internalTimeRef.current = controlledTime;
      }

      const pt = pointerTiltRef.current;
      const targetX = isInteractive ? pt.targetX : 0;
      const targetY = isInteractive ? pt.targetY : 0;
      pt.curX += (targetX - pt.curX) * Math.min(1, dt * 9);
      pt.curY += (targetY - pt.curY) * Math.min(1, dt * 9);

      renderScene(
        ctx,
        pixelSize,
        internalTimeRef.current,
        pt.curX,
        pt.curY,
        curMode
      );

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      lastFrameRef.current = null;
    };
  }, [renderScene]);

  const handlePointerMove = useCallback((e) => {
    if (!propsRef.current.interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const nx = ((clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTiltRef.current.targetY = clamp(nx, -1, 1) * 14 * DEG;
    pointerTiltRef.current.targetX = clamp(ny, -1, 1) * 12 * DEG;
  }, []);

  const handlePointerLeave = useCallback(() => {
    pointerTiltRef.current.targetX = 0;
    pointerTiltRef.current.targetY = 0;
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerLeave}
      className={`relative aspect-square w-full select-none overflow-hidden ${className}`}
      aria-label="Kinetic Forged Black Stainless Aperture Icon"
      role="img"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        style={{ touchAction: interactive ? 'none' : 'auto' }}
      />
    </div>
  );
}

/**
 * ============================================================================
 * MAIN SHOWCASE APPLICATION
 * ============================================================================
 */
const SPEED_OPTIONS = [0.5, 1, 2, 3];

export default function App() {
  const [playing, setPlaying] = useState(true);
  const [mode, setMode] = useState('mp4'); // 'mp4' | 'loop' | 'static'
  const [speed, setSpeed] = useState(1);
  const [interactive, setInteractive] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [scrubTime, setScrubTime] = useState(null);

  const lastUiSyncRef = useRef(0);

  const duration = mode === 'loop' ? T_SPIN * 2 : T_MP4_TOTAL;
  const secondMarks = useMemo(
    () => (mode === 'loop' ? [0, 0.7, 1.45, 2.2] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    [mode]
  );

  const handleTimeUpdate = useCallback((t) => {
    const now = performance.now();
    if (now - lastUiSyncRef.current > 45) {
      lastUiSyncRef.current = now;
      setDisplayTime(t);
    }
  }, []);

  const handleScrub = useCallback((val) => {
    const t = parseFloat(val);
    setPlaying(false);
    setScrubTime(t);
    setDisplayTime(t);
  }, []);

  const handleJumpTime = useCallback((t) => {
    setPlaying(false);
    setScrubTime(t);
    setDisplayTime(t);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (mode === 'static') {
      setMode('mp4');
      setScrubTime(null);
      setPlaying(true);
      return;
    }
    setPlaying((prev) => {
      if (!prev) setScrubTime(null);
      return !prev;
    });
  }, [mode]);

  const handleReset = useCallback(() => {
    setScrubTime(0);
    setDisplayTime(0);
    if (mode === 'static') setMode('mp4');
    setPlaying(true);
    requestAnimationFrame(() => setScrubTime(null));
  }, [mode]);

  const handleModeChange = useCallback((nextMode) => {
    setMode(nextMode);
    if (nextMode === 'static') {
      setPlaying(false);
      setDisplayTime(8.1);
      setScrubTime(8.1);
    } else {
      setScrubTime(0);
      setDisplayTime(0);
      setPlaying(true);
      requestAnimationFrame(() => setScrubTime(null));
    }
  }, []);

  const formatTimestamp = (sec) => {
    const clamped = clamp(sec, 0, duration - 0.01);
    const whole = Math.floor(clamped);
    const tenths = Math.floor((clamped - whole) * 10);
    return `00:0${whole}.${tenths}`;
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-between bg-black px-4 py-6 text-zinc-200 antialiased selection:bg-white/20">
      {/* Top subtle status bar */}
      <header className="flex w-full max-w-md items-center justify-between text-xs text-zinc-500">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full transition-colors ${
              playing && mode !== 'static'
                ? 'bg-zinc-100 shadow-[0_0_8px_rgba(255,255,255,0.7)]'
                : 'bg-zinc-600'
            }`}
          />
          <span className="font-medium tracking-wide text-zinc-400">
            KineticApertureIcon
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          {mode === 'static'
            ? '00:08 · STATIC'
            : `${formatTimestamp(displayTime)} · ${speed}x`}
        </span>
      </header>

      {/* Main 1:1 Stage */}
      <main className="flex w-full flex-1 items-center justify-center py-4">
        <div className="w-full max-w-[380px] sm:max-w-[420px]">
          <KineticApertureIcon
            time={scrubTime}
            playing={playing}
            mode={mode}
            speed={speed}
            interactive={interactive}
            onTimeUpdate={handleTimeUpdate}
          />
        </div>
      </main>

      {/* Minimal Forged-Obsidian Playback & Speed Control Dock */}
      <footer className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-zinc-950/90 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] backdrop-blur-xl">
        {mode !== 'static' && (
          <div className="mb-3">
            <input
              type="range"
              min={0}
              max={duration - 0.01}
              step={0.01}
              value={clamp(displayTime, 0, duration - 0.01)}
              onChange={(e) => handleScrub(e.target.value)}
              aria-label="Timeline scrubber"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-zinc-100 transition-opacity hover:bg-zinc-700"
            />
            <div className="mt-2 flex items-center justify-between gap-0.5">
              {secondMarks.map((sec) => {
                const isActive =
                  mode === 'loop'
                    ? Math.abs(displayTime - sec) < 0.35
                    : Math.floor(displayTime) === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => handleJumpTime(sec)}
                    className={`rounded-md px-1.5 py-1 font-mono text-[10px] transition-all ${
                      isActive
                        ? 'bg-white/15 font-semibold text-white'
                        : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-300'
                    }`}
                  >
                    {mode === 'loop' ? `${sec.toFixed(1)}s` : `0${sec}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.08] text-white transition hover:bg-white/15 active:scale-95"
              aria-label={playing ? 'Pause animation' : 'Play animation'}
            >
              {playing && mode !== 'static' ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px]" />
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-400 transition hover:bg-white/10 hover:text-white active:scale-95"
              aria-label="Restart timeline"
              title="Restart (00:00)"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Animation Mode Selector */}
          <div className="flex items-center rounded-xl border border-white/[0.07] bg-black/70 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => handleModeChange('mp4')}
              className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                mode === 'mp4'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              1:1 MP4
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('loop')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                mode === 'loop'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Repeat className="h-3 w-3" />
              Loop
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('static')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                mode === 'static'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Square className="h-2.5 w-2.5" />
              00:08
            </button>
          </div>

          {/* Interactive 3D Toggle */}
          <button
            type="button"
            onClick={() => setInteractive((v) => !v)}
            className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-medium transition active:scale-95 ${
              interactive
                ? 'border-white/25 bg-white/15 text-white'
                : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
            }`}
            title="Toggle interactive 3D pointer tilt"
          >
            <Sparkles className="h-3.5 w-3.5" />
            3D
          </button>
        </div>

        {/* Dedicated Speed Mode Bar (0.5x / 1x / 2x / 3x) */}
        {mode !== 'static' && (
          <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
            <span className="text-[11px] font-medium text-zinc-500">
              Spin Speed
            </span>
            <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-black/70 p-0.5">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSpeed(opt)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                    speed === opt
                      ? 'bg-white/15 text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {opt}x
                </button>
              ))}
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}