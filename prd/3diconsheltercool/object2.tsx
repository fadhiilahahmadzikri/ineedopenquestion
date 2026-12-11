import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Play, Pause, RotateCcw, Sparkles, Repeat } from 'lucide-react';

/**
 * ============================================================================
 * CONSTANTS & TIMELINE CALIBRATION (16-SECOND SEAMLESS MP4 CYCLE)
 * ============================================================================
 * Analyzed 1:1 from 00:00 -> 00:15:
 * - Sphere symmetry axis rotates smoothly 360 deg around a tilted vertical axis
 *   every 8.0 seconds (00:00 matches 00:08 orientation, 00:01 matches 00:09, etc.).
 * - Opposite poles (+A and -A) seamlessly emerge and recede across the horizon.
 * - Concentric latitude rings (~9 bands from pole to pole) sit inside a smoked
 *   crystal glass sphere with Snell refraction, upper-right softbox specular,
 *   bottom internal caustic arc, and a glowing caustic spill illuminating the
 *   forged obsidian brushed stainless squircle beneath the orb.
 * - A smooth chrome-white luminance wave highlights adjacent rings at the exact
 *   key moments across the 16-second loop (00:00, 00:02-03, 00:05, 00:09, 00:11,
 *   00:14-15) with zero seams between 00:15.99 and 00:00.00.
 */

const T_ORB_SPIN = 8.0;   // Exact 360 deg pole orbit period (seconds)
const T_MP4_TOTAL = 16.0; // Exact 16s seamless cycle (00:00 -> 00:15.99)
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * ============================================================================
 * WEBGL1 ANALYTICAL RAY-TRACED GLASS ORB & FORGED BLACK STAINLESS SHADER
 * ============================================================================
 */

const VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 v_uv;

uniform float u_time;
uniform float u_resolution;
uniform vec2 u_tilt;
uniform float u_mode; // 0.0 = 1:1 Fast Broadcast Beam, 1.0 = Continuous Beam Loop

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

// Safe square helper: avoids GLSL ES 1.00 undefined pow(negative, 2.0) -> NaN
float sq(float x) {
  return x * x;
}

// Fast deterministic hash for crisp forged metallic micro-grain
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Smooth 2D value noise for subtle forged stainless brush & shimmer variation
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Signed distance to a superellipse (squircle) of exponent n = 4.65
float sdSquircle(vec2 p, float halfSize, float n) {
  vec2 q = max(abs(p) / halfSize, vec2(0.00001));
  float d = pow(pow(q.x, n) + pow(q.y, n), 1.0 / n) - 1.0;
  return d * halfSize;
}

// Single strictly ONE-WAY broadcast beam sweeping from +pole (0.0) -> -pole (1.0)
// Zero mirroring, zero echo, zero double ripple.
vec2 computeBeamEnergy(float sphereNorm, float t) {
  // Fast one-way beaming cadence (12 sweeps per 16s = 1.333s full pole-to-pole sweep)
  float period = (u_mode > 0.5) ? 1.142857 : 1.333333;
  float phase = fract(t / period + 0.12);

  // Strictly one-way wave front traveling continuously across the full sphere
  float waveFront = mix(-0.10, 1.12, phase);

  // Single razor-clean beam (tight leading edge, sleek trailing falloff, ZERO echo)
  float dist = sphereNorm - waveFront;
  float width = (dist > 0.0) ? 0.042 : 0.068;
  float singleBeam = exp(-sq(dist / width));

  // Smooth entry/exit fade right at the pole caps so wrap-around is invisible
  float poleTaper = smoothstep(0.03, 0.14, sphereNorm) * (1.0 - smoothstep(0.88, 0.98, sphereNorm));

  // Natural dark breathing cadence in 1:1 mode
  float breath = 1.0;
  if (u_mode < 0.5) {
    float c1 = 0.5 + 0.5 * cos((t / 16.0) * TAU * 5.0 - 0.25);
    breath = 0.24 + 0.76 * pow(max(c1, 0.0001), 0.68);
  }

  float coreBeam = clamp(singleBeam * poleTaper * breath, 0.0, 1.0);
  // Focused optical bloom tightly hugging the single energized ripple
  float bloomBeam = exp(-sq(dist / 0.115)) * poleTaper * breath;

  return vec2(coreBeam, bloomBeam);
}

// 3D rotation around Y and X axes for interactive pointer tilt
vec3 applyTilt(vec3 v, vec2 tilt) {
  float cx = cos(tilt.x);
  float sx = sin(tilt.x);
  float cy = cos(tilt.y);
  float sy = sin(tilt.y);
  // Rotate Y
  vec3 r1 = vec3(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy);
  // Rotate X
  return vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);
}

// Analytical refracted inner-sphere ripple & glowing beam sampler (supports RGB chromatic IOR)
vec2 sampleRefractedRipples(
  vec3 N_glass,
  vec3 V,
  float eta,
  float rClamped,
  float zGlass,
  vec3 poleAxis,
  float t,
  vec2 tilt,
  float res
) {
  vec3 R_in = refract(-V, N_glass, eta);

  // Intersect refracted ray with concentric inner crystal core (radius 0.965)
  float innerR = 0.965;
  float b = dot(N_glass, R_in);
  float c = dot(N_glass, N_glass) - innerR * innerR;
  float disc = b * b - c;

  vec3 N_inner;
  float rimFade = 1.0;
  if (disc > 0.0) {
    float tHit = -b - sqrt(disc);
    N_inner = normalize(N_glass + R_in * max(tHit, 0.0));
  } else {
    N_inner = normalize(N_glass + R_in * 0.16);
    rimFade = smoothstep(1.0, 0.92, rClamped);
  }

  vec3 N_sample = normalize(applyTilt(N_inner, tilt));

  // Full pole-to-pole latitude in [0.0 (+pole) .. 1.0 (-pole)] for strictly ONE-WAY travel
  float cosTheta = clamp(dot(N_sample, poleAxis), -1.0, 1.0);
  float theta = acos(cosTheta);
  float sphereNorm = theta / PI;

  // 9 symmetric concentric ripple bands wrapping the entire 3D sphere seamlessly
  float ringFreq = 9.0;
  float uRing = sphereNorm * ringFreq;
  float fracRing = fract(uRing);

  // Smooth analytical AA adapting to spherical foreshortening
  float aa = clamp((0.042 / max(zGlass, 0.20)) * (512.0 / max(res, 128.0)), 0.028, 0.24);

  // Symmetric crisp ring band (0.34..0.66) so both poles stay clean with wide ink-black gaps
  float bandA = smoothstep(0.34 - aa, 0.34 + aa, fracRing);
  float bandB = 1.0 - smoothstep(0.66 - aa, 0.66 + aa, fracRing);
  float ringCore = bandA * bandB;

  // Soft optical halo around the ring so only the single energized ring blooms into the black glass
  float haloDist = abs(fracRing - 0.50);
  float ringHalo = exp(-sq(haloDist / 0.24));

  // Single strictly ONE-WAY broadcast beam energy at this latitude
  vec2 beam = computeBeamEnergy(sphereNorm, t);
  float coreBeam = beam.x;
  float bloomBeam = beam.y;

  // Non-glowing ripples stay VERY dark and subtle (barely emerging from pitch-black obsidian)
  float subtleDarkRipple = 0.032 * ringCore;
  // Single active one-way beaming ripple blazes pure luminous white with optical aura
  float blazingRipple = (1.68 * ringCore * coreBeam) + (0.40 * ringHalo * bloomBeam);

  // Subtle 3D curved glass boost near outer rim where the glowing arc wraps tightly
  float wrapBoost = 1.0 + 0.28 * pow(clamp(1.0 - zGlass, 0.0001, 1.0), 1.6);

  float totalSignal = (subtleDarkRipple + blazingRipple * wrapBoost) * rimFade;
  return vec2(totalSignal, bloomBeam * ringHalo * rimFade);
}

void main() {
  vec2 uv = v_uv; // [-1, 1] square coordinates
  float px = 2.0 / max(u_resolution, 64.0);

  // =========================================================================
  // 1. PITCH-BLACK FORGED OBSIDIAN STAINLESS SQUIRCLE SHELL
  // =========================================================================
  float sqHalf = 0.884;
  float dSq = sdSquircle(uv, sqHalf, 4.65);
  float sqMask = 1.0 - smoothstep(-px * 1.15, px * 1.15, dSq);

  if (sqMask <= 0.001) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  float shimmerPhase = u_time * (TAU / 4.0);

  // Ultra-deep forged obsidian black base (ink-black corners, zero grey washout)
  float diag = dot(uv, normalize(vec2(0.70, 0.71)));
  float antiDiag = dot(uv, normalize(vec2(0.72, -0.69)));
  float cornerDark = clamp(length(uv) * 0.62, 0.0, 1.0);

  // Sleek diagonal dark shadow slash across upper-right -> center (matches reference)
  float shadowSlash = exp(-sq((diag - 0.26) / 0.36));
  float satinLobe = exp(-sq((antiDiag + 0.10) / 0.78)) * 0.022;
  float baseLum = (0.008 + satinLobe) * (1.0 - shadowSlash * 0.68);
  baseLum *= mix(1.05, 0.45, cornerDark * cornerDark);

  // Whisper-fine anisotropic brushed black steel & crystalline forged micro-grain
  float brushAngle = -0.64;
  float cb = cos(brushAngle);
  float sb = sin(brushAngle);
  vec2 rotUv = vec2(uv.x * cb - uv.y * sb, uv.x * sb + uv.y * cb);

  float brushed = valueNoise(vec2(rotUv.x * 18.0, rotUv.y * 240.0)) - 0.5;
  float fineGrain = hash12(floor(gl_FragCoord.xy * 0.90)) - 0.5;
  float sparkleGrain = smoothstep(0.465, 0.5, hash12(floor(gl_FragCoord.xy * 0.92) + 19.7));

  // Subtle dark-stainless shimmer sweep
  float shimmerSweep = sin(shimmerPhase) * 0.45;
  float shimmerBand = exp(-sq((antiDiag - shimmerSweep) / 0.28)) * 0.014;

  // Soft natural grounding shadow cast beneath the floating 3D sphere (no hard border)
  vec2 orbCenter = vec2(0.0, 0.006);
  float orbRadius = 0.562;
  vec2 toOrb = uv - orbCenter;
  float shadowLen = max(length((uv - vec2(-0.02, -0.02)) / vec2(0.66, 0.66)), 0.0001);
  float shadowField = exp(-pow(shadowLen, 2.4));
  baseLum *= 1.0 - shadowField * 0.62;

  // =========================================================================
  // 2. BOTTOM CAUSTIC LIGHT SPILL ILLUMINATING THE BLACK METAL SHELL
  // =========================================================================
  vec2 cPos = uv - vec2(0.03, -0.575);
  float ca = -0.10;
  vec2 cRot = vec2(cPos.x * cos(ca) - cPos.y * sin(ca), cPos.x * sin(ca) + cPos.y * cos(ca));

  float causticCore = exp(-dot(cRot / vec2(0.22, 0.12), cRot / vec2(0.22, 0.12)));
  float causticHalo = exp(-dot((cRot - vec2(0.02, -0.06)) / vec2(0.44, 0.24), (cRot - vec2(0.02, -0.06)) / vec2(0.44, 0.24)));

  // Subtle caustic pulse synced to the fast beaming ripple cadence
  float beamSync = 0.90 + 0.10 * sin(u_time * (TAU / 1.333333));
  float causticSpill = (causticCore * 0.48 + causticHalo * 0.15) * beamSync;

  // Fine forged grain lights up delicately inside the caustic pool, stays ink-dark elsewhere
  float grainGain = 0.018 + causticSpill * 0.15;
  float shellLum = max(0.0, baseLum + shimmerBand + causticSpill + fineGrain * grainGain + brushed * (0.009 + causticSpill * 0.032) + sparkleGrain * (0.010 + causticSpill * 0.065));

  // Natural machined squircle bevel catchlight (glinting on curved corners, dark on shadow side)
  float rimBand = exp(-sq((dSq + 0.0075) / 0.0085));
  float rimDir = dot(normalize(uv + vec2(0.0001)), normalize(vec2(cos(shimmerPhase * 0.45 - 2.2), sin(shimmerPhase * 0.45 - 2.2))));
  float rimSpec = 0.08 + 0.22 * pow(clamp(0.5 + 0.5 * rimDir, 0.0001, 1.0), 2.2);
  rimSpec += 0.14 * smoothstep(0.35, 0.96, uv.y) + 0.12 * smoothstep(0.35, 0.96, -uv.y - uv.x * 0.35);
  shellLum += rimBand * rimSpec;

  // Deep cool-obsidian forged stainless shell color
  vec3 shellCol = vec3(shellLum * 0.985, shellLum * 0.992, shellLum * 1.012);
  vec3 finalCol = shellCol;

  // =========================================================================
  // 3. 3D CHROMATIC OBSIDIAN CRYSTAL ORB (PURE 3D SILHOUETTE, ZERO BORDER)
  // =========================================================================
  vec2 p = toOrb / orbRadius;
  float r2 = dot(p, p);
  float r = sqrt(max(r2, 0.0));
  float orbEdgeAA = px / orbRadius;
  float orbMask = 1.0 - smoothstep(1.0 - orbEdgeAA * 1.4, 1.0 + orbEdgeAA * 0.65, r);

  if (orbMask > 0.001) {
    float rClamped = min(r, 0.9992);
    vec2 pSafe = (r > 0.0001) ? (p / r) * rClamped : vec2(0.0);
    float zGlass = sqrt(max(1.0 - dot(pSafe, pSafe), 0.0001));
    vec3 N_glass = normalize(vec3(pSafe, zGlass));

    // Perspective view ray for true 3D spherical volume
    vec3 V = normalize(vec3(-pSafe * 0.18, 1.0));
    float ndotv = clamp(dot(N_glass, V), 0.0, 1.0);

    // Smooth 3D tilted pole orbit (360 deg every 8.0s)
    float az = 0.45 - (u_time / 8.0) * TAU;
    float axisY = 0.46;
    float axisXZ = sqrt(1.0 - axisY * axisY);
    vec3 rawAxis = vec3(axisXZ * sin(az), axisY, axisXZ * cos(az));

    float prec = 0.06;
    float cp = cos(prec);
    float sp = sin(prec);
    vec3 poleAxis = normalize(vec3(
      rawAxis.x,
      rawAxis.y * cp - rawAxis.z * sp,
      rawAxis.y * sp + rawAxis.z * cp
    ));

    // -----------------------------------------------------------------------
    // 3A. PHYSICAL CHROMATIC GLASS DISPERSION (SEPARATE R / G / B REFRACTION)
    // Produces subtle optical prism edges on the glowing curved 3D beam!
    // -----------------------------------------------------------------------
    vec2 sigR = sampleRefractedRipples(N_glass, V, 1.0 / 1.245, rClamped, zGlass, poleAxis, u_time, u_tilt, u_resolution);
    vec2 sigG = sampleRefractedRipples(N_glass, V, 1.0 / 1.275, rClamped, zGlass, poleAxis, u_time, u_tilt, u_resolution);
    vec2 sigB = sampleRefractedRipples(N_glass, V, 1.0 / 1.308, rClamped, zGlass, poleAxis, u_time, u_tilt, u_resolution);

    vec3 rippleCol = vec3(sigR.x, sigG.x, sigB.x);
    float beamBloomField = (sigR.y + sigG.y + sigB.y) * 0.3333;

    // -----------------------------------------------------------------------
    // 3B. PITCH-BLACK OBSIDIAN GLASS CORE + 3D DIRECTIONAL DEPTH
    // -----------------------------------------------------------------------
    vec3 N_lit = normalize(applyTilt(N_glass, u_tilt * 0.45));
    vec3 lightKey = normalize(vec3(0.56, 0.58, 0.59));
    vec3 lightBot = normalize(vec3(0.05, -0.90, 0.43));

    float keyDiff = clamp(dot(N_lit, lightKey), 0.0, 1.0);
    float botBounce = clamp(dot(N_lit, lightBot), 0.0, 1.0);

    // Ink-black obsidian interior (almost pure #000000 in shadows)
    vec3 obsidianCore = vec3(0.003, 0.0035, 0.0045)
      + vec3(0.011, 0.012, 0.014) * pow(max(keyDiff, 0.0001), 2.4)
      + vec3(0.010, 0.011, 0.013) * pow(max(botBounce, 0.0001), 3.0);

    // Slight natural dark glass absorption toward the left shadow side
    float glassDepth = mix(0.68, 1.0, smoothstep(0.0, 0.40, zGlass));
    vec3 interiorCol = obsidianCore + rippleCol * glassDepth;

    // -----------------------------------------------------------------------
    // 3C. PURE 3D OPTICAL SILHOUETTE: REAL SPHERICAL SPECULAR, CAUSTIC & FRESNEL
    // (Zero fake painted border/meniscus — 3D contour emerges naturally from light!)
    // -----------------------------------------------------------------------
    vec3 Refl = reflect(-V, N_lit);

    // 1. Curved Upper-Right Studio Softbox Reflection (true 3D reflection vector)
    vec3 softboxDir = normalize(vec3(0.54, 0.56, 0.63));
    float specAlign = clamp(dot(Refl, softboxDir), 0.0, 1.0);
    float specCore = pow(max(specAlign, 0.0001), 20.0) * 0.95;
    float specBroad = pow(max(specAlign, 0.0001), 5.2) * 0.34;
    // Curved ribbon stretch along the upper-right glass shoulder
    vec3 softboxSide = normalize(vec3(0.76, 0.34, 0.55));
    float specShoulder = pow(max(clamp(dot(Refl, softboxSide), 0.0, 1.0), 0.0001), 11.0) * 0.38;
    vec3 upperSpec = vec3(0.98, 0.99, 1.02) * (specCore + specBroad + specShoulder);

    // 2. Radiant Bottom Internal Refractive Caustic Glow (~5:50-6:00)
    float ang = atan(pSafe.y, pSafe.x);
    float botAngDist = mod((ang - (-1.52)) + PI, TAU) - PI;
    float botArc = exp(-sq(botAngDist / 0.44));
    float botArcWide = exp(-sq(botAngDist / 0.85));
    float botRadCore = exp(-sq((rClamped - 0.91) / 0.12));
    float botRadSoft = exp(-sq((rClamped - 0.78) / 0.24));
    float botIntensity = (botArc * botRadCore * 1.15 + botArcWide * botRadSoft * 0.26) * beamSync;
    // Whisper of prismatic chromatic warmth/coolness in the intense bottom caustic
    vec3 bottomCaustic = vec3(
      botIntensity * (1.0 + 0.04 * exp(-sq((rClamped - 0.86) / 0.09))),
      botIntensity * 0.995,
      botIntensity * (1.02 + 0.06 * exp(-sq((rClamped - 0.95) / 0.07)))
    );

    // 3. Organic 3D Glass Fresnel Reflection (only where studio light or glowing beam grazes the sphere!)
    // Dark shadow side stays pitch black so the orb forms a true 3D silhouette without a fake outline!
    float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 4.2);
    float lightRimMask =
      0.035
      + 0.44 * pow(max(clamp(pSafe.x * 0.68 + pSafe.y * 0.73, 0.0, 1.0), 0.0001), 1.4)
      + 0.48 * pow(max(clamp(-pSafe.y + pSafe.x * 0.10, 0.0, 1.0), 0.0001), 1.6)
      + 0.16 * pow(max(clamp(pSafe.y, 0.0, 1.0), 0.0001), 2.2)
      + 0.55 * beamBloomField;

    // Chromatic glass Fresnel tint (ultra-subtle cool sapphire-chrome rim dispersion)
    vec3 fresnelCol = vec3(0.92, 0.97, 1.06) * (fresnel * lightRimMask * 0.58);

    // Combine pitch-black obsidian core + beaming chromatic ripples + 3D glass optics
    vec3 hdrOrb = interiorCol + upperSpec + bottomCaustic + fresnelCol;

    // Black-preserving high-contrast filmic roll-off (keeps obsidian blacks pure #000 while highlights blaze!)
    vec3 mappedOrb = hdrOrb / (vec3(1.0) + hdrOrb * 0.52);
    // Subtle toe crush to guarantee pitch-black obsidian depth without grey lift
    mappedOrb = clamp((mappedOrb - 0.0025) / 0.9975, 0.0, 1.0);

    finalCol = mix(shellCol, mappedOrb, orbMask);
  }

  // Mask cleanly to the squircle silhouette over pure #000000 backdrop
  finalCol *= sqMask;

  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}
`;

/**
 * ============================================================================
 * CANVAS 2D FALLBACK RENDERER (GUARANTEES 100% RELIABILITY IF WEBGL UNAVAILABLE)
 * ============================================================================
 */
function renderCanvas2DFallback(ctx, size, timeSec) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const halfSq = size * 0.442;
  const orbR = size * 0.279;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Squircle path
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const t = (i / 140) * TAU;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const x = cx + Math.sign(ct) * Math.pow(Math.abs(ct), 2 / 4.65) * halfSq;
    const y = cy + Math.sign(st) * Math.pow(Math.abs(st), 2 / 4.65) * halfSq;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const bgGrad = ctx.createLinearGradient(cx - halfSq, cy - halfSq, cx + halfSq, cy + halfSq);
  bgGrad.addColorStop(0, '#101216');
  bgGrad.addColorStop(0.5, '#050608');
  bgGrad.addColorStop(1, '#010102');
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,230,245,0.28)';
  ctx.lineWidth = Math.max(1, size * 0.003);
  ctx.stroke();
  ctx.clip();

  // Bottom caustic spill
  const cGrad = ctx.createRadialGradient(
    cx + orbR * 0.1,
    cy + orbR * 1.03,
    orbR * 0.05,
    cx + orbR * 0.1,
    cy + orbR * 1.06,
    orbR * 0.72
  );
  cGrad.addColorStop(0, 'rgba(245,248,255,0.48)');
  cGrad.addColorStop(0.45, 'rgba(180,190,205,0.14)');
  cGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cGrad;
  ctx.fillRect(0, 0, size, size);

  // Orb circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, orbR, 0, TAU);
  ctx.clip();

  ctx.fillStyle = '#020203';
  ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

  // Rotating concentric rings with single fast beaming white ripple
  const az = 0.45 - (timeSec / T_ORB_SPIN) * TAU;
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
    ctx.strokeStyle = glow > 0.2
      ? `rgba(255,255,255,${(0.12 + glow * 0.88).toFixed(3)})`
      : 'rgba(42,45,52,0.28)';
    ctx.lineWidth = orbR * (0.065 + glow * 0.035);
    ctx.stroke();
  }

  // Upper-right specular highlight
  const spGrad = ctx.createRadialGradient(
    cx + orbR * 0.48,
    cy - orbR * 0.48,
    orbR * 0.02,
    cx + orbR * 0.48,
    cy - orbR * 0.48,
    orbR * 0.48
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
    orbR * 0.42
  );
  botGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
  botGrad.addColorStop(0.5, 'rgba(210,220,235,0.25)');
  botGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(cx - orbR, cy - orbR, orbR * 2, orbR * 2);

  ctx.restore();
  ctx.restore();
}

/**
 * ============================================================================
 * REUSABLE STANDALONE 1:1 REACT COMPONENT: KineticOrbIcon
 * ============================================================================
 */
export function KineticOrbIcon({
  time = null,
  playing = true,
  mode = 'mp4', // 'mp4' (exact 16s choreography) | 'loop' (continuous smooth wave)
  speed = 1,
  interactive = false,
  onTimeUpdate = null,
  className = '',
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [useFallback2D, setUseFallback2D] = useState(false);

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

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let gl = null;
    let program = null;
    let posBuffer = null;
    let uniforms = null;
    let ctx2d = null;

    if (!useFallback2D) {
      // Attempt WebGL1 initialization for native Retina 60/120fps ray-traced glass
      try {
        gl =
          canvas.getContext('webgl', {
            antialias: true,
            alpha: false,
            depth: false,
            stencil: false,
            preserveDrawingBuffer: false,
          }) ||
          canvas.getContext('experimental-webgl', {
            antialias: true,
            alpha: false,
          });

        if (gl) {
          const compile = (type, src) => {
            const sh = gl.createShader(type);
            if (!sh) return null;
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
              gl.deleteShader(sh);
              return null;
            }
            return sh;
          };

          const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
          const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);

          if (vs && fs) {
            program = gl.createProgram();
            gl.attachShader(program, vs);
            gl.attachShader(program, fs);
            gl.linkProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);

            if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
              posBuffer = gl.createBuffer();
              gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
              gl.bufferData(
                gl.ARRAY_BUFFER,
                new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
                gl.STATIC_DRAW
              );

              const posLoc = gl.getAttribLocation(program, 'a_pos');
              gl.useProgram(program);
              gl.enableVertexAttribArray(posLoc);
              gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

              uniforms = {
                time: gl.getUniformLocation(program, 'u_time'),
                resolution: gl.getUniformLocation(program, 'u_resolution'),
                tilt: gl.getUniformLocation(program, 'u_tilt'),
                mode: gl.getUniformLocation(program, 'u_mode'),
              };
            } else {
              gl.deleteProgram(program);
              program = null;
              gl = null;
            }
          } else {
            if (vs) gl.deleteShader(vs);
            if (fs) gl.deleteShader(fs);
            gl = null;
          }
        }
      } catch {
        gl = null;
        program = null;
      }

      // Mount a fresh unbound canvas element for Canvas 2D fallback if WebGL failed
      if (!gl || !program) {
        setUseFallback2D(true);
        return;
      }
    } else {
      ctx2d = canvas.getContext('2d', { alpha: false });
    }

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
      if (gl) {
        gl.viewport(0, 0, pixelSize, pixelSize);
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

      if (isPlaying) {
        internalTimeRef.current =
          (internalTimeRef.current + dt * curSpeed) % T_MP4_TOTAL;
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

      if (gl && program && uniforms) {
        gl.useProgram(program);
        gl.uniform1f(uniforms.time, internalTimeRef.current);
        gl.uniform1f(uniforms.resolution, pixelSize);
        gl.uniform2f(uniforms.tilt, pt.curX, pt.curY);
        gl.uniform1f(uniforms.mode, curMode === 'loop' ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (ctx2d) {
        renderCanvas2DFallback(ctx2d, pixelSize, internalTimeRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      lastFrameRef.current = null;
      if (gl) {
        if (posBuffer) gl.deleteBuffer(posBuffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [useFallback2D]);

  const handlePointerMove = useCallback((e) => {
    if (!propsRef.current.interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const nx = ((clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTiltRef.current.targetY = clamp(nx, -1, 1) * 24 * DEG;
    pointerTiltRef.current.targetX = clamp(ny, -1, 1) * 20 * DEG;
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
      aria-label="Kinetic Obsidian Glass Orb Icon"
      role="img"
    >
      <canvas
        key={useFallback2D ? 'canvas-2d' : 'canvas-webgl'}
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
  const [mode, setMode] = useState('mp4'); // 'mp4' | 'loop'
  const [speed, setSpeed] = useState(1);
  const [interactive, setInteractive] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [scrubTime, setScrubTime] = useState(null);

  const lastUiSyncRef = useRef(0);

  const secondMarks = useMemo(
    () => Array.from({ length: 16 }, (_, i) => i),
    []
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

  const handleJumpTime = useCallback((sec) => {
    setPlaying(false);
    setScrubTime(sec);
    setDisplayTime(sec);
  }, []);

  const handleTogglePlay = useCallback(() => {
    setPlaying((prev) => {
      if (!prev) setScrubTime(null);
      return !prev;
    });
  }, []);

  const handleReset = useCallback(() => {
    setScrubTime(0);
    setDisplayTime(0);
    setPlaying(true);
    requestAnimationFrame(() => setScrubTime(null));
  }, []);

  const formatTimestamp = (sec) => {
    const clamped = clamp(sec, 0, T_MP4_TOTAL - 0.01);
    const whole = Math.floor(clamped);
    const tenths = Math.floor((clamped - whole) * 10);
    const padded = whole < 10 ? `0${whole}` : `${whole}`;
    return `00:${padded}.${tenths}`;
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-between bg-black px-4 py-6 text-zinc-200 antialiased selection:bg-white/20">
      {/* Subtle Top Status Bar */}
      <header className="flex w-full max-w-md items-center justify-between text-xs text-zinc-500">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full transition-colors ${
              playing
                ? 'bg-zinc-100 shadow-[0_0_8px_rgba(255,255,255,0.75)]'
                : 'bg-zinc-600'
            }`}
          />
          <span className="font-medium tracking-wide text-zinc-400">
            KineticOrbIcon
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          {formatTimestamp(displayTime)} · {speed}x
        </span>
      </header>

      {/* Center 1:1 Stage */}
      <main className="flex w-full flex-1 items-center justify-center py-4">
        <div className="w-full max-w-[380px] sm:max-w-[420px]">
          <KineticOrbIcon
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
        {/* 16-Second Precision Scrubber */}
        <div className="mb-3">
          <input
            type="range"
            min={0}
            max={T_MP4_TOTAL - 0.01}
            step={0.01}
            value={clamp(displayTime, 0, T_MP4_TOTAL - 0.01)}
            onChange={(e) => handleScrub(e.target.value)}
            aria-label="Timeline scrubber"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 accent-zinc-100 transition-opacity hover:bg-zinc-700"
          />
          <div className="mt-2 grid grid-cols-8 gap-1">
            {secondMarks.map((sec) => {
              const isActive = Math.floor(displayTime) === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleJumpTime(sec)}
                  className={`rounded-md py-1 font-mono text-[10px] transition-all ${
                    isActive
                      ? 'bg-white/15 font-semibold text-white'
                      : 'text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-300'
                  }`}
                >
                  {sec < 10 ? `0${sec}` : sec}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.08] text-white transition hover:bg-white/15 active:scale-95"
              aria-label={playing ? 'Pause animation' : 'Play animation'}
            >
              {playing ? (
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

          {/* Mode Toggle */}
          <div className="flex items-center rounded-xl border border-white/[0.07] bg-black/70 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('mp4')}
              className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                mode === 'mp4'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              1:1 Beam
            </button>
            <button
              type="button"
              onClick={() => setMode('loop')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                mode === 'loop'
                  ? 'bg-white/15 text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Repeat className="h-3 w-3" />
              Continuous
            </button>
          </div>

          {/* Interactive 3D Pointer Tilt Toggle */}
          <button
            type="button"
            onClick={() => setInteractive((v) => !v)}
            className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-medium transition active:scale-95 ${
              interactive
                ? 'border-white/25 bg-white/15 text-white'
                : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
            }`}
            title="Toggle interactive 3D orb tilt"
          >
            <Sparkles className="h-3.5 w-3.5" />
            3D
          </button>
        </div>

        {/* Dedicated Speed Mode Bar (0.5x / 1x / 2x / 3x) */}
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
      </footer>
    </div>
  );
}