import { ORB_CENTER_Y_UV, ORB_RADIUS_UV, ORB_SPIN_PERIOD_SEC, TAU } from './emblem-math';

/**
 * Shell-free Canvas 2D Crystal Orb fallback that composites with full transparency
 * outside the sphere silhouette directly atop ForgedSquircleShelter.
 */
export function renderOrbCenterCanvas2D(
  ctx: CanvasRenderingContext2D,
  size: number,
  timeSec: number,
  tiltX = 0,
  tiltY = 0,
): void {
  const cx = size * 0.5 + tiltY * size * 0.06;
  const cy = size * 0.5 - size * 0.5 * ORB_CENTER_Y_UV + tiltX * size * 0.06;
  const orbR = size * 0.5 * ORB_RADIUS_UV;

  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, orbR, 0, TAU);
  ctx.clip();

  ctx.fillStyle = '#020203';
  ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

  // Rotating concentric latitude rings with single fast beaming white ripple
  const az = 0.45 - (timeSec / ORB_SPIN_PERIOD_SEC) * TAU;
  const px = Math.sin(az) * 0.85 * orbR;
  const py = -0.42 * orbR * (Math.cos(az) >= 0 ? 1 : -1);
  const poleX = cx + (Math.cos(az) >= 0 ? px : -px);
  const poleY = cy + py;

  const beamIdx = ((timeSec / 1.3333) % 1) * 7.5;
  for (let i = 1; i <= 7; i++) {
    const dist = Math.abs(i - beamIdx);
    const glow = Math.exp(-(dist * dist) / 0.55);
    ctx.beginPath();
    ctx.arc(poleX, poleY, i * orbR * 0.24, 0, TAU);
    ctx.strokeStyle =
      glow > 0.2
        ? `rgba(255,255,255,${(0.12 + glow * 0.88).toFixed(3)})`
        : 'rgba(42,45,52,0.28)';
    ctx.lineWidth = orbR * (0.065 + glow * 0.035);
    ctx.stroke();
  }

  // Upper-right studio specular highlight
  const spGrad = ctx.createRadialGradient(
    cx + orbR * 0.48,
    cy - orbR * 0.48,
    orbR * 0.02,
    cx + orbR * 0.48,
    cy - orbR * 0.48,
    orbR * 0.48,
  );
  spGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
  spGrad.addColorStop(0.45, 'rgba(220,228,240,0.28)');
  spGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spGrad;
  ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

  // Bottom internal caustic glow
  const botGrad = ctx.createRadialGradient(
    cx + orbR * 0.06,
    cy + orbR * 0.9,
    orbR * 0.02,
    cx + orbR * 0.06,
    cy + orbR * 0.9,
    orbR * 0.42,
  );
  botGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  botGrad.addColorStop(0.5, 'rgba(210,220,235,0.25)');
  botGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

  ctx.restore();
}
