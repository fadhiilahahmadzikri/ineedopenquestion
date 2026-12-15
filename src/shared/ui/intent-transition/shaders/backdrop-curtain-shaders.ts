export const BACKDROP_VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const BACKDROP_FRAG = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_unit;
uniform vec2 u_halfBounds;
uniform float u_time;
uniform float u_progress;
uniform float u_envelope;
uniform float u_cloudPart;
uniform float u_cloudScroll;
uniform float u_boost;
uniform float u_shock;
uniform vec2 u_cometPos;
uniform vec3 u_pSkyDeep;
uniform vec3 u_pSkyMid;
uniform vec3 u_pAccent1;
uniform vec3 u_pAccent2;
uniform vec3 u_pAccent3;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.04 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}

float cloudHorizonField(vec2 p, float baseY, float sideLift, float freq, float seed, float partAmt) {
  float px = p.x - sign(p.x) * partAmt * 0.14;
  float bowl = pow(abs(px) / max(u_halfBounds.x, 0.25), 1.75) * sideLift;
  float dome1 = abs(sin(px * freq + seed)) * 0.082;
  float dome2 = abs(sin(px * (freq * 1.92) - seed * 1.4 + 1.2)) * 0.044;
  float dome3 = abs(sin(px * (freq * 3.45) + seed * 2.1 + 2.5)) * 0.020;
  float organic = (fbm(vec2(px * 4.5 + seed, p.y * 3.5 + seed)) - 0.5) * 0.048;

  float ridgeY = baseY + bowl + dome1 + dome2 + dome3 + organic;
  return p.y - ridgeY;
}

vec3 skyStarLayer(vec2 uv, float scale, float time, float seed) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  float rnd = hash21(id + seed);
  if (rnd < 0.78) return vec3(0.0);

  vec2 jitter = (vec2(hash21(id * 1.7 + 3.1), hash21(id * 2.3 + 7.9)) - 0.5) * 0.62;
  vec2 d = gv - jitter;
  float twinkle = 0.55 + 0.45 * sin(time * (1.8 + rnd * 3.4) + rnd * 28.0);
  float isHero = smoothstep(0.92, 0.99, rnd);

  vec2 chromaOff = vec2(0.012, -0.006) * (0.4 + isHero);
  float rCore = exp(-length(d - chromaOff) * (24.0 - isHero * 10.0));
  float gCore = exp(-length(d) * (24.0 - isHero * 10.0));
  float bCore = exp(-length(d + chromaOff) * (24.0 - isHero * 10.0));

  float crossH = exp(-abs(d.y) * 58.0) * exp(-abs(d.x) * (10.0 - isHero * 5.2));
  float crossV = exp(-abs(d.x) * 58.0) * exp(-abs(d.y) * (8.5 - isHero * 4.5));
  float flare = (crossH + crossV) * (0.25 + isHero * 1.15);

  vec3 starCol = vec3(rCore, gCore, bCore) * 0.95
               + vec3(0.96, 0.92, 1.0) * flare * 0.85
               + vec3(0.45, 0.88, 1.0) * exp(-length(d) * 9.0) * isHero * 0.45;
  return starCol * twinkle;
}

void main() {
  if (u_envelope <= 0.001) discard;

  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / u_unit;
  float gradY = clamp(v_uv.y, 0.0, 1.0);

  vec3 col = mix(u_pSkyMid * 1.48, u_pSkyDeep * 1.32, smoothstep(0.0, 0.58, gradY));
  col = mix(col, u_pSkyDeep * 0.55, smoothstep(0.55, 1.0, gradY));

  float horizonMist = exp(-abs(p.y + 0.16) * 4.2);
  col += mix(u_pAccent2, u_pAccent1, 0.45) * horizonMist * 0.36;

  float rayCoord = p.x * 9.0 - p.y * 3.8 + u_time * 0.14;
  float diagRays = pow(0.5 + 0.5 * sin(rayCoord), 4.0)
                 * smoothstep(-0.42, 0.26, p.y)
                 * (1.0 - smoothstep(0.18, 0.62, p.y));
  col += mix(u_pAccent2, u_pAccent1, 0.55) * diagRays * 0.14;

  vec2 starUv = p + vec2(0.0, u_progress * 0.035);
  col += skyStarLayer(starUv, 7.5, u_time, 1.7) * smoothstep(-0.35, 0.15, p.y);
  col += skyStarLayer(starUv + vec2(0.27, 0.41), 13.0, u_time, 9.3) * 0.65 * smoothstep(-0.28, 0.20, p.y);

  if (u_boost > 0.02) {
    float cols = 24.0;
    float id = floor((p.x + 1.0) * cols);
    float fx = fract((p.x + 1.0) * cols) - 0.5;
    float rnd = hash21(vec2(id, 4.71));
    float lineY = fract(p.y * (1.2 + rnd * 1.4) + u_time * (3.2 + rnd * 2.5) + rnd * 8.0);
    float streak = smoothstep(0.0, 0.16, lineY) * (1.0 - smoothstep(0.16, 0.54, lineY));
    float wLine = 1.0 - smoothstep(0.0, 0.05, abs(fx));
    float speedA = streak * wLine * u_boost * 0.36 * step(0.45, rnd);
    col += mix(u_pAccent1, u_pAccent3, rnd) * speedA;
  }

  float moonParallaxY = 0.19 - u_progress * 0.075 - u_boost * 0.04;
  vec2 moonCenter = vec2(0.0, moonParallaxY);
  float moonR = 0.148;
  float dMoon = length(p - moonCenter);

  float haloInner = exp(-max(dMoon - moonR, 0.0) * 6.5);
  float haloMid = exp(-max(dMoon - moonR, 0.0) * 2.9);
  float haloRing = 1.0 - smoothstep(moonR * 1.18, moonR * 1.72, dMoon);
  float dMoonR = length(p - (moonCenter + vec2(-0.005, 0.003)));
  float dMoonB = length(p - (moonCenter + vec2( 0.005, -0.003)));
  vec3 chromaHalo = vec3(
    exp(-max(dMoonR - moonR, 0.0) * 8.5) * 0.42,
    exp(-max(dMoon  - moonR, 0.0) * 7.5) * 0.52,
    exp(-max(dMoonB - moonR, 0.0) * 6.0) * 0.68
  );
  col += chromaHalo * 0.62
       + mix(u_pAccent2, u_pAccent1, 0.55) * haloInner * 0.44
       + u_pAccent3 * (haloMid * 0.24 + haloRing * 0.16);

  float softMoonAA = 4.2 / u_unit;
  float discMask = 1.0 - smoothstep(moonR - softMoonAA, moonR + softMoonAA, dMoon);
  if (discMask > 0.001) {
    vec2 mp = (p - moonCenter) / moonR;
    float maria = fbm(mp * 3.1 + vec2(2.4, 1.7));
    float c1 = 1.0 - smoothstep(0.16, 0.34, length(mp - vec2(-0.30, 0.24)));
    float c2 = 1.0 - smoothstep(0.10, 0.24, length(mp - vec2(0.28, -0.14)));
    float craterShade = (c1 * 0.11 + c2 * 0.08 + maria * 0.12);

    vec3 moonTint = mix(vec3(0.84, 0.90, 1.0), mix(vec3(0.92), u_pAccent1, 0.25), 0.5);
    vec3 moonBody = mix(moonTint, vec3(0.97, 0.99, 1.0), smoothstep(-0.7, 0.75, mp.y - mp.x * 0.25));
    moonBody -= vec3(0.14, 0.12, 0.05) * craterShade;

    float dCut = length(mp - vec2(0.20, 0.18)) - 0.86;
    float crescentGlow = smoothstep(-0.08, 0.22, dCut);
    moonBody = mix(moonBody, vec3(1.0, 0.98, 0.84), crescentGlow * 0.76);

    float rim = smoothstep(0.68, 1.0, length(mp));
    moonBody = mix(moonBody, mix(vec3(1.0), u_pAccent1, 0.55), rim * 0.34);

    float lowerMist = smoothstep(0.15, -0.95, mp.y) * 0.24;
    col = mix(col, moonBody, discMask * (0.94 - lowerMist));
  }

  vec2 orb1Pos = vec2(0.185 + u_cloudPart * 0.08, moonParallaxY + 0.11);
  float dOrb1 = length(p - orb1Pos);
  float o1Mask = 1.0 - smoothstep(0.017 - softMoonAA, 0.017 + softMoonAA, dOrb1);
  col += u_pAccent1 * exp(-dOrb1 * 26.0) * 0.55;
  col = mix(col, vec3(0.95, 0.98, 1.0), o1Mask * 0.92);

  vec2 orb2Pos = vec2(-0.195 - u_cloudPart * 0.08, moonParallaxY - 0.075);
  float dOrb2 = length(p - orb2Pos);
  float o2Mask = 1.0 - smoothstep(0.013 - softMoonAA, 0.013 + softMoonAA, dOrb2);
  col += u_pAccent3 * exp(-dOrb2 * 30.0) * 0.48;
  col = mix(col, vec3(0.90, 0.95, 1.0), o2Mask * 0.90);

  float grain = (hash21(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.024;
  float scrollA = u_cloudScroll * 0.12;
  float scrollB = u_cloudScroll * 0.20;
  float scrollC = u_cloudScroll * 0.28;

  float dCloud1 = cloudHorizonField(p, -0.14 - scrollA, 0.19, 8.5, 1.1, u_cloudPart * 0.7);
  float mask1 = 1.0 - smoothstep(-0.022, 0.030, dCloud1);
  if (mask1 > 0.001) {
    float fold1 = fbm(vec2(p.x * 5.2, p.y * 6.5 + scrollA * 2.0));
    float rim1 = exp(-abs(dCloud1) * 34.0) * smoothstep(-0.06, 0.02, dCloud1 + 0.03);
    float rim1Warm = exp(-abs(dCloud1 + 0.009) * 44.0);
    float rim1Acc = exp(-abs(dCloud1 - 0.007) * 42.0);
    vec3 c1 = mix(u_pSkyMid * 1.45, mix(u_pAccent2, vec3(1.0), 0.30), smoothstep(-0.22, 0.02, dCloud1) + fold1 * 0.18);
    c1 += vec3(0.98, 0.94, 0.78) * rim1Warm * 0.34 + mix(vec3(1.0), u_pAccent1, 0.72) * (rim1 + rim1Acc) * 0.40;
    col = mix(col, c1, mask1 * 0.88);
  }

  float dCloud2 = cloudHorizonField(p, -0.25 - scrollB, 0.25, 7.2, 3.7, u_cloudPart);
  float mask2 = 1.0 - smoothstep(-0.018, 0.024, dCloud2);
  if (mask2 > 0.001) {
    float fold2 = fbm(vec2(p.x * 6.4 - 1.5, p.y * 7.2 + scrollB * 2.5));
    float depth2 = smoothstep(-0.24, 0.0, dCloud2);
    vec3 c2 = mix(u_pSkyMid * 1.18, mix(u_pAccent1, vec3(1.0), 0.42), depth2 * 0.85 + fold2 * 0.20);
    float rim2R = exp(-abs(dCloud2 + 0.008) * 52.0);
    float rim2G = exp(-abs(dCloud2) * 52.0);
    float rim2B = exp(-abs(dCloud2 - 0.008) * 48.0);
    vec3 chromaRim2 = vec3(rim2R * 0.95, rim2G * 1.0, rim2B * 1.05);
    c2 = mix(c2, vec3(0.96, 0.99, 1.0), smoothstep(-0.032, 0.004, dCloud2) * 0.72);
    c2 += chromaRim2 * mix(vec3(1.0), u_pAccent1, 0.75) * 0.32;
    col = mix(col, c2, mask2 * 0.95);
  }

  float dCloud3 = cloudHorizonField(p, -0.37 - scrollC, 0.22, 6.2, 6.4, u_cloudPart * 1.15);
  float mask3 = 1.0 - smoothstep(-0.020, 0.026, dCloud3);
  if (mask3 > 0.001) {
    float fold3 = fbm(vec2(p.x * 7.0 + 3.1, p.y * 8.0));
    float depth3 = smoothstep(-0.20, 0.0, dCloud3);
    vec3 c3 = mix(u_pSkyDeep * 1.45, mix(u_pAccent2, u_pAccent1, 0.42), depth3 * 0.82 + fold3 * 0.18);
    float rim3 = smoothstep(-0.028, 0.005, dCloud3);
    c3 = mix(c3, mix(vec3(0.94), u_pAccent1, 0.30), rim3 * 0.78);
    c3 += vec3(0.98, 0.88, 0.74) * exp(-abs(dCloud3 + 0.006) * 58.0) * 0.22;
    col = mix(col, c3, mask3 * 0.98);
  }

  float bottomBlend = 1.0 - smoothstep(-u_halfBounds.y, -u_halfBounds.y + 0.18, p.y);
  col = mix(col, u_pSkyMid * 1.25, bottomBlend * 0.35);

  if (u_shock > 0.001 && u_shock < 0.999) {
    float rShock = 0.05 + u_shock * 0.58;
    float dBase = length(p - u_cometPos);
    float fadeS = (1.0 - u_shock) * (1.0 - u_shock);
    float rCh = exp(-abs(dBase - (rShock - 0.012)) * 48.0) * fadeS;
    float gCh = exp(-abs(dBase - rShock) * 46.0) * fadeS;
    float bCh = exp(-abs(dBase - (rShock + 0.012)) * 44.0) * fadeS;
    col += vec3(rCh * 0.85, gCh * 0.98, bCh * 1.15) * mix(vec3(1.0), u_pAccent1, 0.35) * 0.88;
  }

  col += grain;
  gl_FragColor = vec4(max(col, 0.0) * u_envelope, u_envelope);
}
`;

export const CLOUD_CURTAIN_FRAG = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_unit;
uniform vec2 u_halfBounds;
uniform float u_time;
uniform float u_whiteFog;
uniform float u_cloudCover;
uniform float u_cloudOpen;
uniform float u_cloudFade;
uniform vec3 u_pSkyMid;
uniform vec3 u_pAccent1;
uniform vec3 u_pAccent2;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.03 + vec2(11.7, 5.3);
    a *= 0.5;
  }
  return v;
}

float radialCloudField(vec2 p, float openAmt, float swirlDir, float seed, float bottomWeight) {
  vec2 center = vec2(0.0, 0.07 + openAmt * 0.05);
  vec2 q = p - center;

  vec2 qa = vec2(q.x * 1.12, q.y * 0.86);
  float r = length(qa);
  float ang = atan(qa.y, qa.x);

  float rotAng = ang + swirlDir * (openAmt * 0.24 + r * 0.35);
  vec2 dir = vec2(cos(rotAng), sin(rotAng));

  float puffs = abs(sin(rotAng * 3.0 + seed)) * 0.068
              + abs(sin(rotAng * 6.0 - seed * 1.7 + 0.8)) * 0.036
              + abs(sin(rotAng * 10.0 + seed * 2.3)) * 0.018;
  float organic = (fbm(dir * 2.6 + qa * 2.2 + vec2(seed, -u_time * 0.14)) - 0.5) * 0.135;

  float lowerBias = smoothstep(0.15, -0.55, q.y) * bottomWeight;

  float openRadius = mix(-0.18, length(u_halfBounds) * 1.24, openAmt);
  float localEdge = openRadius - puffs - organic - lowerBias * (1.0 - openAmt * 0.72);

  return localEdge - r;
}

void main() {
  if (u_whiteFog <= 0.001 && (u_cloudCover <= 0.001 || u_cloudFade <= 0.001)) discard;

  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / u_unit;
  float grain = (hash21(gl_FragCoord.xy + fract(u_time) * 60.0) - 0.5) * 0.018;

  vec3 whiteVeilCol = mix(mix(vec3(0.95), u_pAccent1, 0.14), vec3(0.996, 0.999, 1.0), smoothstep(-0.4, 0.4, p.y));
  vec3 col = whiteVeilCol * u_whiteFog;
  float alpha = u_whiteFog;

  float cStrength = u_cloudCover * u_cloudFade;
  if (cStrength > 0.001) {
    float openA = clamp(u_cloudOpen * 0.88, 0.0, 1.0);
    float dA = radialCloudField(p, openA, 1.0, 0.7, 0.13);
    float maskA = (1.0 - smoothstep(-0.048, 0.072, dA)) * cStrength * 0.90;
    if (maskA > 0.001) {
      float volA = fbm(p * 4.5 + vec2(0.0, u_time * 0.15));
      float innerA = smoothstep(-0.16, 0.03, dA);
      vec3 colA = mix(mix(u_pSkyMid * 1.4, u_pAccent2, 0.65), mix(vec3(0.94), u_pAccent1, 0.34), innerA * 0.78 + volA * 0.22);
      float rimWarm = exp(-abs(dA - 0.012) * 32.0);
      float rimAcc = exp(-abs(dA + 0.014) * 28.0);
      colA += vec3(0.98, 0.90, 0.80) * rimWarm * 0.22 + mix(vec3(1.0), u_pAccent1, 0.75) * rimAcc * 0.26;
      colA = mix(colA, whiteVeilCol, u_whiteFog * 0.75);

      col = colA * maskA + col * (1.0 - maskA);
      alpha = maskA + alpha * (1.0 - maskA);
    }

    float openB = clamp(u_cloudOpen * 0.96, 0.0, 1.0);
    float dB = radialCloudField(p, openB, -0.8, 2.9, 0.16);
    float maskB = (1.0 - smoothstep(-0.035, 0.052, dB)) * cStrength * 0.96;
    if (maskB > 0.001) {
      float volB = fbm(p * 5.8 - vec2(1.4, -u_time * 0.18));
      float rimEdge = smoothstep(-0.12, 0.02, dB);
      vec3 shadowTone = mix(mix(vec3(0.86), u_pAccent2, 0.36), mix(vec3(0.90), u_pAccent1, 0.28), smoothstep(0.35, -0.45, p.y));
      vec3 colB = mix(shadowTone, vec3(0.995, 0.998, 1.0), clamp(rimEdge * 0.86 + volB * 0.24, 0.0, 1.0));
      float cR = exp(-abs(dB - 0.008) * 44.0);
      float cB = exp(-abs(dB + 0.010) * 40.0);
      colB += vec3(0.18 * cR, 0.08 * cR, 0.22 * cB);
      colB = mix(colB, whiteVeilCol, u_whiteFog * 0.68);

      col = colB * maskB + col * (1.0 - maskB);
      alpha = maskB + alpha * (1.0 - maskB);
    }

    float openC = clamp(u_cloudOpen * 1.05, 0.0, 1.0);
    float dC = radialCloudField(p, openC, 1.3, 5.4, 0.19);
    float maskC = (1.0 - smoothstep(-0.075, 0.095, dC)) * cStrength * 0.64;
    if (maskC > 0.001) {
      vec3 colC = vec3(0.99, 0.998, 1.0) + grain;
      col = colC * maskC + col * (1.0 - maskC);
      alpha = maskC + alpha * (1.0 - maskC);
    }
  }

  gl_FragColor = vec4(clamp(col + grain * alpha, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
}
`;
