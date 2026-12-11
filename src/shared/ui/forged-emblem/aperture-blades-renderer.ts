import {
  APERTURE_SHOWCASE_TOTAL_SEC,
  APERTURE_SPIN_SEC,
  clamp,
  DEG,
  hermiteAccel,
  hermiteDecel,
  sampleStudioLight,
  stainlessColor,
  TAU,
  type Vec3,
  vecCross,
  vecDot,
  vecNormalize,
  vecSub,
} from './emblem-math';
import type { ForgedEmblemMode } from './types';

const WAVE_MOD = 0.24;
const T_DECEL_START = 6.0;
const T_STOP = 8.05;
const T_LAUNCH_START = 9.25;

interface BladeState {
  theta: number;
  phi: number;
}

interface SlabFace {
  indices: readonly [number, number, number, number];
  kind: 'broad' | 'top' | 'bottom' | 'end';
}

const SLAB_FACES: readonly SlabFace[] = [
  { indices: [0, 3, 2, 1], kind: 'broad' },
  { indices: [5, 6, 7, 4], kind: 'broad' },
  { indices: [4, 0, 1, 5], kind: 'top' },
  { indices: [3, 7, 6, 2], kind: 'bottom' },
  { indices: [1, 2, 6, 5], kind: 'end' },
  { indices: [4, 7, 3, 0], kind: 'end' },
];

function waveProgress(u: number): number {
  return u - (WAVE_MOD / TAU) * Math.sin(TAU * u);
}

function waveVelocity(u: number): number {
  return (1 - WAVE_MOD * Math.cos(TAU * u)) / APERTURE_SPIN_SEC;
}

function computeBladeStates(timeSec: number, mode: ForgedEmblemMode): BladeState[] {
  const bladeCount = 8;
  const states: BladeState[] = new Array(bladeCount);

  if (mode === 'static') {
    for (let idx = 0; idx < bladeCount; idx++) {
      const theta = -idx * (Math.PI / 4);
      states[idx] = { theta, phi: theta };
    }
    return states;
  }

  if (mode === 'loop') {
    for (let idx = 0; idx < bladeCount; idx++) {
      const theta = -idx * (Math.PI / 4);
      const u = timeSec / APERTURE_SPIN_SEC - idx / bladeCount;
      states[idx] = { theta, phi: theta - waveProgress(u) * Math.PI };
    }
    return states;
  }

  const tMod =
    ((timeSec % APERTURE_SHOWCASE_TOTAL_SEC) + APERTURE_SHOWCASE_TOTAL_SEC) %
    APERTURE_SHOWCASE_TOTAL_SEC;
  const dDecel = T_STOP - T_DECEL_START;
  const dLaunch = APERTURE_SHOWCASE_TOTAL_SEC - T_LAUNCH_START;

  for (let idx = 0; idx < bladeCount; idx++) {
    const theta = -idx * (Math.PI / 4);

    if (tMod <= T_DECEL_START) {
      const u = tMod / APERTURE_SPIN_SEC - idx / bladeCount;
      states[idx] = { theta, phi: theta - waveProgress(u) * Math.PI };
      continue;
    }

    const uDecel0 = T_DECEL_START / APERTURE_SPIN_SEC - idx / bladeCount;
    const pDecel0 = waveProgress(uDecel0);
    const vDecel0 = waveVelocity(uDecel0);
    const kRest = Math.ceil(pDecel0 + Math.max(0.72, (vDecel0 * dDecel) / 2.15));

    if (tMod < T_STOP) {
      const deltaDecel = kRest - pDecel0;
      const m0 = (vDecel0 * dDecel) / deltaDecel;
      const x = (tMod - T_DECEL_START) / dDecel;
      states[idx] = { theta, phi: theta - (pDecel0 + deltaDecel * hermiteDecel(x, m0)) * Math.PI };
      continue;
    }

    if (tMod <= T_LAUNCH_START) {
      states[idx] = { theta, phi: theta - kRest * Math.PI };
      continue;
    }

    const uCruise0 = -idx / bladeCount;
    const pCruise0 = waveProgress(uCruise0);
    const vCruise0 = waveVelocity(uCruise0);
    let deltaLaunch = ((pCruise0 % 1) + 1) % 1;
    const minForwardLaunch = Math.max(0.32, (vCruise0 * dLaunch) / 2.15);
    while (deltaLaunch < minForwardLaunch) {
      deltaLaunch += 1.0;
    }

    const m1 = (vCruise0 * dLaunch) / deltaLaunch;
    const xLaunch = (tMod - T_LAUNCH_START) / dLaunch;
    states[idx] = {
      theta,
      phi: theta - (kRest + deltaLaunch * hermiteAccel(xLaunch, m1)) * Math.PI,
    };
  }

  return states;
}

function transformSlabVertex(
  local: Vec3,
  cx: number,
  cy: number,
  phi: number,
  pitchAlpha: number,
  tiltX = 0,
  tiltY = 0,
): Vec3 {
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
  const wy = y2 + cy;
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
 * Renders POC object1.tsx's 8 rotating stainless steel blades transparently
 * so the center object composes directly atop ForgedSquircleShelter.
 */
export function renderApertureBladesCenter(
  ctx: CanvasRenderingContext2D,
  pixelSize: number,
  currentTime: number,
  tiltX: number,
  tiltY: number,
  mode: ForgedEmblemMode,
): void {
  const S = pixelSize;
  const cxCenter = S * 0.5;
  const cyCenter = S * 0.5;

  const ringRadius = S * 0.194;
  const halfW = S * 0.071;
  const halfH = S * 0.068;
  const halfT = S * 0.0125;
  const pitchAlpha = 45.5 * DEG;
  const cameraZ = S * 2.35;

  const localVerts: readonly Vec3[] = [
    [-halfW, halfH, halfT],
    [halfW, halfH, halfT],
    [halfW, -halfH, halfT],
    [-halfW, -halfH, halfT],
    [-halfW, halfH, -halfT],
    [halfW, halfH, -halfT],
    [halfW, -halfH, -halfT],
    [-halfW, -halfH, -halfT],
  ];

  const bladeStates = computeBladeStates(currentTime, mode);
  const shimmerClock = mode === 'static' ? 0.55 : currentTime;
  const lightShift = (shimmerClock / 2.9) * TAU;

  ctx.clearRect(0, 0, S, S);

  // Grounding AO beneath each floating blade
  ctx.save();
  for (let k = 0; k < bladeStates.length; k++) {
    const { theta } = bladeStates[k]!;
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

  interface Quad {
    pts: readonly [
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
    ];
    depth: number;
    kind: SlabFace['kind'];
    lumTop: number;
    lumMid: number;
    lumBot: number;
  }

  const renderQuads: Quad[] = [];

  for (let k = 0; k < bladeStates.length; k++) {
    const { theta, phi } = bladeStates[k]!;
    const bx = Math.cos(theta) * ringRadius;
    const by = Math.sin(theta) * ringRadius;

    const worldVerts: Vec3[] = new Array(8);
    const screenVerts: Array<readonly [number, number]> = new Array(8);

    for (let i = 0; i < 8; i++) {
      const w = transformSlabVertex(localVerts[i]!, bx, by, phi, pitchAlpha, tiltX, tiltY);
      worldVerts[i] = w;
      const scale = cameraZ / (cameraZ - w[2]);
      screenVerts[i] = [cxCenter + w[0] * scale, cyCenter - w[1] * scale];
    }

    for (const face of SLAB_FACES) {
      const [i0, i1, i2, i3] = face.indices;
      const v0 = worldVerts[i0]!;
      const v1 = worldVerts[i1]!;
      const v2 = worldVerts[i2]!;
      const v3 = worldVerts[i3]!;

      const normal = vecNormalize(vecCross(vecSub(v1, v0), vecSub(v3, v0)));
      const fcx = (v0[0] + v1[0] + v2[0] + v3[0]) * 0.25;
      const fcy = (v0[1] + v1[1] + v2[1] + v3[1]) * 0.25;
      const fcz = (v0[2] + v1[2] + v2[2] + v3[2]) * 0.25;

      const viewVec = vecNormalize([-fcx, -fcy, cameraZ - fcz]);
      if (vecDot(normal, viewVec) <= 0.002) continue;

      const viewTop = vecNormalize([-v0[0], -v0[1], cameraZ - v0[2]]);
      const viewBot = vecNormalize([-v2[0], -v2[1], cameraZ - v2[2]]);
      const nTop = vecNormalize([normal[0] - 0.06, normal[1] + 0.14, normal[2]]);
      const nBot = vecNormalize([normal[0] + 0.06, normal[1] - 0.14, normal[2]]);

      let lumTop = sampleStudioLight(nTop, viewTop, lightShift);
      let lumMid = sampleStudioLight(normal, viewVec, lightShift);
      let lumBot = sampleStudioLight(nBot, viewBot, lightShift);

      const lowerLeftBoost = clamp((-bx / ringRadius) * 0.07 + (-by / ringRadius) * 0.12, -0.06, 0.16);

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

      renderQuads.push({
        pts: [screenVerts[i0]!, screenVerts[i1]!, screenVerts[i2]!, screenVerts[i3]!],
        depth: fcz - fcy * 0.08,
        kind: face.kind,
        lumTop,
        lumMid,
        lumBot,
      });
    }
  }

  renderQuads.sort((a, b) => a.depth - b.depth);

  const strokeW = Math.max(0.75, S * 0.0017);
  for (const quad of renderQuads) {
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
      ctx.strokeStyle = stainlessColor(clamp(quad.lumMid * 0.85 + 0.14, 0.14, 0.94), 0.46);
    }
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}
