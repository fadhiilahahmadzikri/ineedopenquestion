export const HOLD_DISTORTION_VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/**
 * Chromatic wavefront & focused anticipation lens shader anchored to pointer origin.
 * Renders premultiplied alpha so row text/badges above it stay sharp in both light and dark modes.
 */
export const HOLD_DISTORTION_FRAGMENT_SHADER_SRC = `
precision mediump float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform vec2 u_origin;
uniform float u_progress;
uniform float u_wave;
uniform float u_state; // 0 = idle, 1 = holding, 2 = triggered
uniform float u_is_dark;

float sq(float x) {
  return x * x;
}

void main() {
  if (u_state < 0.5) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 res = max(u_resolution, vec2(1.0));
  float aspect = res.x / res.y;
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  vec2 delta = vec2((uv.x - u_origin.x) * aspect, uv.y - u_origin.y);
  float dist = length(delta);

  float maxX = max(u_origin.x, 1.0 - u_origin.x) * aspect;
  float maxY = max(u_origin.y, 1.0 - u_origin.y);
  float maxRadius = max(length(vec2(maxX, maxY)), 0.65);

  if (u_state < 1.5) {
    float p = clamp(u_progress, 0.0, 1.0);
    float focusR = mix(0.32, 0.09, p);
    float halo = exp(-sq(dist / focusR)) * (0.14 + 0.24 * p);
    float ringR = mix(0.28, 0.08, p);
    float ringWidth = mix(0.045, 0.022, p);
    float pinchRing = exp(-sq((dist - ringR) / ringWidth)) * (0.28 * p);

    vec3 ink = u_is_dark > 0.5
      ? vec3(0.74, 0.88, 1.0)
      : vec3(0.24, 0.42, 0.72);
    vec3 col = ink * (halo + pinchRing);
    float alpha = clamp((halo + pinchRing) * (u_is_dark > 0.5 ? 0.52 : 0.34), 0.0, 0.65);
    gl_FragColor = vec4(col * alpha, alpha);
    return;
  }

  float w = clamp(u_wave, 0.0, 1.0);
  float fade = pow(1.0 - w, 1.45);
  float waveFront = mix(0.04, maxRadius * 1.15, w);

  float split = 0.022 * (1.0 - w * 0.45) * aspect * 0.28;
  float dR = dist - (waveFront - split);
  float dG = dist - waveFront;
  float dB = dist - (waveFront + split);

  float width = mix(0.085, 0.165, w);
  float coreBand = exp(-sq(dG / (width * 0.52)));
  float trailGlow = smoothstep(waveFront + 0.04, waveFront - 0.36, dist)
    * (1.0 - smoothstep(waveFront + 0.01, waveFront + 0.14, dist))
    * 0.32;

  float chanR = exp(-sq(dR / (width * 0.65)));
  float chanG = coreBand;
  float chanB = exp(-sq(dB / (width * 0.65)));

  vec3 darkWave = vec3(
    chanR * 0.66 + coreBand * 0.34,
    chanG * 0.88 + coreBand * 0.12,
    chanB * 1.0 + coreBand * 0.22
  );
  vec3 lightWave = vec3(
    chanR * 0.30 + coreBand * 0.16,
    chanG * 0.52 + coreBand * 0.18,
    chanB * 0.88 + coreBand * 0.20
  );

  vec3 chromatic = mix(lightWave, darkWave, u_is_dark);
  float energy = (max(chanR, max(chanG, chanB)) * 0.72 + trailGlow) * fade;
  float alpha = clamp(energy * (u_is_dark > 0.5 ? 0.58 : 0.36), 0.0, 0.72);

  gl_FragColor = vec4(chromatic * alpha, alpha);
}
`;
