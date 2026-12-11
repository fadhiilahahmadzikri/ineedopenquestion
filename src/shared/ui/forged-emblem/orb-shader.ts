/**
 * WebGL1 vertex & shell-free fragment shaders for the chromatic obsidian Crystal Orb center object.
 * The defective inline squircle shell from POC object2.tsx is omitted so the orb composites cleanly
 * atop the canonical Object 1 Forged Obsidian Squircle shelter.
 */

export const ORB_VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const ORB_FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 v_uv;

uniform float u_time;
uniform float u_resolution;
uniform vec2 u_tilt;
uniform float u_mode; // 0.0 = showcase 16s breath, 1.0 = continuous wave

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sq(float x) {
  return x * x;
}

vec2 computeBeamEnergy(float sphereNorm, float t) {
  float period = (u_mode > 0.5) ? 1.142857 : 1.333333;
  float phase = fract(t / period + 0.12);

  float waveFront = mix(-0.10, 1.12, phase);

  float dist = sphereNorm - waveFront;
  float width = (dist > 0.0) ? 0.042 : 0.068;
  float singleBeam = exp(-sq(dist / width));

  float poleTaper = smoothstep(0.03, 0.14, sphereNorm) * (1.0 - smoothstep(0.88, 0.98, sphereNorm));

  float breath = 1.0;
  if (u_mode < 0.5) {
    float c1 = 0.5 + 0.5 * cos((t / 16.0) * TAU * 5.0 - 0.25);
    breath = 0.24 + 0.76 * pow(max(c1, 0.0001), 0.68);
  }

  float coreBeam = clamp(singleBeam * poleTaper * breath, 0.0, 1.0);
  float bloomBeam = exp(-sq(dist / 0.115)) * poleTaper * breath;

  return vec2(coreBeam, bloomBeam);
}

vec3 applyTilt(vec3 v, vec2 tilt) {
  float cx = cos(tilt.x);
  float sx = sin(tilt.x);
  float cy = cos(tilt.y);
  float sy = sin(tilt.y);
  vec3 r1 = vec3(v.x * cy + v.z * sy, v.y, -v.x * sy + v.z * cy);
  return vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);
}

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

  float cosTheta = clamp(dot(N_sample, poleAxis), -1.0, 1.0);
  float theta = acos(cosTheta);
  float sphereNorm = theta / PI;

  float ringFreq = 9.0;
  float uRing = sphereNorm * ringFreq;
  float fracRing = fract(uRing);

  float aa = clamp((0.042 / max(zGlass, 0.20)) * (512.0 / max(res, 128.0)), 0.028, 0.24);

  float bandA = smoothstep(0.34 - aa, 0.34 + aa, fracRing);
  float bandB = 1.0 - smoothstep(0.66 - aa, 0.66 + aa, fracRing);
  float ringCore = bandA * bandB;

  float haloDist = abs(fracRing - 0.50);
  float ringHalo = exp(-sq(haloDist / 0.24));

  vec2 beam = computeBeamEnergy(sphereNorm, t);
  float coreBeam = beam.x;
  float bloomBeam = beam.y;

  float subtleDarkRipple = 0.032 * ringCore;
  float blazingRipple = (1.68 * ringCore * coreBeam) + (0.40 * ringHalo * bloomBeam);

  float wrapBoost = 1.0 + 0.28 * pow(clamp(1.0 - zGlass, 0.0001, 1.0), 1.6);

  float totalSignal = (subtleDarkRipple + blazingRipple * wrapBoost) * rimFade;
  return vec2(totalSignal, bloomBeam * ringHalo * rimFade);
}

void main() {
  vec2 uv = v_uv;
  float px = 2.0 / max(u_resolution, 64.0);

  vec2 orbCenter = vec2(0.0, 0.006);
  float orbRadius = 0.562;
  vec2 p = (uv - orbCenter) / orbRadius;
  float r = sqrt(max(dot(p, p), 0.0));
  float orbEdgeAA = px / orbRadius;
  float orbMask = 1.0 - smoothstep(1.0 - orbEdgeAA * 1.4, 1.0 + orbEdgeAA * 0.65, r);

  if (orbMask <= 0.001) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }

  float rClamped = min(r, 0.9992);
  vec2 pSafe = (r > 0.0001) ? (p / r) * rClamped : vec2(0.0);
  float zGlass = sqrt(max(1.0 - dot(pSafe, pSafe), 0.0001));
  vec3 N_glass = normalize(vec3(pSafe, zGlass));

  vec3 V = normalize(vec3(-pSafe * 0.18, 1.0));
  float ndotv = clamp(dot(N_glass, V), 0.0, 1.0);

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

  vec2 sigR = sampleRefractedRipples(N_glass, V, 1.0 / 1.245, rClamped, zGlass, poleAxis, u_time, u_tilt, u_resolution);
  vec2 sigG = sampleRefractedRipples(N_glass, V, 1.0 / 1.275, rClamped, zGlass, poleAxis, u_time, u_tilt, u_resolution);
  vec2 sigB = sampleRefractedRipples(N_glass, V, 1.0 / 1.308, rClamped, zGlass, poleAxis, u_time, u_tilt, u_resolution);

  vec3 rippleCol = vec3(sigR.x, sigG.x, sigB.x);
  float beamBloomField = (sigR.y + sigG.y + sigB.y) * 0.3333;

  vec3 N_lit = normalize(applyTilt(N_glass, u_tilt * 0.45));
  vec3 lightKey = normalize(vec3(0.56, 0.58, 0.59));
  vec3 lightBot = normalize(vec3(0.05, -0.90, 0.43));

  float keyDiff = clamp(dot(N_lit, lightKey), 0.0, 1.0);
  float botBounce = clamp(dot(N_lit, lightBot), 0.0, 1.0);

  vec3 obsidianCore = vec3(0.003, 0.0035, 0.0045)
    + vec3(0.011, 0.012, 0.014) * pow(max(keyDiff, 0.0001), 2.4)
    + vec3(0.010, 0.011, 0.013) * pow(max(botBounce, 0.0001), 3.0);

  float glassDepth = mix(0.68, 1.0, smoothstep(0.0, 0.40, zGlass));
  vec3 interiorCol = obsidianCore + rippleCol * glassDepth;

  vec3 Refl = reflect(-V, N_lit);
  vec3 softboxDir = normalize(vec3(0.54, 0.56, 0.63));
  float specAlign = clamp(dot(Refl, softboxDir), 0.0, 1.0);
  float specCore = pow(max(specAlign, 0.0001), 20.0) * 0.95;
  float specBroad = pow(max(specAlign, 0.0001), 5.2) * 0.34;
  vec3 softboxSide = normalize(vec3(0.76, 0.34, 0.55));
  float specShoulder = pow(max(clamp(dot(Refl, softboxSide), 0.0, 1.0), 0.0001), 11.0) * 0.38;
  vec3 upperSpec = vec3(0.98, 0.99, 1.02) * (specCore + specBroad + specShoulder);

  float beamSync = 0.90 + 0.10 * sin(u_time * (TAU / 1.333333));
  float ang = atan(pSafe.y, pSafe.x);
  float botAngDist = mod((ang - (-1.52)) + PI, TAU) - PI;
  float botArc = exp(-sq(botAngDist / 0.44));
  float botArcWide = exp(-sq(botAngDist / 0.85));
  float botRadCore = exp(-sq((rClamped - 0.91) / 0.12));
  float botRadSoft = exp(-sq((rClamped - 0.78) / 0.24));
  float botIntensity = (botArc * botRadCore * 1.15 + botArcWide * botRadSoft * 0.26) * beamSync;
  vec3 bottomCaustic = vec3(
    botIntensity * (1.0 + 0.04 * exp(-sq((rClamped - 0.86) / 0.09))),
    botIntensity * 0.995,
    botIntensity * (1.02 + 0.06 * exp(-sq((rClamped - 0.95) / 0.07)))
  );

  float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 4.2);
  float lightRimMask =
    0.035
    + 0.44 * pow(max(clamp(pSafe.x * 0.68 + pSafe.y * 0.73, 0.0, 1.0), 0.0001), 1.4)
    + 0.48 * pow(max(clamp(-pSafe.y + pSafe.x * 0.10, 0.0, 1.0), 0.0001), 1.6)
    + 0.16 * pow(max(clamp(pSafe.y, 0.0, 1.0), 0.0001), 2.2)
    + 0.55 * beamBloomField;

  vec3 fresnelCol = vec3(0.92, 0.97, 1.06) * (fresnel * lightRimMask * 0.58);

  vec3 hdrOrb = interiorCol + upperSpec + bottomCaustic + fresnelCol;
  vec3 mappedOrb = hdrOrb / (vec3(1.0) + hdrOrb * 0.52);
  mappedOrb = clamp((mappedOrb - 0.0025) / 0.9975, 0.0, 1.0);

  gl_FragColor = vec4(mappedOrb * orbMask, orbMask);
}
`;
