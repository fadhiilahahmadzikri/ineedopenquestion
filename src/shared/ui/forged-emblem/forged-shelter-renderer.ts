import {
  buildSquirclePath,
  clamp,
  DEG,
  ORB_RADIUS_UV,
  SQUIRCLE_EXPONENT,
  SQUIRCLE_HALF_RATIO,
  TAU,
} from './emblem-math';

/**
 * Generates the transparent-outside Forged Obsidian Black stainless steel housing
 * sourced canonically from POC object1.tsx.
 */
export function createForgedBlackCache(pixelSize: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = pixelSize;
  off.height = pixelSize;
  const ctx = off.getContext('2d', { alpha: true });
  if (!ctx) return off;

  const cx = pixelSize * 0.5;
  const cy = pixelSize * 0.5;
  const halfSize = pixelSize * SQUIRCLE_HALF_RATIO;

  ctx.clearRect(0, 0, pixelSize, pixelSize);

  ctx.save();
  buildSquirclePath(ctx, cx, cy, halfSize, SQUIRCLE_EXPONENT, 200);
  ctx.clip();

  // 1. Deep Forged Obsidian Black body gradient
  const bodyGrad = ctx.createLinearGradient(
    cx - halfSize,
    cy - halfSize,
    cx + halfSize,
    cy + halfSize,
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
    cy + halfSize * 0.95,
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
  const streakCount = Math.min(480, Math.max(180, Math.floor(pixelSize * 0.75)));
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

  // 4. Forged obsidian fine metallic grain (masked by squircle alpha so exterior stays transparent)
  try {
    const imgData = ctx.getImageData(0, 0, pixelSize, pixelSize);
    const data = imgData.data;
    let seed = 918273;
    const grainStrength = 6.2;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 0) > 128) {
        seed = (seed * 1664525 + 1013904223) | 0;
        const rVal = ((seed >>> 16) & 0xff) / 255 - 0.5;
        const glint = rVal > 0.468 ? 8 : 0;
        const delta = rVal * grainStrength + glint;
        data[i] = clamp((data[i] ?? 0) + delta, 0, 255);
        data[i + 1] = clamp((data[i + 1] ?? 0) + delta, 0, 255);
        data[i + 2] = clamp((data[i + 2] ?? 0) + delta * 1.05, 0, 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Gracefully skip grain readback when unavailable
  }

  // 5. Deep pitch-black central grounding shadow beneath the center object
  const wellGrad = ctx.createRadialGradient(cx, cy, halfSize * 0.05, cx, cy, halfSize * 0.72);
  wellGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  wellGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.32)');
  wellGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wellGrad;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  ctx.restore();
  return off;
}

/**
 * Draws Object 1's steel surface shimmer, machined inner bevel, outer catchlight rim,
 * and optional synced bottom caustic spill when hosting the Crystal Orb.
 */
export function drawForgedBlackShellFrame(
  ctx: CanvasRenderingContext2D,
  cacheCanvas: HTMLCanvasElement,
  pixelSize: number,
  shimmerClock: number,
  options: { causticSpill: boolean; causticClock: number },
): void {
  const cx = pixelSize * 0.5;
  const cy = pixelSize * 0.5;
  const halfSize = pixelSize * SQUIRCLE_HALF_RATIO;
  const phase = (shimmerClock / 2.9) * TAU;
  const sweep = Math.sin(phase);

  ctx.clearRect(0, 0, pixelSize, pixelSize);
  ctx.drawImage(cacheCanvas, 0, 0);

  ctx.save();
  buildSquirclePath(ctx, cx, cy, halfSize, SQUIRCLE_EXPONENT, 180);
  ctx.clip();

  // 1. Tight specular forged-steel shimmer ribbon
  const offset = sweep * halfSize * 0.48;
  const shimmerGrad = ctx.createLinearGradient(
    cx - halfSize * 1.15 + offset,
    cy - halfSize * 1.15 - offset * 0.32,
    cx + halfSize * 1.15 + offset,
    cy + halfSize * 1.15 - offset * 0.32,
  );
  shimmerGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  shimmerGrad.addColorStop(0.4, 'rgba(215, 224, 238, 0.0)');
  shimmerGrad.addColorStop(0.49, 'rgba(235, 242, 252, 0.055)');
  shimmerGrad.addColorStop(0.52, 'rgba(255, 255, 255, 0.075)');
  shimmerGrad.addColorStop(0.58, 'rgba(210, 220, 235, 0.018)');
  shimmerGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shimmerGrad;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  // 2. Subtle upper-right specular silhouette reflection
  const spotX1 = cx + halfSize * (0.56 + Math.cos(phase) * 0.1);
  const spotY1 = cy - halfSize * (0.54 + Math.sin(phase) * 0.09);
  const lobe1 = ctx.createRadialGradient(
    spotX1,
    spotY1,
    halfSize * 0.02,
    spotX1,
    spotY1,
    halfSize * 0.78,
  );
  lobe1.addColorStop(0.0, 'rgba(235, 242, 255, 0.072)');
  lobe1.addColorStop(0.4, 'rgba(190, 200, 216, 0.018)');
  lobe1.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = lobe1;
  ctx.fillRect(0, 0, pixelSize, pixelSize);

  // 3. Optional bottom caustic spill synced to orb beam pulse (projected from GLSL uv (0.03, -0.575))
  if (options.causticSpill) {
    const orbR = pixelSize * 0.5 * ORB_RADIUS_UV;
    const beamSync = 0.9 + 0.1 * Math.sin((options.causticClock * TAU) / 1.333333);
    const causticCx = cx + pixelSize * 0.015;
    const causticCy = cy + pixelSize * 0.2875;

    ctx.save();
    ctx.translate(causticCx, causticCy);
    ctx.rotate(-0.1);
    ctx.scale(1.35, 0.74);

    const haloGrad = ctx.createRadialGradient(0, 0, orbR * 0.04, 0, 0, orbR * 0.76);
    haloGrad.addColorStop(0, `rgba(242, 246, 255, ${(0.42 * beamSync).toFixed(3)})`);
    haloGrad.addColorStop(0.42, `rgba(204, 214, 232, ${(0.14 * beamSync).toFixed(3)})`);
    haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, orbR * 0.76, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // 4. Inner machined chamfer hairline
  buildSquirclePath(
    ctx,
    cx,
    cy,
    halfSize - Math.max(1.2, pixelSize * 0.003),
    SQUIRCLE_EXPONENT,
    180,
  );
  const innerBevel = ctx.createLinearGradient(
    cx - halfSize * Math.cos(phase * 0.4 + 0.65),
    cy - halfSize,
    cx + halfSize * Math.cos(phase * 0.4 + 0.65),
    cy + halfSize,
  );
  innerBevel.addColorStop(0.0, 'rgba(235, 242, 252, 0.14)');
  innerBevel.addColorStop(0.26, 'rgba(140, 148, 160, 0.035)');
  innerBevel.addColorStop(0.72, 'rgba(40, 44, 52, 0.015)');
  innerBevel.addColorStop(1.0, 'rgba(215, 224, 238, 0.11)');
  ctx.strokeStyle = innerBevel;
  ctx.lineWidth = Math.max(1.1, pixelSize * 0.0036);
  ctx.stroke();

  ctx.restore();

  // 5. Crisp shimmering stainless silhouette bevel rim around the forged squircle
  buildSquirclePath(ctx, cx, cy, halfSize, SQUIRCLE_EXPONENT, 180);
  const rimAngle = phase * 0.5 - 0.55;
  const rx = Math.cos(rimAngle) * halfSize * 1.05;
  const ry = Math.sin(rimAngle) * halfSize * 1.05;
  const outerRim = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  outerRim.addColorStop(0.0, 'rgba(240, 245, 252, 0.44)');
  outerRim.addColorStop(0.18, 'rgba(180, 190, 205, 0.16)');
  outerRim.addColorStop(0.48, 'rgba(35, 38, 46, 0.05)');
  outerRim.addColorStop(0.8, 'rgba(175, 185, 200, 0.18)');
  outerRim.addColorStop(1.0, 'rgba(235, 242, 252, 0.38)');
  ctx.strokeStyle = outerRim;
  ctx.lineWidth = Math.max(1.1, pixelSize * 0.0032);
  ctx.stroke();
}
