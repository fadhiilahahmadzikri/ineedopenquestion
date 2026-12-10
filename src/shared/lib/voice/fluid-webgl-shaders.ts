export type FluidCurveMode = 'dome' | 'bowl';

export const FLUID_SOFT_SMOKE_CONFIG = {
  LOBE_COUNT: 15,
  TEX_WIDTH: 64,
  MAX_DPR: 1.5,
  SMOKE_INTENSITY_DEFAULT: 1.08,
  CURVE_MODE_DEFAULT: 'dome' as FluidCurveMode,
  ASPECT_MIN: 0.84,
  ASPECT_MAX: 2.35,
  PHYSICS: {
    INITIAL_HEIGHT: 0.18,
    INITIAL_WAKE: 0.24,
    STIFFNESS: 54,
    DAMPING: 12.8,
    NEIGHBOR_COUPLING: 26,
    MIN_HEIGHT: 0.02,
    MAX_HEIGHT: 1.15,
    MAX_WAKE: 1.2,
    POINTER_RADIUS: 0.14,
    POINTER_AMPLITUDE: 0.42,
    SURGE_VEL_GAIN: 1.35,
    SURGE_ATTACK_RATE: 13.0,
    SURGE_DECAY_RATE: 2.2,
    WAKE_ATTACK_RATE: 9.0,
    WAKE_DECAY_RATE: 1.65,
    ENERGY_SMOOTH_RATE: 7.5,
    VOICE_SMOOTH_RATE: 12.0,
    CURVE_MORPH_RATE: 4.6,
  },
  VELOCITY: {
    IDLE_BASE_SPEED: 0.26,
    ACTIVE_BASE_SPEED: 0.34,
    IDLE_ENERGY_GAIN: 0.58,
    VOICE_ENERGY_GAIN: 1.45,
    VOICE_SURGE_GAIN: 2.15,
    IDLE_IMPULSE_GAIN: 0.65,
    VOICE_IMPULSE_GAIN: 2.45,
    ATTACK_RATE: 14.0,
    RELEASE_RATE: 2.0,
    WISP_RATE_MULTIPLIER: 1.65,
    WISP_BASE_OFFSET: 0.14,
    ACTIVE_SMOKE_SURGE_GAIN: 0.42,
    MAX_SMOKE_INTENSITY: 1.48,
  },
} as const;

export const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

export const SOFT_SMOKE_FRAGMENT_SHADER_SOURCE = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif

  uniform vec2 u_resolution;
  uniform float u_flowOffset;
  uniform float u_wispOffset;
  uniform float u_energy;
  uniform float u_smokeIntensity;
  uniform float u_curveMode;
  uniform sampler2D u_waveTex;

  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = mod(floor(p), 256.0);
    vec2 i1 = mod(i + 1.0, 256.0);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

    float a = hash21(vec2(i.x,  i.y));
    float b = hash21(vec2(i1.x, i.y));
    float c = hash21(vec2(i.x,  i1.y));
    float d = hash21(vec2(i1.x, i1.y));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  const mat2 FBM_ROT = mat2(0.80, -0.60, 0.60, 0.80);
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = FBM_ROT * p * 2.02 + vec2(1.7, 9.2);
      amp *= 0.48;
    }
    return v;
  }

  vec4 sampleWave(float x) {
    return texture2D(u_waveTex, vec2(clamp(x, 0.008, 0.992), 0.5));
  }

  // Starts from deep indigo rather than pure black so premultiplied alpha never darkens #060911
  vec3 evalSoftBlueVaporPalette(float density, float coolShift) {
    float d = clamp(density, 0.0, 1.0);
    float t = clamp(d - coolShift * 0.12, 0.0, 1.0);

    vec3 cIndigo = vec3(0.035, 0.085, 0.420);
    vec3 cCobalt = vec3(0.095, 0.235, 0.960);
    vec3 cRoyal  = vec3(0.205, 0.485, 1.000);
    vec3 cSky    = vec3(0.490, 0.820, 1.000);
    vec3 cIce    = vec3(0.810, 0.968, 1.000);

    vec3 col = mix(cIndigo, cCobalt, smoothstep(0.08, 0.34, t));
    col      = mix(col,     cRoyal,  smoothstep(0.32, 0.62, t));
    col      = mix(col,     cSky,    smoothstep(0.58, 0.84, t));
    col      = mix(col,     cIce,    smoothstep(0.82, 1.00, t));
    return col;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    float xScale = clamp(aspect, 0.84, 2.35);
    vec2 p = vec2((uv.x - 0.5) * xScale + 0.5, uv.y);

    float dx = (uv.x - 0.5) * 2.0;
    float r = min(abs(dx), 1.0);

    float ellipDome = sqrt(max(0.0001, 1.0 - r * r * 0.92));
    float domeCurve = 0.06 + ellipDome * 0.22;

    float ellipBowl = 1.0 - sqrt(max(0.0001, 1.0 - r * r * 0.94));
    float bowlCurve = 0.055 + ellipBowl * 0.36;

    float curveBaseY = mix(domeCurve, bowlCurve, u_curveMode);

    float sway = sin(u_flowOffset * 1.15 + uv.x * 6.28318) * 0.007;
    vec4 wMain = sampleWave(uv.x + sway);
    vec4 wWide = sampleWave(uv.x - sway * 0.65);

    float waveH    = mix(wMain.r, wWide.r, 0.30);
    float wakeH    = mix(wMain.g, wWide.g, 0.35);
    float surgeVal = wMain.b;

    float surfaceY = curveBaseY + waveH * 0.088;

    vec2 baseCoord = vec2(p.x * 1.85, p.y * 1.06 - u_flowOffset * 0.76);
    float baseField = fbm(baseCoord);

    float liftFactor = smoothstep(0.0, 0.78, max(0.0, uv.y - surfaceY + 0.06));
    float curlX = (baseField - 0.5) * (0.30 + liftFactor * 0.78);

    vec2 softCoord = vec2(
      p.x * 1.62 + curlX * 0.64,
      p.y * 0.94 - u_wispOffset * 1.04
    );
    float softNoise = fbm(softCoord);

    float crestWarp = (softNoise - 0.5) * 0.070 * (0.45 + 0.55 * min(1.3, u_smokeIntensity));
    float dy = (uv.y - surfaceY) + crestWarp;
    float above = max(0.0, dy);
    float below = max(0.0, -dy);

    // Rich electric-cobalt base body with marbled eddies and brighter azure-sky crests
    float baseFill = 1.0 - smoothstep(-0.03, 0.095 + waveH * 0.10, dy);
    float crestGlow = exp(-above / (0.082 + waveH * 0.10)) * smoothstep(-0.055, 0.035, dy);
    float internalDepth = mix(0.36, 0.58, exp(-below * 3.0)) + (softNoise - 0.5) * 0.16;
    float liquidBase = max(baseFill * internalDepth, crestGlow * (0.72 + waveH * 0.24));

    float bodyReach = (0.24 + wakeH * 0.32 + u_energy * 0.16) * (0.58 + 0.42 * min(1.4, u_smokeIntensity));
    float blueBody = exp(-above / max(bodyReach, 0.05)) * (0.40 + softNoise * 0.58) * (0.64 + wakeH * 0.44);

    float softReach = (0.40 + wakeH * 0.48 + u_energy * 0.26 + surgeVal * 0.14) * u_smokeIntensity;
    float softEnv = exp(-above / max(softReach, 0.06));
    float softCloud = smoothstep(0.14, 0.84, softNoise * 0.72 + baseField * 0.28);
    float softPlume = softEnv * softCloud * (0.66 + wakeH * 0.48 + surgeVal * 0.18);
    float smokeDensity = clamp(softPlume * min(1.38, u_smokeIntensity), 0.0, 1.0);

    float riseMask = smoothstep(-0.04, 0.05, dy);
    float topFade = smoothstep(0.98, 0.44, uv.y - (softNoise - 0.5) * 0.14);

    float upperPlume = riseMask * (blueBody * 0.54 + smokeDensity * 0.66) * topFade;
    float totalDensity = clamp(max(liquidBase, upperPlume) + upperPlume * 0.18 * (1.0 - baseFill), 0.0, 1.0);

    float coolShift = smoothstep(0.03, 0.56, above);
    vec3 color = evalSoftBlueVaporPalette(totalDensity, coolShift);

    vec3 wispHighlight = mix(
      vec3(0.16, 0.44, 1.00),
      vec3(0.76, 0.96, 1.00),
      smoothstep(0.30, 0.88, softNoise) * (1.0 - coolShift * 0.55)
    );
    float highlightContrib = smokeDensity * riseMask * topFade * 0.20;
    color += wispHighlight * highlightContrib;

    float densityMask = smoothstep(0.008, 0.16, totalDensity);
    float edgeFade = smoothstep(0.99, 0.56, uv.y - (softNoise - 0.5) * 0.10);
    float outAlpha = clamp(max(densityMask, highlightContrib) * edgeFade, 0.0, 1.0);

    gl_FragColor = vec4(clamp(color, 0.0, 1.0) * outAlpha, outAlpha);
  }
`;
