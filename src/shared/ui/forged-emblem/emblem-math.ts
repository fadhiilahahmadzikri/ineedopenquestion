export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

// Shared squircle & cycle constants calibrated from POC object1 & object2
export const SQUIRCLE_EXPONENT = 4.65;
export const SQUIRCLE_HALF_RATIO = 0.442;
export const ORB_CENTER_Y_UV = 0.006;
export const ORB_RADIUS_UV = 0.562;
export const ORB_SPIN_PERIOD_SEC = 8.0;
export const ORB_CYCLE_TOTAL_SEC = 16.0;
export const ORB_STATIC_TIME_SEC = 0.55;
export const APERTURE_SPIN_SEC = 1.45;
export const APERTURE_SHOWCASE_TOTAL_SEC = 10.0;
export const APERTURE_STATIC_TIME_SEC = 8.1;
export const MAX_EMBLEM_DPR = 2.5;

export type Vec3 = readonly [number, number, number];

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function hermiteDecel(x: number, m0: number): number {
  const t = clamp(x, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;
  return m0 * t + (3 - 2 * m0) * t2 + (m0 - 2) * t3;
}

export function hermiteAccel(x: number, m1: number): number {
  const t = clamp(x, 0, 1);
  return 1 - hermiteDecel(1 - t, m1);
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vecNormalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function buildSquirclePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfSize: number,
  exponent = SQUIRCLE_EXPONENT,
  steps = 180,
): void {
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

export function sampleStudioLight(normal: Vec3, viewDir: Vec3, lightShift = 0): number {
  const n = vecNormalize(normal);
  const v = vecNormalize(viewDir);

  const ndotv = Math.max(0, vecDot(n, v));
  const rx = 2 * ndotv * n[0] - v[0];
  const ry = 2 * ndotv * n[1] - v[1];
  const rz = 2 * ndotv * n[2] - v[2];
  const r = vecNormalize([rx, ry, rz]);

  const sx = Math.sin(lightShift) * 0.07;
  const sy = Math.cos(lightShift) * 0.04;

  let lum = 0.06;

  const keyRight = vecNormalize([0.76 + sx, -0.44 + sy, 0.48]);
  const dotRight = Math.max(0, vecDot(r, keyRight));
  lum += Math.pow(dotRight, 2.35) * 1.28 + Math.pow(dotRight, 11) * 0.44;

  const keyLeft = vecNormalize([-0.74 + sx, -0.42 - sy, 0.52]);
  const dotLeft = Math.max(0, vecDot(r, keyLeft));
  lum += Math.pow(dotLeft, 2.65) * 0.96 + Math.pow(dotLeft, 12) * 0.3;

  const lowBounce = vecNormalize([0.04, -0.86, 0.51]);
  const dotLow = Math.max(0, vecDot(r, lowBounce));
  lum += Math.pow(dotLow, 3.6) * 0.36;

  lum += Math.pow(1 - ndotv, 2.7) * 0.16;

  const centerFlag = Math.exp(-Math.pow(r[0] * 3.1, 2)) * clamp(0.66 - r[1] * 0.4, 0, 1);
  lum *= 1 - centerFlag * 0.56;

  const topDarkness = clamp(r[1] * 1.2, 0, 1);
  lum *= 1 - topDarkness * 0.88;

  const c = clamp(lum, 0.025, 1.0);
  return clamp(
    c < 0.5 ? 0.5 * Math.pow(c * 2, 1.14) : 1 - 0.5 * Math.pow((1 - c) * 2, 0.8),
    0.025,
    1.0,
  );
}

export function stainlessColor(lum: number, alpha = 1): string {
  const l = clamp(lum, 0, 1);
  const r = Math.round(l * 246);
  const g = Math.round(l * 248);
  const b = Math.round(Math.min(255, l * 253 + 2));
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}
