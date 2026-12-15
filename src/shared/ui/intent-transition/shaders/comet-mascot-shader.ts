export const MASCOT_VERT = `
attribute vec2 a_quad;
varying vec2 v_local;

uniform vec2 u_resolution;
uniform float u_unit;
uniform vec2 u_cometPos;
uniform float u_cometAngle;
uniform vec2 u_stretch;
uniform float u_mascotSize;

void main() {
  v_local = a_quad * 0.88;
  vec2 scaled = a_quad * u_stretch * u_mascotSize;
  float c = cos(u_cometAngle);
  float s = sin(u_cometAngle);
  vec2 rotated = vec2(
    scaled.x * c - scaled.y * s,
    scaled.x * s + scaled.y * c
  );
  vec2 worldPos = u_cometPos + rotated;
  vec2 clip = (worldPos * u_unit) / (0.5 * u_resolution);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

export const MASCOT_FRAG = `
precision highp float;

varying vec2 v_local;

uniform float u_time;
uniform float u_blink;
uniform float u_boost;
uniform vec2 u_look;
uniform float u_alpha;
uniform vec3 u_pAccent1;
uniform vec3 u_pAccent3;

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

void main() {
  if (u_alpha <= 0.001) discard;
  vec2 q = v_local;
  float aa = 0.012;

  float dHead = sdCapsule(q, vec2(0.0, -0.02), vec2(0.0, 0.12), 0.275);

  float wSpeed = 11.0 + u_boost * 10.0;
  float stretchTail = u_boost * 0.09;
  float w1 = sin(u_time * wSpeed + 0.2) * 0.028;
  float w2 = sin(u_time * wSpeed + 1.8) * 0.036;
  float w3 = sin(u_time * wSpeed + 3.1) * 0.042;
  float w4 = sin(u_time * wSpeed + 4.4) * 0.032;
  float w5 = sin(u_time * wSpeed + 5.7) * 0.026;

  float dS1 = sdCapsule(q, vec2(-0.215, 0.01), vec2(-0.215, -0.24 - stretchTail + w1), 0.056);
  float dS2 = sdCapsule(q, vec2(-0.102, 0.02), vec2(-0.102, -0.35 - stretchTail * 1.2 + w2), 0.058);
  float dS3 = sdCapsule(q, vec2( 0.012, 0.02), vec2( 0.012, -0.42 - stretchTail * 1.4 + w3), 0.062);
  float dS4 = sdCapsule(q, vec2( 0.122, 0.02), vec2( 0.122, -0.28 - stretchTail * 1.1 + w4), 0.055);
  float dS5 = sdCapsule(q, vec2( 0.220, 0.01), vec2( 0.220, -0.20 - stretchTail + w5), 0.050);

  float dBody = dHead;
  dBody = smin(dBody, dS1, 0.028);
  dBody = smin(dBody, dS2, 0.028);
  dBody = smin(dBody, dS3, 0.028);
  dBody = smin(dBody, dS4, 0.028);
  dBody = smin(dBody, dS5, 0.028);

  float dropY1 = -0.54 - stretchTail * 1.4 + sin(u_time * wSpeed + 2.4) * 0.035;
  float dropY2 = -0.46 - stretchTail * 1.2 + sin(u_time * wSpeed + 0.9) * 0.030;
  float dDrop1 = length(q - vec2(0.012, dropY1)) - 0.034;
  float dDrop2 = length(q - vec2(-0.115, dropY2)) - 0.022;

  float dAuraShell = sdCapsule(q, vec2(0.0, -0.26 - stretchTail * 0.8), vec2(0.0, 0.12), 0.275);
  float dCyanRef = mix(dBody, dAuraShell, 0.55);

  float cyanRingDist = abs(dCyanRef - 0.044);
  float cyanLine = 1.0 - smoothstep(0.012, 0.026, cyanRingDist);
  float sideDashZone = smoothstep(0.06, -0.08, q.y);
  float dashPattern = smoothstep(-0.18, 0.22, sin(q.y * 34.0 + u_time * 16.0));
  float bottomFade = smoothstep(-0.56, -0.20, q.y);
  float cyanMask = cyanLine * mix(1.0, dashPattern, sideDashZone) * bottomFade;

  float violetRingDist = abs(dAuraShell - 0.092);
  float violetArc = (1.0 - smoothstep(0.018, 0.048, violetRingDist)) * smoothstep(-0.42, 0.05, q.y);
  float outerBloom = exp(-max(dAuraShell, 0.0) * (7.5 - u_boost * 2.2)) * smoothstep(-0.68, -0.10, q.y);
  float cyanGlow = exp(-max(dCyanRef - 0.02, 0.0) * 14.0) * smoothstep(-0.62, -0.12, q.y);

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  vec3 bloomCol = u_pAccent3 * (outerBloom * 0.65 + violetArc * 0.85)
                + u_pAccent1 * (cyanGlow * (0.58 + u_boost * 0.35) + cyanMask * 1.15);
  float auraA = clamp(outerBloom * 0.42 + violetArc * 0.55 + cyanGlow * 0.45 + cyanMask * 0.85, 0.0, 1.0);
  col += bloomCol;
  alpha = auraA;

  float bodyMask = 1.0 - smoothstep(-aa, aa, dBody);
  float dropMask = max(1.0 - smoothstep(-aa, aa, dDrop1), 1.0 - smoothstep(-aa, aa, dDrop2));
  float whiteMask = clamp(max(bodyMask, dropMask), 0.0, 1.0);

  if (whiteMask > 0.001) {
    vec3 bodyCol = mix(vec3(0.95, 0.985, 1.0), vec3(1.0, 1.0, 1.0), smoothstep(-0.35, 0.15, q.y));

    vec2 lookOff = u_look * 0.032;
    vec2 eyeLPos = vec2(-0.108, 0.115) + lookOff;
    vec2 eyeRPos = vec2( 0.108, 0.115) + lookOff;

    float blinkScale = mix(1.0, 6.5, u_blink);
    vec2 eL = (q - eyeLPos) * vec2(1.0, blinkScale);
    vec2 eR = (q - eyeRPos) * vec2(1.0, blinkScale);

    float eyeR = 0.038;
    float dEyeL = length(eL) - eyeR;
    float dEyeR = length(eR) - eyeR;

    float eyeMask = max(1.0 - smoothstep(-aa, aa, dEyeL), 1.0 - smoothstep(-aa, aa, dEyeR));

    float sparkleVis = 1.0 - smoothstep(0.2, 0.6, u_blink);
    float catchL = 1.0 - smoothstep(-0.005, 0.008, length(q - (eyeLPos + vec2(-0.012, 0.013))) - 0.011);
    float catchR = 1.0 - smoothstep(-0.005, 0.008, length(q - (eyeRPos + vec2(-0.012, 0.013))) - 0.011);
    float catchMask = max(catchL, catchR) * sparkleVis;

    vec2 sm = q - (vec2(0.0, 0.095) + lookOff * 0.85);
    float smileRad = 0.030 + u_boost * 0.007;
    float dSmile;
    if (sm.y <= 0.0) {
      dSmile = abs(length(sm) - smileRad);
    } else {
      dSmile = min(length(sm - vec2(-smileRad, 0.0)), length(sm - vec2(smileRad, 0.0)));
    }
    float smileMask = 1.0 - smoothstep(0.008, 0.017, dSmile);

    vec2 cheekL = q - (vec2(-0.168, 0.062) + lookOff * 0.65);
    vec2 cheekR = q - (vec2( 0.168, 0.062) + lookOff * 0.65);
    float cheekMask = max(
      1.0 - smoothstep(0.022, 0.042, length(cheekL)),
      1.0 - smoothstep(0.022, 0.042, length(cheekR))
    );

    vec3 navyFace = vec3(0.09, 0.11, 0.28);
    vec3 pastelCheek = mix(vec3(1.0), u_pAccent1, 0.48);

    bodyCol = mix(bodyCol, pastelCheek, cheekMask * 0.78);
    bodyCol = mix(bodyCol, navyFace, clamp(eyeMask + smileMask, 0.0, 1.0));
    bodyCol = mix(bodyCol, vec3(1.0), catchMask * 0.95);

    col = col * (1.0 - whiteMask) + bodyCol * whiteMask;
    alpha = alpha * (1.0 - whiteMask) + whiteMask;
  }

  gl_FragColor = vec4(col * u_alpha, clamp(alpha * u_alpha, 0.0, 1.0));
}
`;
