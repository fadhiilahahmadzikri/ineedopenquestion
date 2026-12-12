import { buildClothArmSpec, evalClothArmSDF, sminWithBlend, type ClothArmHit } from './arm-sdf';
import {
  BAYER_2X2,
  GHOST_HEAD_CENTER_Y,
  GHOST_HEAD_R,
  GHOST_HEM_BASE_Y,
  GHOST_SHADOW_CY,
  GRID_SIZE,
} from './constants';
import type { SmoothFaceSnapshot } from './ghost-eye-overlay-renderer';
import { renderGhostFaceAndMarks } from './ghost-face-renderer';
import { clamp, lerp, smoothstep, type GhostPalette } from './palette';
import type { GhostEmotion, MouthVisemeKey } from './viseme';

export interface GhostSpriteFrameParams {
  ctx: CanvasRenderingContext2D;
  imageData: ImageData;
  data: Uint8ClampedArray;
  t: number;
  bobOffset: number;
  spineBend: number;
  clothMidX: number;
  clothTailX: number;
  clothTailY: number;
  clothPhase: number;
  clothFlutterPhase: number;
  clothEnergy: number;
  clothWaveMult: number;
  armReachL: number;
  armReachR: number;
  armLiftL: number;
  armLiftR: number;
  armHipL: number;
  armHipR: number;
  vanishAmount: number;
  vanishDirX: number;
  vanishDirY: number;
  gazeYaw: number;
  gazePitch: number;
  blinkScaleY: number;
  emotion: GhostEmotion;
  angryBlend: number;
  eyeGlowWhite: boolean;
  mouthEnabled: boolean;
  mouthKey: MouthVisemeKey;
  palette: GhostPalette;
  onSmoothFaceUpdate: (snapshot: SmoothFaceSnapshot) => void;
}

export function renderGhostPixelFrame(params: GhostSpriteFrameParams): void {
  const {
    ctx,
    imageData,
    data,
    t,
    bobOffset,
    spineBend,
    clothMidX,
    clothTailX,
    clothTailY,
    clothPhase,
    clothFlutterPhase,
    clothEnergy,
    clothWaveMult,
    armReachL,
    armReachR,
    armLiftL,
    armLiftR,
    armHipL,
    armHipR,
    vanishAmount,
    vanishDirX,
    vanishDirY,
    gazeYaw,
    gazePitch,
    blinkScaleY,
    emotion,
    angryBlend,
    eyeGlowWhite,
    mouthEnabled,
    mouthKey,
    palette,
    onSmoothFaceUpdate,
  } = params;

  data.fill(0);

  if (vanishAmount >= 0.96) {
    ctx.putImageData(imageData, 0, 0);
    return;
  }

  const cx = 64;
  const angryShakeX = emotion === 'angry' && vanishAmount < 0.25 ? Math.sin(t * 36) * 0.6 : 0;
  const angryShakeY = emotion === 'angry' && vanishAmount < 0.25 ? Math.cos(t * 31) * 0.45 : 0;

  const headCenterY = GHOST_HEAD_CENTER_Y + bobOffset + angryShakeY;
  const headR = GHOST_HEAD_R;
  const clothStartY = headCenterY - 4;
  const hemBaseY = GHOST_HEM_BASE_Y + bobOffset + angryShakeY;
  const clothSpanY = hemBaseY - clothStartY;
  const shadowCy = GHOST_SHADOW_CY;
  const shadowRx = clamp(19.5 - bobOffset * 0.65, 11, 24);
  const shadowRy = clamp(4.3 - bobOffset * 0.14, 2.4, 5.4);

  const sampleClothCenterX = (u: number): number => {
    const s = clamp(u, 0, 1.25);
    const s01 = Math.min(1, s);
    const bezierLag = 2 * (1 - s01) * s01 * clothMidX + s01 * s01 * clothTailX;
    const extraTail = s > 1 ? (s - 1) * (clothTailX - clothMidX) * 1.15 : 0;
    const windRipple =
      (Math.sin(clothPhase - s * 3.4) * (1.35 + clothEnergy * 1.65) * Math.pow(s01, 0.82) +
        Math.sin(clothFlutterPhase - s * 5.6) * (0.45 + clothEnergy * 0.65) * s01) *
      clothWaveMult;
    return bezierLag + extraTail + windRipple;
  };

  const armAnchorY = headCenterY + 20.5;
  const armAnchorU = clamp((armAnchorY - clothStartY) / clothSpanY, 0, 1);
  const armSpineX =
    cx +
    -spineBend * (1 - smoothstep(0, 0.45, armAnchorU)) * 3.0 +
    sampleClothCenterX(armAnchorU) +
    angryShakeX;

  const leftClothArm = buildClothArmSpec({
    side: -1,
    reachRaw: armReachL,
    liftVal: armLiftL,
    hipRaw: armHipL,
    armSpineX,
    armAnchorY,
    headCenterY,
    headR,
    gazeYaw,
    clothMidX,
    clothPhase,
  });
  const rightClothArm = buildClothArmSpec({
    side: 1,
    reachRaw: armReachR,
    liftVal: armLiftR,
    hipRaw: armHipR,
    armSpineX,
    armAnchorY,
    headCenterY,
    headR,
    gazeYaw,
    clothMidX,
    clothPhase,
  });

  const vAmt = clamp(vanishAmount, 0, 1);
  const vSolid = 1 - vAmt;
  const vDirX = vanishDirX || 0;
  const vDirY = vanishDirY || 0;
  const vPerpX = -vDirY;
  const vPerpY = vDirX;

  const shadowFade = smoothstep(0.86, 0.06, vAmt);
  if (shadowFade > 0.02) {
    for (let y = Math.floor(shadowCy - shadowRy - 2); y <= Math.ceil(shadowCy + shadowRy + 2); y++) {
      if (y < 0 || y >= GRID_SIZE) continue;
      const bayerRow = BAYER_2X2[y & 1]!;
      for (let x = Math.floor(cx - shadowRx - 2); x <= Math.ceil(cx + shadowRx + 2); x++) {
        if (x < 0 || x >= GRID_SIZE) continue;
        const dx = (x - cx) / shadowRx;
        const dy = (y - shadowCy) / shadowRy;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1.0) {
          const strength = (1.0 - d2) * 0.72 * shadowFade;
          if (strength > (bayerRow[x & 1] ?? 0) * 0.85) {
            const pIdx = (y * GRID_SIZE + x) * 4;
            data[pIdx] = 10;
            data[pIdx + 1] = 12;
            data[pIdx + 2] = 24;
            data[pIdx + 3] = Math.round((strength > 0.45 ? 155 : 95) * shadowFade);
          }
        }
      }
    }
  }

  const cavFade = smoothstep(0.55, 0.05, vAmt) * (1 - angryBlend * 0.88);
  if (cavFade > 0.02) {
    for (
      let y = Math.floor(hemBaseY - 9 + clothTailY * 0.45);
      y <= Math.ceil(hemBaseY + 15 + clothTailY);
      y++
    ) {
      if (y < 0 || y >= GRID_SIZE) continue;
      const bayerRow = BAYER_2X2[y & 1]!;
      const uCloth = clamp((y - clothStartY) / clothSpanY, 0, 1.3);
      const lagX = sampleClothCenterX(uCloth) + angryShakeX;
      const minBX = Math.max(6, Math.floor(cx + lagX - 38));
      const maxBX = Math.min(GRID_SIZE - 7, Math.ceil(cx + lagX + 38));

      for (let x = minBX; x <= maxBX; x++) {
        const relX = x - (cx + lagX);
        const halfW = headR + (14.8 + angryBlend * 7.5) * Math.pow(Math.min(1.15, uCloth), 1.02);
        if (Math.abs(relX) > halfW * 0.85) continue;

        const nx = relX / Math.max(1, halfW);
        const backDragSkew = clamp(clothTailX * 0.04, -0.52, 0.52) * Math.min(1, uCloth);
        const backPhase = (nx - gazeYaw * 0.12) * Math.PI * 2.5 - backDragSkew;
        const flutter =
          (Math.cos(backPhase + Math.PI) * (2.8 + clothEnergy * 1.1) +
            Math.cos(Math.abs(nx) * 4.4 - clothPhase) * (1.45 + clothEnergy * 0.65)) *
          clothWaveMult;
        const updraftCavLift = angryBlend * (3.5 + Math.pow(Math.abs(nx), 1.45) * 10.5);
        const bottomLimit =
          hemBaseY + 4.6 + clothTailY * 0.45 + flutter * 0.68 - nx * nx * 2.8 - updraftCavLift;

        if (y <= bottomLimit && y >= hemBaseY - 9 - angryBlend * 6 + clothTailY * 0.35) {
          const shade = clamp((bottomLimit - y) / 10.5, 0, 1);
          if (shade + (bayerRow[x & 1] ?? 0) * 0.25 > 0.14) {
            const pIdx = (y * GRID_SIZE + x) * 4;
            const cavGlow = angryBlend * 0.6;
            data[pIdx] = Math.round(lerp(palette.cavity[0], palette.angryUnderGlow[0], cavGlow));
            data[pIdx + 1] = Math.round(lerp(palette.cavity[1], palette.angryUnderGlow[1], cavGlow));
            data[pIdx + 2] = Math.round(lerp(palette.cavity[2], palette.angryUnderGlow[2], cavGlow));
            data[pIdx + 3] = Math.round(255 * cavFade);
          }
        }
      }
    }
  }

  const vanishPadY = Math.ceil(vAmt * 18);
  const vanishPadX = Math.ceil(vAmt * 22 + angryBlend * 16);
  const topLimitY = Math.max(2, Math.floor(headCenterY - headR - 4 - vanishPadY));
  const botLimitY = Math.min(GRID_SIZE - 2, Math.ceil(hemBaseY + 17 + Math.max(0, clothTailY) + vanishPadY));

  for (let y = topLimitY; y <= botLimitY; y++) {
    const bayerRow = BAYER_2X2[y & 1]!;
    const approxU = clamp((y - clothStartY) / clothSpanY, 0, 1.35);
    const approxCenter =
      cx +
      -spineBend * (1 - smoothstep(0, 0.45, Math.min(1, approxU))) * 3.0 +
      (y > clothStartY ? sampleClothCenterX(approxU) : 0) +
      angryShakeX;

    const approxW = headR + 18 + vanishPadX;
    const inArmBandBase = y >= headCenterY - 8 && y <= hemBaseY + 6;
    const armPadL = inArmBandBase && leftClothArm ? 28 * leftClothArm.reach : 0;
    const armPadR = inArmBandBase && rightClothArm ? 28 * rightClothArm.reach : 0;
    const minX = Math.max(2, Math.floor(approxCenter - approxW - armPadL - 4));
    const maxX = Math.min(GRID_SIZE - 3, Math.ceil(approxCenter + approxW + armPadR + 4));

    for (let x = minX; x <= maxX; x++) {
      let sx = x;
      let sy = y;
      let swirlPocket = 0;

      if (vAmt > 0.001) {
        const dxC = x - cx;
        const dyC = y - (headCenterY + 18);
        const along = dxC * vDirX + dyC * vDirY;
        const across = dxC * vPerpX + dyC * vPerpY;
        const streakPull = Math.pow(vAmt, 1.15) * (9.0 + Math.max(0, -along) * 0.28);
        const swirlA = Math.sin(along * 0.14 - t * 4.8 + across * 0.08);
        const swirlB = Math.cos(across * 0.16 + t * 3.6 - along * 0.09);
        swirlPocket = swirlA * 0.62 + swirlB * 0.38;
        const swirlDisp = Math.pow(vAmt, 1.1) * 7.5;
        sx = x + vDirX * streakPull + vPerpX * swirlA * swirlDisp + swirlB * vAmt * 3.2;
        sy = y + vDirY * streakPull + vPerpY * swirlA * swirlDisp + swirlB * vAmt * 3.2;
      }

      const uCloth = clamp((sy - clothStartY) / clothSpanY, 0, 1.35);
      const u01 = Math.min(1, uCloth);
      const headShift = -spineBend * (1 - smoothstep(0, 0.45, u01)) * 3.0;
      const clothLagX = sy > clothStartY ? sampleClothCenterX(uCloth) : 0;
      const centerLineX = cx + headShift + clothLagX + angryShakeX;

      let halfWidth = 0;
      if (sy < headCenterY) {
        const dy = headCenterY - sy;
        const domeW = dy <= headR ? Math.sqrt(Math.max(0, headR * headR - dy * dy)) : 0;
        const shoulderBlend = smoothstep(clothStartY, headCenterY, sy);
        halfWidth = domeW > 0 ? domeW + shoulderBlend * Math.sin(clothPhase) * 0.45 * clothWaveMult : 0;
      } else {
        const skirtU = clamp((sy - headCenterY) / (hemBaseY - headCenterY), 0, 1.32);
        const billowMask = Math.pow(Math.min(1, skirtU), 0.78);
        const bellWave =
          Math.sin(clothPhase - skirtU * 3.9) * (2.15 + clothEnergy * 1.35) * billowMask * clothWaveMult;
        const updraftWave =
          angryBlend > 0.01 ? Math.sin(clothPhase * 2.15 + skirtU * 6.8) * 2.55 * angryBlend * billowMask : 0;
        const updraftBillow = angryBlend * 11.2 * Math.pow(Math.min(1.15, skirtU), 0.72);
        const fineRipple =
          Math.cos(clothFlutterPhase - skirtU * 6.2 + angryBlend * skirtU * 10.0) *
          (0.55 + clothEnergy * 0.55 + angryBlend * 0.85) *
          billowMask *
          clothWaveMult;
        const flare =
          16.0 * Math.pow(skirtU, 1.12) +
          updraftBillow +
          bellWave +
          updraftWave +
          fineRipple +
          clothTailY * 0.28 * billowMask;
        halfWidth = Math.max(4, headR + flare);
      }

      if (halfWidth <= 0 && sy < headCenterY - headR - 2) continue;

      const relX = sx - centerLineX;
      const safeHalfW = Math.max(0.001, halfWidth);
      const nxBody = clamp(relX / safeHalfW, -1, 1);
      const bodyTurnShift = gazeYaw * 0.14;
      const dragSkew = clamp(clothLagX * 0.045, -0.58, 0.58) * Math.pow(u01, 0.75);
      const windPhaseShift =
        Math.sin(clothPhase - u01 * 3.1 * (1 - angryBlend * 2.2)) *
        (0.18 + angryBlend * 0.24) *
        u01 *
        clothWaveMult;
      const foldPhase = (nxBody - bodyTurnShift) * Math.PI * 2.5 - dragSkew + windPhaseShift;

      let dBody: number;
      if (sy < headCenterY) {
        dBody = Math.hypot(relX, sy - headCenterY) - headR;
      } else {
        const dSide = Math.abs(relX) - halfWidth;
        let dBot = -99;
        if (sy > headCenterY + 10) {
          const radialBreath = Math.sin(clothPhase - Math.abs(nxBody) * 2.9);
          const tipFlutter =
            Math.sin(nxBody * Math.PI * 4.5 + clothFlutterPhase * (1 + angryBlend * 0.8)) *
            (0.65 + clothEnergy * 0.85 + angryBlend * 1.4);
          const hemWave =
            (Math.cos(foldPhase) * (4.4 + radialBreath * 1.15 + clothEnergy * 1.1 + angryBlend * 1.5) +
              Math.cos(Math.abs(nxBody) * Math.PI * 2.0 - clothPhase * 0.85) * 1.45 +
              tipFlutter) *
            clothWaveMult;
          const updraftHemLift = angryBlend * (3.5 + Math.pow(Math.abs(nxBody), 1.45) * 10.5);
          const localHemY =
            hemBaseY +
            clothTailY * 0.45 +
            hemWave * smoothstep(0.42, 1.0, uCloth) -
            nxBody * nxBody * 2.4 -
            updraftHemLift;
          dBot = sy - localHemY;
        }
        dBody = Math.max(dSide, dBot);
      }

      let dGhost = dBody;
      let bodyBlend = 1.0;
      let activeArmInfo: ClothArmHit | null = null;
      const inArmBand = sy >= headCenterY - 6 && sy <= hemBaseY + 4;

      if (inArmBand && vAmt < 0.75) {
        if (leftClothArm && relX < 4) {
          const resL = evalClothArmSDF(leftClothArm, sx, sy);
          const mergedL = sminWithBlend(dGhost, resL.d, resL.blendK);
          if (mergedL.h < 0.999) {
            dGhost = mergedL.d;
            bodyBlend = mergedL.h;
            activeArmInfo = resL;
          }
        }
        if (rightClothArm && relX > -4) {
          const resR = evalClothArmSDF(rightClothArm, sx, sy);
          const mergedR = sminWithBlend(dGhost, resR.d, resR.blendK);
          if (mergedR.h < 0.999) {
            dGhost = mergedR.d;
            bodyBlend = Math.min(bodyBlend, mergedR.h);
            activeArmInfo = resR;
          }
        }
      }

      const mistHaloEdge = Math.pow(vAmt, 0.85) * 4.5;
      if (dGhost > mistHaloEdge) continue;

      const bayer = bayerRow[x & 1] ?? 0;
      let pixelAlpha = 255;

      if (vAmt > 0.001) {
        const featherInner = -Math.max(0.002, Math.pow(vAmt, 0.72) * 11.5);
        const edgeSoft = smoothstep(mistHaloEdge, featherInner, dGhost);
        const pocketErode = (swirlPocket * 0.5 + 0.5) * 0.58 + 0.42;
        const erodeBlend = smoothstep(0.02, 0.42, vAmt);
        const density = edgeSoft * Math.pow(vSolid, 1.05) * lerp(1.0, pocketErode, erodeBlend * 0.95);
        if (density <= 0.02) continue;
        pixelAlpha = clamp(Math.round(density * 255), 0, 255);
        if (pixelAlpha < 6) continue;
      }

      const nzBody = Math.sqrt(Math.max(0.04, 1 - nxBody * nxBody));
      const nyBody = sy < headCenterY ? clamp((sy - headCenterY) / headR, -1, 0) : -0.08 + u01 * 0.14;
      const foldStrength = smoothstep(0.14, 0.72, uCloth) * bodyBlend * (1 - vAmt * 0.55);
      const pleatPulse =
        1.0 +
        Math.sin(clothPhase * (1 + angryBlend * 0.9) - u01 * 3.8 * (1 - angryBlend * 2.1)) *
          (0.2 + clothEnergy * 0.12 + angryBlend * 0.14);
      const foldVal = Math.cos(foldPhase) * foldStrength * pleatPulse;
      const foldNormalShift = -Math.sin(foldPhase) * 0.42 * foldStrength * pleatPulse;

      let nx = nxBody + foldNormalShift;
      let ny = nyBody;
      let nz = nzBody;
      let sleeveCreaseAO = 0;

      if (activeArmInfo && bodyBlend < 0.999) {
        const nxArm = clamp((sx - activeArmInfo.px) / Math.max(1, activeArmInfo.rHere) + activeArmInfo.side * 0.24 * activeArmInfo.proj, -1, 1);
        const nyArm = clamp((sy - activeArmInfo.py) / Math.max(1, activeArmInfo.rHere) - 0.1, -1, 1);
        const edgeDepth = clamp(-dGhost / 7.5, 0, 1);
        const nzArm = Math.sqrt(clamp(1 - Math.pow(1 - edgeDepth, 2), 0.06, 1));
        nx = lerp(nxArm, nx, bodyBlend);
        ny = lerp(nyArm, ny, bodyBlend);
        nz = lerp(nzArm, nz, bodyBlend);
        sleeveCreaseAO = 4 * bodyBlend * (1 - bodyBlend) * 0.16 * activeArmInfo.reach * vSolid;
      }

      const diffuse = clamp(nx * -0.52 + ny * -0.56 + nz * 0.64, 0, 1);
      const rim = Math.pow(1 - nz, 2.1) * (nx > 0 ? 0.34 : 0.18);
      const valleyAO = Math.max(0, -foldVal) * 0.27 + sleeveCreaseAO;
      const hemLift = smoothstep(0.8, 1.0, uCloth) * 0.1 * bodyBlend * vSolid;
      const mistEdgeTint = vAmt > 0.01 ? smoothstep(-5, mistHaloEdge, dGhost) * vAmt * 0.38 : 0;
      const lum = clamp(0.23 + diffuse * 0.72 + rim - valleyAO + hemLift - mistEdgeTint, 0, 0.999);

      const ramp = palette.ramp;
      const scaled = lum * (ramp.length - 1);
      const baseBand = Math.floor(scaled);
      const band = scaled - baseBand > 0.16 + bayer * 0.68 ? Math.min(ramp.length - 1, baseBand + 1) : baseBand;
      const col = ramp[band] ?? ramp[0];
      const pIdx = (y * GRID_SIZE + x) * 4;

      if (angryBlend > 0.02) {
        const edgeAura = smoothstep(-4.8, 0.0, dGhost);
        const hemAura = smoothstep(0.55, 1.0, uCloth) * 0.45;
        const rimMix = clamp((edgeAura * 0.62 + hemAura * 0.36) * angryBlend, 0, 0.72);
        data[pIdx] = Math.round(lerp(col[0], palette.angryRim[0], rimMix));
        data[pIdx + 1] = Math.round(lerp(col[1], palette.angryRim[1], rimMix));
        data[pIdx + 2] = Math.round(lerp(col[2], palette.angryRim[2], rimMix));
      } else {
        data[pIdx] = col[0];
        data[pIdx + 1] = col[1];
        data[pIdx + 2] = col[2];
      }
      data[pIdx + 3] = pixelAlpha;
    }
  }

  const headShiftX = -spineBend * 2.6 + clothMidX * 0.12 + angryShakeX;
  const faceCenterX = cx + headShiftX + gazeYaw * 5.2 - vDirX * vAmt * 3.5;
  const faceCenterY = headCenterY + 2.4 + gazePitch * 2.8 - vDirY * vAmt * 3.5;
  const faceOpacity = smoothstep(0.68, 0.06, vAmt);

  onSmoothFaceUpdate({
    faceCenterX,
    faceCenterY,
    gazeYaw,
    gazePitch,
    blinkScaleY,
    faceOpacity,
    emotion,
  });

  if (vAmt > 0.68) {
    ctx.putImageData(imageData, 0, 0);
    return;
  }

  renderGhostFaceAndMarks({
    data,
    t,
    cx,
    headShiftX,
    headCenterY,
    headR,
    faceCenterX,
    faceCenterY,
    vanishAmount: vAmt,
    emotion,
    eyeGlowWhite,
    mouthEnabled,
    mouthKey,
    palette,
  });

  ctx.putImageData(imageData, 0, 0);
}
