import type { MascotHandPose } from '@/shared/config';
import { clamp, lerp, smoothstep } from './palette';
import type { GhostEmotion } from './viseme';

export interface ClothArmSpec {
  side: -1 | 1;
  reach: number;
  hip: number;
  ax: number;
  ay: number;
  mx: number;
  my: number;
  ex: number;
  ey: number;
  s1nx: number;
  s1ny: number;
  s1Len: number;
  s2nx: number;
  s2ny: number;
  s2Len: number;
  rStart: number;
  rMid: number;
  rEnd: number;
  blendK: number;
}

export interface ClothArmHit {
  d: number;
  px: number;
  py: number;
  proj: number;
  rHere: number;
  side: -1 | 1;
  reach: number;
  blendK: number;
}

export function sminWithBlend(a: number, b: number, k: number): { d: number; h: number } {
  if (k <= 0.001) {
    return a <= b ? { d: a, h: 1.0 } : { d: b, h: 0.0 };
  }
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0.0, 1.0);
  const d = lerp(b, a, h) - k * h * (1.0 - h);
  return { d, h };
}

export function buildClothArmSpec(params: {
  side: -1 | 1;
  reachRaw: number;
  liftVal: number;
  hipRaw: number;
  armSpineX: number;
  armAnchorY: number;
  headCenterY: number;
  headR: number;
  gazeYaw: number;
  clothMidX: number;
  clothPhase: number;
}): ClothArmSpec | null {
  const reach = clamp(params.reachRaw, 0, 1.4);
  const hip = clamp(params.hipRaw, 0, 1);
  if (reach <= 0.025) return null;

  const { side, liftVal, armSpineX, armAnchorY, headCenterY, headR, gazeYaw, clothMidX, clothPhase } =
    params;

  const turnScale = 1.0 + side * gazeYaw * 0.12;
  const ax = armSpineX + side * (headR * 0.48) + gazeYaw * 1.4;
  const ay = armAnchorY;

  const openEx =
    armSpineX + side * lerp(9.0, 35.5 * turnScale, reach) + clothMidX * 0.15 * reach;
  const openEy =
    headCenterY + lerp(22.5, 16.0 - liftVal * 11.5, reach) + Math.sin(clothPhase - 1.2) * 0.9 * reach;
  const openMx = lerp(ax, openEx, 0.52);
  const openMy = lerp(ay, openEy, 0.52) + 1.8 * reach;

  const hipMx =
    armSpineX + side * lerp(10.0, 29.5 * turnScale, reach) + clothMidX * 0.18 * reach;
  const hipMy = headCenterY + lerp(23.0, 29.5, reach);
  const hipEx =
    armSpineX + side * lerp(9.0, 16.5 * turnScale, reach) + clothMidX * 0.24 * reach;
  const hipEy = headCenterY + lerp(26.0, 38.5, reach);

  const mx = lerp(openMx, hipMx, hip);
  const my = lerp(openMy, hipMy, hip);
  const ex = lerp(openEx, hipEx, hip);
  const ey = lerp(openEy, hipEy, hip);

  const s1dx = mx - ax;
  const s1dy = my - ay;
  const s1Len = Math.max(0.001, Math.hypot(s1dx, s1dy));
  const s2dx = ex - mx;
  const s2dy = ey - my;
  const s2Len = Math.max(0.001, Math.hypot(s2dx, s2dy));

  return {
    side,
    reach,
    hip,
    ax,
    ay,
    mx,
    my,
    ex,
    ey,
    s1nx: s1dx / s1Len,
    s1ny: s1dy / s1Len,
    s1Len,
    s2nx: s2dx / s2Len,
    s2ny: s2dy / s2Len,
    s2Len,
    rStart: lerp(6.8, 10.2, Math.min(1.15, reach)),
    rMid: lerp(5.2, lerp(7.2, 6.2, hip), Math.min(1.15, reach)),
    rEnd: lerp(3.4, lerp(4.7, 5.4, hip), Math.min(1.15, reach)),
    blendK: lerp(11.0, 8.6, hip) * smoothstep(0.025, 0.5, reach),
  };
}

export function evalClothArmSDF(arm: ClothArmSpec, x: number, y: number): ClothArmHit {
  const p1 = clamp(((x - arm.ax) * arm.s1nx + (y - arm.ay) * arm.s1ny) / arm.s1Len, 0, 1);
  const px1 = arm.ax + arm.s1nx * (p1 * arm.s1Len);
  const py1 = arm.ay + arm.s1ny * (p1 * arm.s1Len);
  const drape1 =
    y > py1 ? Math.sin(p1 * Math.PI) * 2.4 * arm.reach * (1 - arm.hip * 0.55) : 0;
  const r1 = lerp(arm.rStart, arm.rMid, p1) + drape1;
  const d1 = Math.hypot(x - px1, y - py1) - r1;

  const p2 = clamp(((x - arm.mx) * arm.s2nx + (y - arm.my) * arm.s2ny) / arm.s2Len, 0, 1);
  const px2 = arm.mx + arm.s2nx * (p2 * arm.s2Len);
  const py2 = arm.my + arm.s2ny * (p2 * arm.s2Len);
  const drape2 =
    y > py2 ? Math.sin(p2 * Math.PI) * 2.2 * arm.reach * (1 - arm.hip * 0.65) : 0;
  const r2 = lerp(arm.rMid, arm.rEnd, p2) + drape2;
  const d2 = Math.hypot(x - px2, y - py2) - r2;

  if (d1 <= d2) {
    return {
      d: d1,
      px: px1,
      py: py1,
      proj: p1 * 0.5,
      rHere: r1,
      side: arm.side,
      reach: arm.reach,
      blendK: arm.blendK,
    };
  }
  return {
    d: d2,
    px: px2,
    py: py2,
    proj: 0.5 + p2 * 0.5,
    rHere: r2,
    side: arm.side,
    reach: arm.reach,
    blendK: arm.blendK,
  };
}

export interface ArmPoseTargets {
  reachL: number;
  reachR: number;
  liftL: number;
  liftR: number;
  hipL: number;
  hipR: number;
}

export function resolveHandPoseTargets(params: {
  pose: MascotHandPose;
  emotion: GhostEmotion;
  roamMode: string;
  isSpoofClose: boolean;
  elapsed: number;
}): ArmPoseTargets {
  const { pose, emotion, roamMode, isSpoofClose, elapsed } = params;
  if (roamMode === 'spoof-prep') {
    return { reachL: 0, reachR: 0, liftL: 0, liftR: 0, hipL: 0, hipR: 0 };
  }
  if (isSpoofClose) {
    return { reachL: 1.02, reachR: 1.02, liftL: 0.9, liftR: 0.9, hipL: 0, hipR: 0 };
  }
  if (emotion === 'angry') {
    return {
      reachL: 0.96,
      reachR: 0.96,
      liftL: 0.34 + Math.sin(elapsed * 10.5) * 0.14,
      liftR: 0.34 + Math.cos(elapsed * 11.2) * 0.14,
      hipL: 0,
      hipR: 0,
    };
  }
  if (emotion === 'sleepy' || emotion === 'dark') {
    return { reachL: 0, reachR: 0, liftL: 0, liftR: 0, hipL: 0, hipR: 0 };
  }

  switch (pose) {
    case 'right-up-left-hip':
      return { reachL: 0.94, reachR: 0.96, liftL: 0, liftR: 0.78, hipL: 1, hipR: 0 };
    case 'left-up-right-hip':
      return { reachL: 0.96, reachR: 0.94, liftL: 0.78, liftR: 0, hipL: 0, hipR: 1 };
    case 'both-hips':
      return { reachL: 0.94, reachR: 0.94, liftL: 0, liftR: 0, hipL: 1, hipR: 1 };
    case 'cheer':
      return { reachL: 0.96, reachR: 0.96, liftL: 0.65, liftR: 0.65, hipL: 0, hipR: 0 };
    case 'wave-right':
      return {
        reachL: 0,
        reachR: 0.95,
        liftL: 0,
        liftR: 0.58 + Math.sin(elapsed * 4.2) * 0.22,
        hipL: 0,
        hipR: 0,
      };
    case 'rest':
    default:
      return { reachL: 0, reachR: 0, liftL: 0, liftR: 0, hipL: 0, hipR: 0 };
  }
}
