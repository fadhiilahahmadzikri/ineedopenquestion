import {
  compileWebglProgram,
  disposeWebglProgram,
  type CompiledWebglProgram,
} from '@/shared/lib/utils';
import {
  BACKDROP_FRAG,
  BACKDROP_VERT,
  CLOUD_CURTAIN_FRAG,
} from './shaders/backdrop-curtain-shaders';
import {
  PARTICLE_FRAG,
  PARTICLE_VERT,
  RIBBON_FRAG,
  RIBBON_VERT,
} from './shaders/comet-body-shaders';
import { MASCOT_FRAG, MASCOT_VERT } from './shaders/comet-mascot-shader';

export interface BackdropLocs {
  a_pos: number;
  u_resolution: WebGLUniformLocation | null;
  u_unit: WebGLUniformLocation | null;
  u_halfBounds: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_progress: WebGLUniformLocation | null;
  u_envelope: WebGLUniformLocation | null;
  u_cloudPart: WebGLUniformLocation | null;
  u_cloudScroll: WebGLUniformLocation | null;
  u_boost: WebGLUniformLocation | null;
  u_shock: WebGLUniformLocation | null;
  u_cometPos: WebGLUniformLocation | null;
  u_pSkyDeep: WebGLUniformLocation | null;
  u_pSkyMid: WebGLUniformLocation | null;
  u_pAccent1: WebGLUniformLocation | null;
  u_pAccent2: WebGLUniformLocation | null;
  u_pAccent3: WebGLUniformLocation | null;
}

export interface RibbonLocs {
  a_pos: number;
  a_uv: number;
  a_stripeHalfW: number;
  u_resolution: WebGLUniformLocation | null;
  u_unit: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_boost: WebGLUniformLocation | null;
  u_tailFade: WebGLUniformLocation | null;
  u_whiteMerge: WebGLUniformLocation | null;
  u_pAccent1: WebGLUniformLocation | null;
  u_pAccent2: WebGLUniformLocation | null;
  u_pAccent3: WebGLUniformLocation | null;
}

export interface ParticleLocs {
  a_pos: number;
  a_size: number;
  a_alpha: number;
  a_kind: number;
  a_color: number;
  u_resolution: WebGLUniformLocation | null;
  u_unit: WebGLUniformLocation | null;
}

export interface MascotLocs {
  a_quad: number;
  u_resolution: WebGLUniformLocation | null;
  u_unit: WebGLUniformLocation | null;
  u_cometPos: WebGLUniformLocation | null;
  u_cometAngle: WebGLUniformLocation | null;
  u_stretch: WebGLUniformLocation | null;
  u_mascotSize: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_blink: WebGLUniformLocation | null;
  u_boost: WebGLUniformLocation | null;
  u_look: WebGLUniformLocation | null;
  u_alpha: WebGLUniformLocation | null;
  u_pAccent1: WebGLUniformLocation | null;
  u_pAccent3: WebGLUniformLocation | null;
}

export interface CloudCurtainLocs {
  a_pos: number;
  u_resolution: WebGLUniformLocation | null;
  u_unit: WebGLUniformLocation | null;
  u_halfBounds: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_whiteFog: WebGLUniformLocation | null;
  u_cloudCover: WebGLUniformLocation | null;
  u_cloudOpen: WebGLUniformLocation | null;
  u_cloudFade: WebGLUniformLocation | null;
  u_pSkyMid: WebGLUniformLocation | null;
  u_pAccent1: WebGLUniformLocation | null;
  u_pAccent2: WebGLUniformLocation | null;
}

export interface CometShaderBundle {
  programs: CompiledWebglProgram[];
  backdropProg: WebGLProgram;
  ribbonProg: WebGLProgram;
  particleProg: WebGLProgram;
  mascotProg: WebGLProgram;
  cloudCurtainProg: WebGLProgram;
  backdropLocs: BackdropLocs;
  ribbonLocs: RibbonLocs;
  particleLocs: ParticleLocs;
  mascotLocs: MascotLocs;
  cloudCurtainLocs: CloudCurtainLocs;
}

export function createCometShaderBundle(gl: WebGLRenderingContext): CometShaderBundle | null {
  const backdrop = compileWebglProgram(gl, { vertexSource: BACKDROP_VERT, fragmentSource: BACKDROP_FRAG });
  const ribbon = compileWebglProgram(gl, { vertexSource: RIBBON_VERT, fragmentSource: RIBBON_FRAG });
  const particle = compileWebglProgram(gl, { vertexSource: PARTICLE_VERT, fragmentSource: PARTICLE_FRAG });
  const mascot = compileWebglProgram(gl, { vertexSource: MASCOT_VERT, fragmentSource: MASCOT_FRAG });
  const cloudCurtain = compileWebglProgram(gl, {
    vertexSource: BACKDROP_VERT,
    fragmentSource: CLOUD_CURTAIN_FRAG,
  });

  const all = [backdrop, ribbon, particle, mascot, cloudCurtain];
  if (all.some((item) => item === null)) {
    for (const item of all) {
      if (item) disposeWebglProgram(item);
    }
    return null;
  }

  const backdropProg = backdrop!.program;
  const ribbonProg = ribbon!.program;
  const particleProg = particle!.program;
  const mascotProg = mascot!.program;
  const cloudCurtainProg = cloudCurtain!.program;

  return {
    programs: all.filter((p): p is CompiledWebglProgram => p !== null),
    backdropProg,
    ribbonProg,
    particleProg,
    mascotProg,
    cloudCurtainProg,
    backdropLocs: {
      a_pos: gl.getAttribLocation(backdropProg, 'a_pos'),
      u_resolution: gl.getUniformLocation(backdropProg, 'u_resolution'),
      u_unit: gl.getUniformLocation(backdropProg, 'u_unit'),
      u_halfBounds: gl.getUniformLocation(backdropProg, 'u_halfBounds'),
      u_time: gl.getUniformLocation(backdropProg, 'u_time'),
      u_progress: gl.getUniformLocation(backdropProg, 'u_progress'),
      u_envelope: gl.getUniformLocation(backdropProg, 'u_envelope'),
      u_cloudPart: gl.getUniformLocation(backdropProg, 'u_cloudPart'),
      u_cloudScroll: gl.getUniformLocation(backdropProg, 'u_cloudScroll'),
      u_boost: gl.getUniformLocation(backdropProg, 'u_boost'),
      u_shock: gl.getUniformLocation(backdropProg, 'u_shock'),
      u_cometPos: gl.getUniformLocation(backdropProg, 'u_cometPos'),
      u_pSkyDeep: gl.getUniformLocation(backdropProg, 'u_pSkyDeep'),
      u_pSkyMid: gl.getUniformLocation(backdropProg, 'u_pSkyMid'),
      u_pAccent1: gl.getUniformLocation(backdropProg, 'u_pAccent1'),
      u_pAccent2: gl.getUniformLocation(backdropProg, 'u_pAccent2'),
      u_pAccent3: gl.getUniformLocation(backdropProg, 'u_pAccent3'),
    },
    ribbonLocs: {
      a_pos: gl.getAttribLocation(ribbonProg, 'a_pos'),
      a_uv: gl.getAttribLocation(ribbonProg, 'a_uv'),
      a_stripeHalfW: gl.getAttribLocation(ribbonProg, 'a_stripeHalfW'),
      u_resolution: gl.getUniformLocation(ribbonProg, 'u_resolution'),
      u_unit: gl.getUniformLocation(ribbonProg, 'u_unit'),
      u_time: gl.getUniformLocation(ribbonProg, 'u_time'),
      u_boost: gl.getUniformLocation(ribbonProg, 'u_boost'),
      u_tailFade: gl.getUniformLocation(ribbonProg, 'u_tailFade'),
      u_whiteMerge: gl.getUniformLocation(ribbonProg, 'u_whiteMerge'),
      u_pAccent1: gl.getUniformLocation(ribbonProg, 'u_pAccent1'),
      u_pAccent2: gl.getUniformLocation(ribbonProg, 'u_pAccent2'),
      u_pAccent3: gl.getUniformLocation(ribbonProg, 'u_pAccent3'),
    },
    particleLocs: {
      a_pos: gl.getAttribLocation(particleProg, 'a_pos'),
      a_size: gl.getAttribLocation(particleProg, 'a_size'),
      a_alpha: gl.getAttribLocation(particleProg, 'a_alpha'),
      a_kind: gl.getAttribLocation(particleProg, 'a_kind'),
      a_color: gl.getAttribLocation(particleProg, 'a_color'),
      u_resolution: gl.getUniformLocation(particleProg, 'u_resolution'),
      u_unit: gl.getUniformLocation(particleProg, 'u_unit'),
    },
    mascotLocs: {
      a_quad: gl.getAttribLocation(mascotProg, 'a_quad'),
      u_resolution: gl.getUniformLocation(mascotProg, 'u_resolution'),
      u_unit: gl.getUniformLocation(mascotProg, 'u_unit'),
      u_cometPos: gl.getUniformLocation(mascotProg, 'u_cometPos'),
      u_cometAngle: gl.getUniformLocation(mascotProg, 'u_cometAngle'),
      u_stretch: gl.getUniformLocation(mascotProg, 'u_stretch'),
      u_mascotSize: gl.getUniformLocation(mascotProg, 'u_mascotSize'),
      u_time: gl.getUniformLocation(mascotProg, 'u_time'),
      u_blink: gl.getUniformLocation(mascotProg, 'u_blink'),
      u_boost: gl.getUniformLocation(mascotProg, 'u_boost'),
      u_look: gl.getUniformLocation(mascotProg, 'u_look'),
      u_alpha: gl.getUniformLocation(mascotProg, 'u_alpha'),
      u_pAccent1: gl.getUniformLocation(mascotProg, 'u_pAccent1'),
      u_pAccent3: gl.getUniformLocation(mascotProg, 'u_pAccent3'),
    },
    cloudCurtainLocs: {
      a_pos: gl.getAttribLocation(cloudCurtainProg, 'a_pos'),
      u_resolution: gl.getUniformLocation(cloudCurtainProg, 'u_resolution'),
      u_unit: gl.getUniformLocation(cloudCurtainProg, 'u_unit'),
      u_halfBounds: gl.getUniformLocation(cloudCurtainProg, 'u_halfBounds'),
      u_time: gl.getUniformLocation(cloudCurtainProg, 'u_time'),
      u_whiteFog: gl.getUniformLocation(cloudCurtainProg, 'u_whiteFog'),
      u_cloudCover: gl.getUniformLocation(cloudCurtainProg, 'u_cloudCover'),
      u_cloudOpen: gl.getUniformLocation(cloudCurtainProg, 'u_cloudOpen'),
      u_cloudFade: gl.getUniformLocation(cloudCurtainProg, 'u_cloudFade'),
      u_pSkyMid: gl.getUniformLocation(cloudCurtainProg, 'u_pSkyMid'),
      u_pAccent1: gl.getUniformLocation(cloudCurtainProg, 'u_pAccent1'),
      u_pAccent2: gl.getUniformLocation(cloudCurtainProg, 'u_pAccent2'),
    },
  };
}
