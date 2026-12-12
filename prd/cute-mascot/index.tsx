import React, { useEffect, useRef, useState, useCallback, Component } from 'react';
import {
  SlidersHorizontal,
  X,
  Download,
  Upload,
  RotateCcw,
  ChevronDown,
  Plus,
  Minus,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  Layers,
} from 'lucide-react';

/**
 * ============================================================================
 * DESIGN TOKENS, DEFAULT FULL CONFIG & CONSTANTS
 * ============================================================================
 */
const GRID_SIZE = 128;
const BUBBLE_W = 112;
const BUBBLE_H = 50;
const HISTORY_FRAMES = 8;

const BG_RGB = [22, 26, 46];

const BAYER_2X2 = [
  [0.0, 0.5],
  [0.75, 0.25],
];

const INITIAL_PALETTE = [
  '#F6F9FF',
  '#CDE7FF',
  '#E5D4FF',
  '#FFD6E0',
  '#C8F5E4',
];

const AURA_COLOR_PRESETS = [
  { id: '#38BDF8', label: 'Electric Blue' },
  { id: '#F43F5E', label: 'Hellfire Red' },
  { id: '#F97316', label: 'Inferno Orange' },
  { id: '#A855F7', label: 'Soul Violet' },
  { id: '#10B981', label: 'Cursed Emerald' },
];

const EYE_GLOW_COLOR_PRESETS = [
  { id: 'auto', label: 'Auto (Smooth Blue)' },
  { id: '#38BDF8', label: 'Smooth Blue' },
  { id: '#A855F7', label: 'Spirit Violet' },
  { id: '#F43F5E', label: 'Crimson Glow' },
  { id: '#10B981', label: 'Emerald Mint' },
];

const SMOKE_COLOR_PRESETS = [
  { id: 'auto', label: 'Auto (Match Body)' },
  { id: '#CBD5E1', label: 'Ghost Mist' },
  { id: '#60A5FA', label: 'Azure Fog' },
  { id: '#C084FC', label: 'Phantom Violet' },
  { id: '#F472B6', label: 'Rose Haze' },
];

const BG_COLOR_PRESETS = [
  { id: '#181C33', label: 'Twilight Navy' },
  { id: '#0B0D14', label: 'Abyss Black' },
  { id: '#102038', label: 'Deep Ocean' },
  { id: '#26142C', label: 'Shadow Plum' },
  { id: '#2A141D', label: 'Crimson Night' },
];

const EMOTION_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'happy', label: 'Happy' },
  { id: 'wink', label: 'Wink' },
  { id: 'angry', label: 'Angry' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'dark', label: 'Dark' },
];

const EYE_STYLE_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'halflid', label: 'Half-Lid' },
  { id: 'pill', label: 'Pill' },
  { id: 'crescent', label: 'Crescent' },
  { id: 'happyarc', label: 'Cozy' },
  { id: 'curious', label: 'oO' },
  { id: 'flat', label: 'Flat' },
];

const EYE_COLOR_OPTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: '#FFFFFF', label: 'White' },
  { id: '#38BDF8', label: 'Blue' },
  { id: '#C084FC', label: 'Violet' },
  { id: '#FB7185', label: 'Crimson' },
  { id: '#34D399', label: 'Mint' },
  { id: '#FBBF24', label: 'Amber' },
];

const HAND_POSE_OPTIONS = [
  { id: 'rest', label: 'Rest' },
  { id: 'right-up-left-hip', label: 'R-Up / L-Hip' },
  { id: 'left-up-right-hip', label: 'L-Up / R-Hip' },
  { id: 'both-hips', label: 'Both Hips' },
  { id: 'cheer', label: 'Both Up' },
  { id: 'wave-right', label: 'Wave' },
];

const VOWEL_BUTTONS = ['A', 'I', 'U', 'E', 'O'];

const CONTEXT_SECTIONS = [
  { id: 'all', label: 'All Controls' },
  { id: 'style', label: 'Style & Face' },
  { id: 'physics', label: 'Body & Physics' },
  { id: 'fx', label: 'Aura & FX' },
  { id: 'voice', label: 'Voice & Actions' },
];

const DEFAULT_GHOST_CONFIG = {
  // Styling & Presets
  color: '#F6F9FF',
  palette: INITIAL_PALETTE,
  bgColor: '#181C33',
  auraColor: '#38BDF8',
  smokeColor: 'auto',
  emotion: 'auto',
  eyeStyle: 'auto',
  eyeColor: 'auto',
  eyeGlowColor: 'auto',
  pose: 'right-up-left-hip',

  // Body & Cloth Sliders
  scale: 1,
  floatAmp: 1,
  floatSpeed: 1,
  clothWave: 1,
  clothSpeed: 1,
  clothDrag: 1,
  armReach: 1,

  // Physics & Motion Sliders
  stiffness: 1,
  bounce: 0.5,
  squash: 1,
  tilt: 1,
  motionBlur: 1,

  // Eyes, Glow & FX Sliders
  eyeSpacing: 1,
  eyeScale: 1,
  glowIntensity: 1,
  fireLength: 1,
  fireIntensity: 1,
  auraHeat: 1,
  mistDensity: 1,
  batCount: 5,
  batSpeed: 1,

  // Toggles
  eyeGlowWhite: false,
  eyeTailFire: false,
  mouthEnabled: true,
  decoyEnabled: false,
  soundEnabled: true,
  autoBlink: true,
  autoRoam: true,
};

const IDLE_MESSAGES_BY_EMOTION = {
  happy: [
    'halo! lagi ngapain nih?',
    'melayang santai dulu yaa~',
    'hehe aku suka mantul-mantul!',
    'ayo ajak aku ngobrol dong!',
  ],
  wink: [
    'psst... aku liat kamu lho!',
    'keren kan gaya poof-ku?',
    'kedip dulu biar makin imut~',
  ],
  angry: [
    'HEH! jangan ganggu dong!!',
    'GRRR! awas ya kamu!!',
    'kesel nih aku melesat!!',
  ],
  sleepy: [
    'hoaaam... ngantuk banget...',
    'zzz... eh masih melek kok...',
    'tidur melayang enak nih...',
  ],
  dark: [
    '...',
    'aku melihatmu dari kegelapan...',
    'jangan menoleh ke belakang...',
    'hihihi... gelap itu tenang...',
  ],
};

const SPOOF_MESSAGES = [
  'BAAA!! DEKET KAN?!',
  'CIILUUUK... BAA!!',
  'HEHE KAGET YA?!',
  'HIHUUUUU..!!',
];

/**
 * ============================================================================
 * MATH, SDF, PHYSICS (SECOND-ORDER DYNAMICS) & COLOR UTILITIES
 * ============================================================================
 */
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sminWithBlend(a, b, k) {
  if (k <= 0.001) {
    return a <= b ? { d: a, h: 1.0 } : { d: b, h: 0.0 };
  }
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0.0, 1.0);
  const d = lerp(b, a, h) - k * h * (1.0 - h);
  return { d, h };
}

function hexToRgb(hex) {
  const clean = String(hex || '#F6F9FF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [246, 249, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function buildFlameRampFromRgb(rgb) {
  const [r, g, b] = rgb;
  return {
    deep: [
      clamp(Math.round(r * 0.45), 0, 255),
      clamp(Math.round(g * 0.45), 0, 255),
      clamp(Math.round(b * 0.65 + 16), 0, 255),
    ],
    mid: [clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255)],
    bright: [
      clamp(Math.round(lerp(r, 255, 0.48)), 0, 255),
      clamp(Math.round(lerp(g, 255, 0.48)), 0, 255),
      clamp(Math.round(lerp(b, 255, 0.48)), 0, 255),
    ],
    core: [
      clamp(Math.round(lerp(r, 255, 0.84)), 0, 255),
      clamp(Math.round(lerp(g, 255, 0.84)), 0, 255),
      clamp(Math.round(lerp(b, 255, 0.84)), 0, 255),
    ],
  };
}

class SecondOrderDynamics {
  constructor(f, z, r, x0 = 0) {
    this.xp = x0;
    this.y = x0;
    this.yd = 0;
    this.setParams(f, z, r);
  }

  setParams(f, z, r) {
    const safeF = Math.max(0.2, f);
    this.k1 = z / (Math.PI * safeF);
    this.k2 = 1 / (2 * Math.PI * safeF * (2 * Math.PI * safeF));
    this.k3 = (r * z) / (2 * Math.PI * safeF);
  }

  reset(x0) {
    this.xp = x0;
    this.y = x0;
    this.yd = 0;
  }

  impulse(deltaVel) {
    this.yd += deltaVel;
  }

  update(dt, x) {
    const steps = dt > 0.016 ? 2 : 1;
    const h = dt / steps;
    const xd = (x - this.xp) / Math.max(dt, 0.0001);
    this.xp = x;

    const k2Stable = Math.max(
      this.k2,
      (h * h) / 2 + (h * this.k1) / 2,
      h * this.k1
    );

    for (let i = 0; i < steps; i++) {
      this.y = this.y + h * this.yd;
      this.yd =
        this.yd +
        (h * (x + this.k3 * xd - this.y - this.k1 * this.yd)) / k2Stable;
    }

    return this.y;
  }
}

function buildRetroGhostPalette(
  baseRgb,
  fogFactor = 0,
  angryBlend = 0,
  darkBlend = 0,
  auraRgb = [56, 189, 248],
  bgRgb = BG_RGB
) {
  let rBase = lerp(baseRgb[0], lerp(baseRgb[0], auraRgb[0], 0.34), angryBlend * 0.72);
  let gBase = lerp(baseRgb[1], lerp(baseRgb[1], auraRgb[1], 0.34), angryBlend * 0.72);
  let bBase = lerp(baseRgb[2], lerp(baseRgb[2], auraRgb[2], 0.38), angryBlend * 0.76);

  if (darkBlend > 0.001) {
    const luma = rBase * 0.3 + gBase * 0.59 + bBase * 0.11;
    rBase = lerp(rBase, luma * 0.86, darkBlend * 0.55);
    gBase = lerp(gBase, luma * 0.89, darkBlend * 0.55);
    bBase = lerp(bBase, Math.min(255, luma * 0.98 + 8), darkBlend * 0.55);
  }

  const mixFog = (c) => [
    Math.round(lerp(c[0], bgRgb[0], fogFactor)),
    Math.round(lerp(c[1], bgRgb[1], fogFactor)),
    Math.round(lerp(c[2], bgRgb[2], fogFactor)),
  ];

  const highlight = mixFog([
    clamp(Math.round(rBase * 1.06 + 16), 0, 255),
    clamp(Math.round(gBase * 1.05 + 14), 0, 255),
    clamp(Math.round(bBase * 1.03 + 10), 0, 255),
  ]);

  const lit = mixFog([
    clamp(Math.round(rBase), 0, 255),
    clamp(Math.round(gBase), 0, 255),
    clamp(Math.round(bBase), 0, 255),
  ]);

  const mid = mixFog([
    clamp(Math.round(rBase * 0.85 - 4), 0, 255),
    clamp(Math.round(gBase * 0.86 - 2), 0, 255),
    clamp(Math.round(bBase * 0.94 + 6), 0, 255),
  ]);

  const shadow = mixFog([
    clamp(Math.round(rBase * 0.67 - 10), 0, 255),
    clamp(Math.round(gBase * 0.7 - 6), 0, 255),
    clamp(Math.round(bBase * 0.84 + 10), 0, 255),
  ]);

  const deepFold = mixFog([
    clamp(Math.round(rBase * 0.5 - 12), 0, 255),
    clamp(Math.round(gBase * 0.55 - 8), 0, 255),
    clamp(Math.round(bBase * 0.72 + 12), 0, 255),
  ]);

  const cavity = mixFog([
    clamp(Math.round(rBase * 0.33 - 10), 0, 255),
    clamp(Math.round(gBase * 0.38 - 6), 0, 255),
    clamp(Math.round(bBase * 0.55 + 14), 0, 255),
  ]);

  return {
    ramp: [deepFold, shadow, mid, lit, highlight],
    cavity,
    darkVoid: mixFog([5, 6, 13]),
    darkShadow: mixFog([26, 30, 52]),
    darkWisp: mixFog([66, 74, 118]),
    mouthOutline: mixFog([46, 20, 44]),
    mouthDeep: mixFog([92, 38, 66]),
    mouthMid: mixFog([158, 72, 102]),
    mouthTongue: mixFog([242, 138, 166]),
    mouthTongueLit: mixFog([255, 174, 196]),
    mouthTeeth: mixFog([252, 253, 255]),
    mouthTeethShade: mixFog([214, 222, 244]),
    blush: mixFog([255, 162, 192]),
    angryMark: mixFog(auraRgb),
    angryMarkLight: mixFog([
      clamp(Math.round(lerp(auraRgb[0], 255, 0.76)), 0, 255),
      clamp(Math.round(lerp(auraRgb[1], 255, 0.76)), 0, 255),
      clamp(Math.round(lerp(auraRgb[2], 255, 0.76)), 0, 255),
    ]),
    angryRim: mixFog([
      clamp(Math.round(lerp(auraRgb[0], 255, 0.25)), 0, 255),
      clamp(Math.round(lerp(auraRgb[1], 255, 0.25)), 0, 255),
      clamp(Math.round(lerp(auraRgb[2], 255, 0.25)), 0, 255),
    ]),
    angryUnderGlow: mixFog([
      clamp(Math.round(auraRgb[0] * 0.68), 0, 255),
      clamp(Math.round(auraRgb[1] * 0.68), 0, 255),
      clamp(Math.round(auraRgb[2] * 0.78), 0, 255),
    ]),
    zzzColor: mixFog([186, 198, 255]),
    sparkColor: mixFog([238, 244, 255]),
  };
}

/**
 * ============================================================================
 * ANIME PIXEL MOUTH SPRITE SHEET (A, I, U, E, O + CLOSED STATES)
 * ============================================================================
 */
const MOUTH_SPRITES = {
  CLOSED: [
    'O.......O',
    '.OOOOOOO.',
  ],
  SMILE_CLOSED: [
    'O.........O',
    '.OO.....OO.',
    '...OOOOO...',
  ],
  HALF_OPEN: [
    '.OOOOOOOOO.',
    'ODDDDDDDDDO',
    '.OPPPPPPPO.',
    '..OOOOOOO..',
  ],
  A: [
    '.OOOOOOOOO.',
    'ODDDDDDDDDO',
    'ODMMMMMMMDO',
    '.OMPPPPPPO.',
    '.OPPLLLPPO.',
    '..OPPPPPO..',
    '...OOOOO...',
  ],
  E: [
    'OOOOOOOOOOO',
    'OOWWWWWWWOO',
    'ODDDDDDDDDO',
    '.OMPPPPPPO.',
    '..OPPLPPO..',
    '...OOOOO...',
  ],
  I: [
    '.OOOOOOOOO.',
    'OOWWWWWWWOO',
    'OOSWWWWWSOO',
    '.OOOOOOOOO.',
  ],
  O: [
    '..OOOOO..',
    '.ODDDDDO.',
    'ODMMMMMDO',
    'ODPPPPPDO',
    '.OPPLPPO.',
    '..OOOOO..',
  ],
  U: [
    '.OOO.',
    'ODDDO',
    'OPPPO',
    'OPLPO',
    '.OOO.',
  ],
  ANGRY_CLOSED: [
    '..OOOOOOO..',
    '.O.....OWO.',
    'O......OWO.',
    '........O..',
  ],
  SLEEPY_CLOSED: [
    '..O.O..',
    'OO...OO',
  ],
  DARK_IDLE: [
    '..OOO..',
    '.OOOOO.',
    'OOOOOOO',
    'OOOOOOO',
    '.OOOOO.',
    '..OOO..',
  ],
};

function charToMouthViseme(ch) {
  if (!ch) return 'CLOSED';
  const upper = ch.toUpperCase();
  if (upper === 'A') return 'A';
  if (upper === 'I' || upper === 'Y') return 'I';
  if (upper === 'U' || upper === 'W') return 'U';
  if (upper === 'E') return 'E';
  if (upper === 'O') return 'O';
  if ('LNRSTZDHJCKGQ'.includes(upper)) return 'HALF_OPEN';
  return 'CLOSED';
}

/**
 * ============================================================================
 * CARTOON TYPOGRAPHIC & PHASE SOUND ENGINE
 * ============================================================================
 */
function createCartoonSoundEngine() {
  let audioCtx = null;

  const ensureContext = () => {
    try {
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  };

  const playTone = (
    enabled,
    { type = 'square', startFreq, endFreq, duration, volume = 0.05, filterFreq = 0 }
  ) => {
    if (!enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      if (filterFreq > 0) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.Q.setValueAtTime(2.0, now);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch {
      // Ignore audio autoplay block
    }
  };

  return {
    unlock() {
      ensureContext();
    },
    playTypographicKey(enabled, ch = 'a', charIndex = 0, emotion = 'happy') {
      if (!enabled || !ch || ch === ' ') return;
      const upper = ch.toUpperCase();
      const vowelPitch = { A: 520, I: 690, U: 410, E: 600, O: 455 };
      const vowelFormant = { A: 1200, I: 2200, U: 780, E: 1800, O: 920 };

      const isPunct = ch === '!' || ch === '?' || ch === '.';
      const pentatonic = [470, 525, 590, 650, 560];
      let baseF = vowelPitch[upper] || pentatonic[charIndex % pentatonic.length];
      let oscType = vowelPitch[upper] ? 'triangle' : 'square';
      let dur = vowelPitch[upper] ? 0.056 : 0.036;
      let vol = vowelPitch[upper] ? 0.032 : 0.02;

      if (ch === '!') {
        baseF = 780;
        oscType = 'square';
        dur = 0.07;
        vol = 0.032;
      } else if (ch === '?') {
        baseF = 540;
        oscType = 'triangle';
        dur = 0.085;
        vol = 0.03;
      } else if (ch === '.') {
        baseF = 340;
        oscType = 'sine';
        dur = 0.038;
        vol = 0.018;
      }

      if (emotion === 'angry') {
        baseF *= 0.74;
        oscType = 'sawtooth';
        dur = 0.062;
        vol = 0.03;
      } else if (emotion === 'dark') {
        baseF *= 0.56;
        oscType = 'triangle';
        dur = 0.088;
        vol = 0.035;
      } else if (emotion === 'sleepy') {
        baseF *= 0.68;
        oscType = 'sine';
        dur = 0.085;
        vol = 0.028;
      }

      const endF = ch === '?' ? baseF * 1.32 : isPunct ? baseF * 0.82 : baseF * 0.94;
      playTone(enabled, {
        type: oscType,
        startFreq: baseF,
        endFreq: endF,
        duration: dur,
        volume: vol,
        filterFreq: vowelFormant[upper] || 0,
      });
    },
    playVowelSample(enabled, vowel, emotion = 'happy') {
      const pitchMap = { A: 480, I: 650, U: 390, E: 575, O: 435 };
      const formantMap = { A: 1120, I: 2300, U: 740, E: 1850, O: 880 };
      const mult =
        emotion === 'angry'
          ? 0.78
          : emotion === 'dark'
            ? 0.58
            : emotion === 'sleepy'
              ? 0.72
              : 1.0;
      playTone(enabled, {
        type: emotion === 'angry' ? 'sawtooth' : 'triangle',
        startFreq: (pitchMap[vowel] || 500) * mult,
        endFreq: (pitchMap[vowel] || 500) * mult * 1.08,
        duration: 0.19,
        volume: 0.055,
        filterFreq: formantMap[vowel] || 1200,
      });
    },
    playBubblePop(enabled) {
      playTone(enabled, {
        type: 'triangle',
        startFreq: 320,
        endFreq: 740,
        duration: 0.095,
        volume: 0.048,
      });
    },
    playGhostPhase(enabled, isReappear = false) {
      if (!enabled) return;
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const duration = isReappear ? 0.26 : 0.22;
        const bufferSize = Math.floor(ctx.sampleRate * duration);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = isReappear
            ? Math.sin((i / bufferSize) * Math.PI)
            : Math.pow(1 - i / bufferSize, 1.5);
          output[i] = (Math.random() * 2 - 1) * env;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.6, now);
        filter.frequency.setValueAtTime(isReappear ? 520 : 1100, now);
        filter.frequency.exponentialRampToValueAtTime(isReappear ? 1180 : 340, now + duration);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(isReappear ? 0.055 : 0.048, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + duration + 0.02);

        playTone(true, {
          type: 'sine',
          startFreq: isReappear ? 360 : 540,
          endFreq: isReappear ? 640 : 280,
          duration: 0.16,
          volume: 0.026,
        });
      } catch {
        // Ignore audio errors
      }
    },
    playJellyBounce(enabled, intensity = 1) {
      playTone(enabled, {
        type: 'sine',
        startFreq: 270 * intensity,
        endFreq: 520 * intensity,
        duration: 0.125,
        volume: 0.042,
      });
    },
    playSpoofLunge(enabled) {
      if (!enabled) return;
      playTone(true, {
        type: 'triangle',
        startFreq: 210,
        endFreq: 760,
        duration: 0.17,
        volume: 0.06,
      });
      window.setTimeout(() => {
        playTone(true, {
          type: 'square',
          startFreq: 760,
          endFreq: 490,
          duration: 0.15,
          volume: 0.045,
        });
      }, 135);
    },
  };
}

/**
 * ============================================================================
 * PIXEL SPEECH BUBBLE GEOMETRY MASK
 * ============================================================================
 */
function buildBubbleVariantMask(tailSide) {
  const fill = new Uint8Array(BUBBLE_W * BUBBLE_H);
  const border = new Uint8Array(BUBBLE_W * BUBBLE_H);

  const x0 = 4;
  const x1 = 107;
  const y0 = 3;
  const y1 = 37;

  for (let y = y0; y <= y1; y++) {
    let inset = 0;
    if (y === y0 || y === y1) inset = 3;
    else if (y === y0 + 1 || y === y1 - 1) inset = 2;
    else if (y === y0 + 2 || y === y1 - 2) inset = 1;

    for (let x = x0 + inset; x <= x1 - inset; x++) {
      fill[y * BUBBLE_W + x] = 1;
    }
  }

  const leftTailRows = [
    [38, 21, 31],
    [39, 21, 30],
    [40, 20, 28],
    [41, 20, 27],
    [42, 19, 25],
    [43, 19, 24],
    [44, 18, 22],
    [45, 18, 20],
    [46, 18, 18],
  ];

  for (let i = 0; i < leftTailRows.length; i++) {
    const [ty, rawStart, rawEnd] = leftTailRows[i];
    const txStart = tailSide === 'right' ? BUBBLE_W - 1 - rawEnd : rawStart;
    const txEnd = tailSide === 'right' ? BUBBLE_W - 1 - rawStart : rawEnd;
    for (let x = txStart; x <= txEnd; x++) {
      fill[ty * BUBBLE_W + x] = 1;
    }
  }

  for (let y = 1; y < BUBBLE_H - 1; y++) {
    for (let x = 1; x < BUBBLE_W - 1; x++) {
      const idx = y * BUBBLE_W + x;
      if (fill[idx]) continue;
      if (
        fill[idx - 1] ||
        fill[idx + 1] ||
        fill[idx - BUBBLE_W] ||
        fill[idx + BUBBLE_W]
      ) {
        border[idx] = 1;
      }
    }
  }

  return { fill, border };
}

const RETRO_BUBBLE_MASKS = {
  left: buildBubbleVariantMask('left'),
  right: buildBubbleVariantMask('right'),
  x0: 4,
  x1: 107,
  y0: 3,
  y1: 37,
  tipLeftRatioX: 18.5 / BUBBLE_W,
  tipRightRatioX: (BUBBLE_W - 1 - 18.5) / BUBBLE_W,
};

/**
 * ============================================================================
 * STUDIO SIDEBAR UI PRIMITIVES (Matching Screenshot Aesthetic)
 * ============================================================================
 */

/**
 * StudioTickSlider: Kartu slider gelap dengan track terisi, garis tick vertikal,
 * label kiri, dan angka kanan yang dapat digeser langsung via pointer/sentuh.
 */
function StudioTickSlider({
  label,
  value,
  min,
  max,
  step = 0.05,
  onChange,
  tickCount = 9,
}) {
  const trackRef = useRef(null);

  const commitClientX = useCallback(
    (clientX) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const raw = min + ratio * (max - min);
      const snapped = Math.round(raw / step) * step;
      const decimals = step < 0.05 ? 2 : step < 1 ? 2 : 0;
      const cleanVal = Number(clamp(snapped, min, max).toFixed(decimals));
      onChange(cleanVal);
    },
    [min, max, step, onChange]
  );

  const handlePointerDown = (e) => {
    e.preventDefault();
    if (e.currentTarget.setPointerCapture) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    commitClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (e.pressure === 0 && e.pointerType !== 'mouse') return;
    commitClientX(e.clientX);
  };

  const pct = clamp(((value - min) / Math.max(0.0001, max - min)) * 100, 0, 100);
  const displayVal = Number.isInteger(value)
    ? String(value)
    : Number(value.toFixed(2)).toString();

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          onChange(Number(clamp(value - step, min, max).toFixed(2)));
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          onChange(Number(clamp(value + step, min, max).toFixed(2)));
        }
      }}
      className="relative h-10 rounded-xl bg-[#1b1b22] border border-white/[0.06] hover:border-white/[0.12] overflow-hidden cursor-ew-resize select-none flex items-center justify-between px-3.5 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
    >
      {/* Filled Progress Region */}
      <div
        className="absolute inset-y-0 left-0 bg-[#282832] transition-[width] duration-75"
        style={{ width: `${pct}%` }}
      />

      {/* Evenly Spaced Vertical Ticks */}
      <div
        aria-hidden="true"
        className="absolute inset-x-3 inset-y-0 flex items-center justify-between pointer-events-none"
      >
        {Array.from({ length: tickCount }).map((_, idx) => (
          <span key={idx} className="w-px h-2.5 bg-white/[0.12]" />
        ))}
      </div>

      {/* Vertical Thumb Handle Pill */}
      <div
        aria-hidden="true"
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[3px] h-4 rounded-full bg-white/70 pointer-events-none transition-[left] duration-75"
        style={{ left: `clamp(6px, ${pct}%, calc(100% - 6px))` }}
      />

      {/* Label & Numeric Value */}
      <span className="relative z-10 text-[12.5px] font-medium text-[#9898a6] tracking-tight pointer-events-none">
        {label}
      </span>
      <span className="relative z-10 text-[12.5px] font-semibold text-white tabular-nums pointer-events-none">
        {displayVal}
      </span>
    </div>
  );
}

/**
 * StudioDropdownCard: Kartu pilihan gaya studio (Label kiri, nilai + chevron kanan).
 */
function StudioDropdownCard({ label, value, options, onChange }) {
  return (
    <label className="relative h-10 rounded-xl bg-[#1b1b22] border border-white/[0.06] hover:border-white/[0.12] px-3.5 flex items-center justify-between cursor-pointer select-none transition-colors">
      <span className="text-[12.5px] font-medium text-[#9898a6] tracking-tight">
        {label}
      </span>
      <div className="relative flex items-center gap-1.5">
        <span className="text-[12.5px] font-semibold text-white">
          {options.find((o) => o.id === value)?.label || value}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[#9898a6]" />
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer bg-[#1b1b22] text-white"
        >
          {options.map((opt) => (
            <option key={opt.id} value={opt.id} className="bg-[#1b1b22] text-white">
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </label>
  );
}

/**
 * StudioToggleCard: Kartu sakelar studio (Label kiri, pill toggle kanan).
 */
function StudioToggleCard({ label, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="h-10 rounded-xl bg-[#1b1b22] border border-white/[0.06] hover:border-white/[0.12] px-3.5 flex items-center justify-between cursor-pointer select-none transition-colors text-left"
    >
      <span className="text-[12.5px] font-medium text-[#9898a6] tracking-tight">
        {label}
      </span>
      <span
        className={`relative inline-flex items-center w-9 h-5 rounded-full transition-colors duration-150 ${
          checked ? 'bg-[#e4e4e7]' : 'bg-[#2c2c36]'
        }`}
      >
        <span
          className={`inline-block w-3.5 h-3.5 rounded-full transition-transform duration-150 ${
            checked ? 'translate-x-[18px] bg-[#141419]' : 'translate-x-[3px] bg-[#9898a6]'
          }`}
        />
      </span>
    </button>
  );
}

/**
 * StudioColorPaletteCard: Kartu warna seperti screenshot ("Colors" + tombol - / + & swatch kotak membulat).
 */
function StudioColorPaletteCard({
  label = 'Colors',
  palette,
  selectedColor,
  onSelectColor,
  onAddColor,
  onRemoveColor,
}) {
  const colorPickerRef = useRef(null);

  return (
    <div className="rounded-xl bg-[#1b1b22] border border-white/[0.06] p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-[#9898a6] tracking-tight">
          {label}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRemoveColor}
            disabled={palette.length <= 1}
            aria-label="Remove active color"
            className="p-1 rounded-md text-[#9898a6] hover:text-white hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => colorPickerRef.current && colorPickerRef.current.click()}
            aria-label="Add custom color"
            className="p-1 rounded-md text-[#9898a6] hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <input
            ref={colorPickerRef}
            type="color"
            value={selectedColor}
            onChange={(e) => onAddColor(e.target.value.toUpperCase())}
            className="sr-only"
          />
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {palette.map((hex, idx) => {
          const isSelected = hex.toLowerCase() === selectedColor.toLowerCase();
          return (
            <button
              key={`${hex}-${idx}`}
              type="button"
              onClick={() => onSelectColor(hex)}
              aria-label={`Select color ${hex}`}
              aria-pressed={isSelected}
              className={`h-9 rounded-lg cursor-pointer transition-all duration-150 ${
                isSelected
                  ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1b1b22] scale-[1.03]'
                  : 'opacity-90 hover:opacity-100 hover:scale-[1.02] ring-1 ring-white/10'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * StudioCompactSwatchCard: Kartu swatch warna 1-baris dengan tombol custom color picker (+).
 */
function StudioCompactSwatchCard({ label, presets, value, onChange }) {
  const pickerRef = useRef(null);
  const currentHex = value && value !== 'auto' ? value : '#CBD5E1';

  return (
    <div className="rounded-xl bg-[#1b1b22] border border-white/[0.06] px-3 py-2.5 flex items-center justify-between gap-2">
      <span className="text-[12.5px] font-medium text-[#9898a6] tracking-tight shrink-0">
        {label}
      </span>

      <div className="flex items-center gap-1.5">
        {presets.map((preset) => {
          const isSelected = preset.id.toLowerCase() === String(value).toLowerCase();
          const isAuto = preset.id === 'auto';
          return (
            <button
              key={preset.id}
              type="button"
              title={preset.label}
              aria-label={`${label}: ${preset.label}`}
              aria-pressed={isSelected}
              onClick={() => onChange(preset.id)}
              className={`w-6 h-6 rounded-md cursor-pointer transition-all flex items-center justify-center text-[9px] font-bold ${
                isSelected
                  ? 'ring-2 ring-white ring-offset-1 ring-offset-[#1b1b22] scale-105'
                  : 'opacity-85 hover:opacity-100 ring-1 ring-white/15'
              } ${isAuto ? 'bg-[#2a2a36] text-[#d4d4d8]' : ''}`}
              style={isAuto ? undefined : { backgroundColor: preset.id }}
            >
              {isAuto ? 'A' : ''}
            </button>
          );
        })}

        <button
          type="button"
          title={`Custom ${label}`}
          aria-label={`Custom ${label}`}
          onClick={() => pickerRef.current && pickerRef.current.click()}
          className="w-6 h-6 rounded-md bg-[#252530] hover:bg-[#323240] text-[#d4d4d8] hover:text-white border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
        >
          <Plus className="w-3 h-3" />
        </button>
        <input
          ref={pickerRef}
          type="color"
          value={currentHex}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="sr-only"
        />
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * ATOMS: RETRO SPEECH BUBBLE & PIXEL CANVAS LAYERS
 * ============================================================================
 */
function RetroCloudBubbleAtom({
  bubble,
  bubbleWrapRef,
  soundEngine,
  soundEnabled,
  onTypingViseme,
}) {
  const [visibleCount, setVisibleCount] = useState(0);
  const bubbleCanvasRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  const onTypingVisemeRef = useRef(onTypingViseme);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    onTypingVisemeRef.current = onTypingViseme;
  }, [onTypingViseme]);

  useEffect(() => {
    if (!bubble) {
      setVisibleCount(0);
      if (onTypingVisemeRef.current) onTypingVisemeRef.current('CLOSED', 0);
      return;
    }

    setVisibleCount(0);
    soundEngine.playBubblePop(soundEnabledRef.current);

    let index = 0;
    let timerId = null;
    let closeTimerId = null;

    const tick = () => {
      index += 1;
      setVisibleCount(index);
      const ch = bubble.text[index - 1];

      if (closeTimerId) {
        window.clearTimeout(closeTimerId);
        closeTimerId = null;
      }

      if (ch && ch !== ' ') {
        const viseme = charToMouthViseme(ch);
        const isVowel =
          viseme === 'A' ||
          viseme === 'I' ||
          viseme === 'U' ||
          viseme === 'E' ||
          viseme === 'O';
        if (onTypingVisemeRef.current) {
          onTypingVisemeRef.current(
            viseme,
            isVowel ? 1.0 : viseme === 'HALF_OPEN' ? 0.55 : 0.0
          );
        }
        soundEngine.playTypographicKey(soundEnabledRef.current, ch, index, bubble.emotion);
      } else if (onTypingVisemeRef.current) {
        onTypingVisemeRef.current('CLOSED', 0);
      }

      if (index < bubble.text.length) {
        const isPause = ch === '.' || ch === '!' || ch === '?' || ch === ',';
        const isSpace = ch === ' ';
        const delay = isPause ? 145 : isSpace ? 72 : 48 + (index % 3) * 10;

        if (isPause || isSpace) {
          closeTimerId = window.setTimeout(() => {
            if (onTypingVisemeRef.current) onTypingVisemeRef.current('CLOSED', 0);
          }, 55);
        }

        timerId = window.setTimeout(tick, delay);
      } else {
        closeTimerId = window.setTimeout(() => {
          if (onTypingVisemeRef.current) onTypingVisemeRef.current('CLOSED', 0);
        }, 90);
      }
    };

    timerId = window.setTimeout(tick, 90);
    return () => {
      if (timerId) window.clearTimeout(timerId);
      if (closeTimerId) window.clearTimeout(closeTimerId);
      if (onTypingVisemeRef.current) onTypingVisemeRef.current('CLOSED', 0);
    };
  }, [bubble, soundEngine]);

  useEffect(() => {
    if (!bubble) return;
    const canvas = bubbleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const tailSide = bubble.tailSide === 'right' ? 'right' : 'left';
    const { fill, border } = RETRO_BUBBLE_MASKS[tailSide];
    const { x0, x1 } = RETRO_BUBBLE_MASKS;
    const imageData = ctx.createImageData(BUBBLE_W, BUBBLE_H);
    const data = imageData.data;
    const isAngry = bubble.emotion === 'angry';
    const isDark = bubble.emotion === 'dark';
    const isSpoof = bubble.variant === 'spoof';
    const auraRgb = hexToRgb(bubble.auraColor || '#38BDF8');

    const BORDER_RGB = isAngry
      ? [
          Math.round(auraRgb[0] * 0.22),
          Math.round(auraRgb[1] * 0.22),
          Math.round(auraRgb[2] * 0.32),
        ]
      : isDark
        ? [6, 7, 15]
        : [12, 15, 28];
    const SHADOW_RGB = [9, 12, 24];
    const TONE_RAMP = isAngry
      ? [
          [
            Math.round(lerp(auraRgb[0], 255, 0.9)),
            Math.round(lerp(auraRgb[1], 255, 0.9)),
            Math.round(lerp(auraRgb[2], 255, 0.9)),
          ],
          [
            Math.round(lerp(auraRgb[0], 255, 0.68)),
            Math.round(lerp(auraRgb[1], 255, 0.68)),
            Math.round(lerp(auraRgb[2], 255, 0.68)),
          ],
          [
            Math.round(lerp(auraRgb[0], 255, 0.42)),
            Math.round(lerp(auraRgb[1], 255, 0.42)),
            Math.round(lerp(auraRgb[2], 255, 0.42)),
          ],
          [
            Math.round(lerp(auraRgb[0], 255, 0.2)),
            Math.round(lerp(auraRgb[1], 255, 0.2)),
            Math.round(lerp(auraRgb[2], 255, 0.2)),
          ],
        ]
      : isDark
        ? [
            [42, 46, 74],
            [30, 34, 58],
            [20, 23, 42],
            [12, 14, 28],
          ]
        : [
            [255, 255, 255],
            [226, 231, 255],
            [194, 203, 252],
            [166, 177, 242],
          ];

    let rafId = null;
    const startMs = performance.now();

    const drawBubbleFrame = (now) => {
      rafId = requestAnimationFrame(drawBubbleFrame);
      const t = (now - startMs) / 1000;
      const speed = isSpoof || isAngry ? 4.8 : 2.9;

      data.fill(0);

      for (let y = 0; y < BUBBLE_H; y++) {
        const bayerRow = BAYER_2X2[y & 1];
        for (let x = 0; x < BUBBLE_W; x++) {
          const idx = y * BUBBLE_W + x;
          const pIdx = idx * 4;
          const bayer = bayerRow[x & 1];

          if (border[idx]) {
            data[pIdx] = BORDER_RGB[0];
            data[pIdx + 1] = BORDER_RGB[1];
            data[pIdx + 2] = BORDER_RGB[2];
            data[pIdx + 3] = 255;
            continue;
          }

          if (fill[idx]) {
            const edgeDist = Math.min(x - x0, x1 - x);
            const cornerLift = Math.max(0, 6 - edgeDist) * 0.78;
            const ditherWave =
              Math.sin(x * 0.16 - t * speed) * 1.65 +
              Math.cos(x * 0.09 + t * (speed * 0.62)) * 0.9;

            const shadeStart = 28.8 - cornerLift + ditherWave;
            const rawShade = (y - shadeStart) / 10.2;
            const shade = clamp(rawShade, 0, 0.999);

            const scaled = shade * (TONE_RAMP.length - 1);
            const baseBand = Math.floor(scaled);
            const frac = scaled - baseBand;
            const band =
              frac > 0.18 + bayer * 0.64
                ? Math.min(TONE_RAMP.length - 1, baseBand + 1)
                : baseBand;

            const c = TONE_RAMP[band];
            data[pIdx] = c[0];
            data[pIdx + 1] = c[1];
            data[pIdx + 2] = c[2];
            data[pIdx + 3] = 255;
            continue;
          }

          if (x >= 2 && y >= 2) {
            const srcIdx = (y - 2) * BUBBLE_W + (x - 2);
            if ((fill[srcIdx] || border[srcIdx]) && bayer > 0.45) {
              data[pIdx] = SHADOW_RGB[0];
              data[pIdx + 1] = SHADOW_RGB[1];
              data[pIdx + 2] = SHADOW_RGB[2];
              data[pIdx + 3] = 115;
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    };

    rafId = requestAnimationFrame(drawBubbleFrame);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [bubble]);

  if (!bubble) {
    return (
      <div
        ref={bubbleWrapRef}
        className="pointer-events-none fixed top-0 left-0 z-30 opacity-0"
      />
    );
  }

  const isSpoof = bubble.variant === 'spoof';
  const isAngry = bubble.emotion === 'angry';
  const isDark = bubble.emotion === 'dark';
  const tailSide = bubble.tailSide === 'right' ? 'right' : 'left';
  const tipOriginX =
    tailSide === 'right'
      ? RETRO_BUBBLE_MASKS.tipRightRatioX * 100
      : RETRO_BUBBLE_MASKS.tipLeftRatioX * 100;
  const typedText = bubble.text.slice(0, visibleCount);
  const isTyping = visibleCount < bubble.text.length;

  return (
    <div
      ref={bubbleWrapRef}
      className="pointer-events-none fixed top-0 left-0 z-30 will-change-transform select-none"
      style={{
        transform: 'translate3d(-999px, -999px, 0)',
        transformOrigin: `${tipOriginX.toFixed(1)}% 100%`,
      }}
    >
      <div
        className="retro-bubble-pop"
        style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}
      >
        <div className="retro-bubble-float relative w-[212px] h-[95px] sm:w-[236px] sm:h-[105px] flex items-center justify-center">
          <canvas
            ref={bubbleCanvasRef}
            width={BUBBLE_W}
            height={BUBBLE_H}
            aria-hidden="true"
            className="absolute inset-0 w-full h-full"
            style={{ imageRendering: 'pixelated' }}
          />

          <p
            className={`relative z-10 px-5 pt-1 pb-4 font-mono text-center leading-tight tracking-tight break-words max-w-[92%] ${
              isAngry
                ? 'text-[12px] sm:text-[13px] font-black text-[#082247]'
                : isDark
                  ? 'text-[11px] sm:text-[12px] font-bold text-[#dce3ff]'
                  : isSpoof
                    ? 'text-[12px] sm:text-[13px] font-black text-[#121629]'
                    : 'text-[11px] sm:text-[12px] font-bold text-[#1a2038]'
            }`}
          >
            {typedText.split('').map((char, idx) => {
              const isShakyChar = isAngry || isSpoof || char === '!' || char === '?';
              return (
                <span
                  key={`${bubble.id}-${idx}`}
                  className={`inline-block ${
                    isShakyChar ? 'retro-kinetic-char-intense' : 'retro-kinetic-char'
                  }`}
                  style={{
                    animationDelay: `${Math.min(idx * 10, 90)}ms`,
                  }}
                >
                  {char === ' ' ? '\u00A0' : char}
                </span>
              );
            })}
            {isTyping && (
              <span
                className={`inline-block w-[6px] h-[11px] ml-0.5 align-middle animate-pulse ${
                  isDark ? 'bg-[#dce3ff]' : 'bg-[#1a2038]'
                }`}
                aria-hidden="true"
              />
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

function RetroPixelCanvasAtom({
  wrapperRef,
  canvasRef,
  fxCanvasRef,
  blurCanvasRef,
  eyeGlowCanvasRef,
}) {
  const spriteBoxClass =
    'pointer-events-none fixed top-0 left-0 w-[216px] h-[216px] sm:w-[248px] sm:h-[248px] -ml-[108px] -mt-[108px] sm:-ml-[124px] sm:-mt-[124px] will-change-transform select-none';

  return (
    <>
      <canvas
        ref={fxCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[15] w-full h-full"
        style={{ filter: 'blur(1px)' }}
      />

      <canvas
        ref={blurCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[18] w-full h-full"
        style={{ filter: 'blur(7.5px)' }}
      />

      <div
        ref={wrapperRef}
        role="img"
        aria-label="Cute cartoon retro pixel ghost"
        className={`${spriteBoxClass} z-20`}
      >
        <canvas
          ref={canvasRef}
          width={GRID_SIZE}
          height={GRID_SIZE}
          className="w-full h-full"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>

      <canvas
        ref={eyeGlowCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[26] w-full h-full"
      />
    </>
  );
}

/**
 * ============================================================================
 * ORGANISM: RetroGhostOrganism (Driven by live configRef at 60fps)
 * ============================================================================
 */
function RetroGhostOrganism({
  config,
  manualVowel,
  audioAnalyserRef,
  externalCmdRef,
  onLiveVisemeReport,
  onConfigPatch,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const blurCanvasRef = useRef(null);
  const eyeGlowCanvasRef = useRef(null);
  const bubbleWrapRef = useRef(null);

  const configRef = useRef(config);
  const manualVowelRef = useRef(manualVowel);
  const soundEngineRef = useRef(createCartoonSoundEngine());

  const typingVisemeRef = useRef({ key: 'CLOSED', energy: 0 });
  const [activeBubble, setActiveBubble] = useState(null);
  const activeBubbleMetaRef = useRef(null);

  useEffect(() => {
    configRef.current = config;
    if (config.decoyEnabled && activeBubbleMetaRef.current?.variant !== 'custom') {
      activeBubbleMetaRef.current = null;
      setActiveBubble(null);
    }
  }, [config]);

  useEffect(() => {
    manualVowelRef.current = manualVowel;
    if (manualVowel) {
      const effectiveEmo =
        configRef.current.emotion === 'auto' ? 'happy' : configRef.current.emotion;
      soundEngineRef.current.playVowelSample(
        configRef.current.soundEnabled,
        manualVowel,
        effectiveEmo
      );
    }
  }, [manualVowel]);

  const handleTypingViseme = useCallback((key, energy) => {
    typingVisemeRef.current.key = key;
    typingVisemeRef.current.energy = energy;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    const fxCanvas = fxCanvasRef.current;
    const blurCanvas = blurCanvasRef.current;
    const eyeGlowCanvas = eyeGlowCanvasRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;
    const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;
    const blurCtx = blurCanvas ? blurCanvas.getContext('2d', { alpha: true }) : null;
    const eyeGlowCtx = eyeGlowCanvas ? eyeGlowCanvas.getContext('2d', { alpha: true }) : null;

    const FX_PIXEL_RATIO = 1;
    const BLUR_PIXEL_RATIO = 1;

    const resizeOverlays = () => {
      if (typeof window === 'undefined') return;
      if (fxCanvas) {
        fxCanvas.width = Math.max(1, Math.ceil(window.innerWidth / FX_PIXEL_RATIO));
        fxCanvas.height = Math.max(1, Math.ceil(window.innerHeight / FX_PIXEL_RATIO));
      }
      if (blurCanvas) {
        blurCanvas.width = Math.max(1, Math.ceil(window.innerWidth / BLUR_PIXEL_RATIO));
        blurCanvas.height = Math.max(1, Math.ceil(window.innerHeight / BLUR_PIXEL_RATIO));
      }
      if (eyeGlowCanvas) {
        eyeGlowCanvas.width = Math.max(1, Math.ceil(window.innerWidth));
        eyeGlowCanvas.height = Math.max(1, Math.ceil(window.innerHeight));
      }
    };
    resizeOverlays();

    const historyBuffers = Array.from({ length: HISTORY_FRAMES }, () => {
      const c = document.createElement('canvas');
      c.width = GRID_SIZE;
      c.height = GRID_SIZE;
      return {
        canvas: c,
        ctx: c.getContext('2d'),
        x: 0,
        y: 0,
        rot: 0,
        sx: 1,
        sy: 1,
        speed: 0,
        valid: false,
      };
    });
    let historyHead = 0;

    const blueTintCanvas = document.createElement('canvas');
    blueTintCanvas.width = GRID_SIZE;
    blueTintCanvas.height = GRID_SIZE;
    const blueTintCtx = blueTintCanvas.getContext('2d');

    const soundEngine = soundEngineRef.current;
    const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
    const data = imageData.data;
    const currentRgb = [...hexToRgb(configRef.current.color)];

    const initW = typeof window !== 'undefined' ? window.innerWidth : 900;
    const initH = typeof window !== 'undefined' ? window.innerHeight : 640;

    const dynX = new SecondOrderDynamics(1.95, 0.65, 0.0, initW * 0.44);
    const dynY = new SecondOrderDynamics(1.95, 0.65, 0.0, initH * 0.46);
    const dynZ = new SecondOrderDynamics(1.9, 0.65, 0.0, 0.0);
    const dynSquash = new SecondOrderDynamics(3.1, 0.62, 0.0, 0.0);
    const dynSpine = new SecondOrderDynamics(2.6, 0.66, 0.0, 0.0);

    const dynClothMidX = new SecondOrderDynamics(2.4, 0.58, 0.0, 0.0);
    const dynClothTailX = new SecondOrderDynamics(1.85, 0.54, 0.0, 0.0);
    const dynClothTailY = new SecondOrderDynamics(2.15, 0.6, 0.0, 0.0);

    const dynArmReachL = new SecondOrderDynamics(2.0, 0.72, 0.0, 0.0);
    const dynArmReachR = new SecondOrderDynamics(2.0, 0.72, 0.0, 0.0);
    const dynArmLiftL = new SecondOrderDynamics(2.15, 0.72, 0.0, 0.0);
    const dynArmLiftR = new SecondOrderDynamics(2.15, 0.72, 0.0, 0.0);
    const dynArmHipL = new SecondOrderDynamics(2.1, 0.74, 0.0, 0.0);
    const dynArmHipR = new SecondOrderDynamics(2.1, 0.74, 0.0, 0.0);

    let freqData = null;

    const autoEmotionPool = ['happy', 'wink', 'angry', 'sleepy', 'dark'];
    const gazeSequence = [
      { yaw: 0.0, pitch: 0.0, hold: 1.8 },
      { yaw: -0.82, pitch: -0.05, hold: 1.9 },
      { yaw: 0.0, pitch: 0.04, hold: 1.3 },
      { yaw: 0.9, pitch: 0.06, hold: 2.0 },
      { yaw: 0.0, pitch: 0.0, hold: 1.4 },
      { yaw: -0.65, pitch: 0.08, hold: 1.7 },
    ];

    const state = {
      goalX: initW * 0.44,
      goalY: initH * 0.46,
      goalZ: 0.0,
      pendingX: initW * 0.44,
      pendingY: initH * 0.46,
      pendingZ: 0.0,

      smoothVelX: 0,
      smoothVelY: 0,
      clothPhase: 0,
      clothFlutterPhase: 0,
      clothEnergy: 0,

      pointerX: initW * 0.44,
      pointerY: initH * 0.46,
      pointerActive: false,
      lastPointerMoveTime: -10,
      lastPointerPhaseSfx: -10,
      decoyWasVanished: false,

      roamMode: 'idle',
      roamTimer: 2.0,

      vanishAmount: 0.0,
      targetVanish: 0.0,
      vanishDirX: 1.0,
      vanishDirY: 0.0,
      warpFromX: initW * 0.44,
      warpFromY: initH * 0.46,
      warpFromZ: 0.0,
      warpElapsed: 0,
      warpDuration: 0.34,
      breadcrumbTimer: 0,
      lastPosX: initW * 0.44,
      lastPosY: initH * 0.46,

      autoEmotion: 'happy',
      autoEmotionTimer: 6.5,
      angryBlend: 0,
      darkBlend: 0,

      bubbleTimer: 0,
      lastMsgIdx: -1,

      gazeIndex: 0,
      gazeTimer: 1.2,
      targetGazeYaw: 0,
      targetGazePitch: 0,
      currentGazeYaw: 0,
      currentGazePitch: 0,

      blinkCooldown: 2.0,
      blinkPhase: -1,
      pendingDoubleBlink: false,

      poseChangeCooldown: 6.5,

      smoothFace: {
        faceCenterX: 64,
        faceCenterY: 42,
        gazeYaw: 0,
        gazePitch: 0,
        blinkScaleY: 1,
        faceOpacity: 1,
        emotion: 'happy',
      },

      lastReportTime: 0,
    };

    const mistParticles = [];
    const breadcrumbNodes = [];
    const angryUpdraftParticles = [];
    let angrySpawnCooldown = 0;
    let fxHadPixels = false;
    let blurHadPixels = false;
    let eyeGlowHadPixels = false;
    let bubbleCounter = 0;

    const getEffectiveEmotion = () => {
      const emo = configRef.current.emotion;
      return emo === 'auto' ? state.autoEmotion : emo;
    };

    const spawnEtherealWake = (
      originX,
      originY,
      dirX,
      dirY,
      depthScale = 1,
      mode = 'trail'
    ) => {
      const mistMult = configRef.current.mistDensity;
      if (!fxCtx || mistMult <= 0.02) return;
      const mag = Math.hypot(dirX, dirY) || 1;
      const nx = dirX / mag;
      const ny = dirY / mag;
      const px = -ny;
      const py = nx;
      const s = clamp(depthScale, 0.48, 1.65);
      const baseAngle = Math.atan2(ny, nx);

      if (mode === 'trail' || mode === 'vanish-out' || mode === 'reappear') {
        breadcrumbNodes.push({
          x: originX + (Math.random() - 0.5) * 8 * s,
          y: originY + (Math.random() - 0.5) * 8 * s,
          radius: (mode === 'trail' ? 24 : 32) * s * lerp(0.7, 1.25, mistMult * 0.5),
          age: 0,
          life: mode === 'trail' ? 0.62 : 0.58,
          phase: Math.random() * Math.PI * 2,
        });
        if (breadcrumbNodes.length > 44) breadcrumbNodes.shift();
      }

      const rawWisp =
        mode === 'vanish-out'
          ? 8
          : mode === 'reappear'
            ? 7
            : mode === 'spoof'
              ? 7
              : 3;
      const wispCount = Math.max(1, Math.round(rawWisp * mistMult));

      for (let i = 0; i < wispCount; i++) {
        const lateral = (Math.random() - 0.5) * (mode === 'trail' ? 28 : 44) * s;
        const backOffset = (Math.random() * 14 + 2) * s;
        const driftAngle =
          mode === 'reappear'
            ? (i / wispCount) * Math.PI * 2 + Math.random() * 0.45
            : baseAngle + Math.PI + (Math.random() - 0.5) * 1.1;

        const driftSpeed =
          mode === 'trail'
            ? (14 + Math.random() * 34) * s
            : mode === 'reappear'
              ? (28 + Math.random() * 48) * s
              : (36 + Math.random() * 68) * s;

        const baseRadius =
          (mode === 'trail' ? 20 + Math.random() * 16 : 26 + Math.random() * 20) * s;

        const lobes = [
          { ox: 0, oy: 0, rScale: 1.0, lightBias: 0.65 },
          {
            ox: (Math.random() - 0.5) * baseRadius * 0.85,
            oy: -baseRadius * (0.18 + Math.random() * 0.25),
            rScale: 0.72 + Math.random() * 0.22,
            lightBias: 0.9,
          },
          {
            ox: (Math.random() - 0.5) * baseRadius * 0.95,
            oy: baseRadius * (0.14 + Math.random() * 0.24),
            rScale: 0.78 + Math.random() * 0.22,
            lightBias: 0.35,
          },
        ];

        mistParticles.push({
          kind: 'cloud',
          x: originX - nx * backOffset + px * lateral,
          y: originY - ny * backOffset + py * lateral,
          vx: Math.cos(driftAngle) * driftSpeed,
          vy: Math.sin(driftAngle) * driftSpeed - 10 * s,
          angle: baseAngle + (Math.random() - 0.5) * 0.45,
          spin: (Math.random() - 0.5) * 0.9,
          radius: baseRadius,
          stretch: mode === 'trail' ? 1.28 + Math.random() * 0.25 : 1.12 + Math.random() * 0.2,
          lobes,
          curlAmp: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 16) * s,
          curlFreq: 4.2 + Math.random() * 3.0,
          phase: Math.random() * Math.PI * 2,
          age: 0,
          life: (mode === 'trail' ? 0.54 : 0.72) + Math.random() * 0.26,
        });
      }

      const rawOrb =
        mode === 'vanish-out'
          ? 5
          : mode === 'reappear'
            ? 4
            : mode === 'spoof'
              ? 4
              : Math.random() < 0.72
                ? 1
                : 0;
      const orbCount = Math.round(rawOrb * mistMult);

      for (let i = 0; i < orbCount; i++) {
        const lateral = (Math.random() - 0.5) * 48 * s;
        const speed = (18 + Math.random() * 48) * s;
        const emitAngle = baseAngle + Math.PI + (Math.random() - 0.5) * 1.45;
        mistParticles.push({
          kind: 'orb',
          x: originX - nx * (6 + Math.random() * 18) * s + px * lateral,
          y: originY - ny * (6 + Math.random() * 18) * s + py * lateral,
          vx: Math.cos(emitAngle) * speed,
          vy: Math.sin(emitAngle) * speed - (8 + Math.random() * 12) * s,
          radius: (5.5 + Math.random() * 6.5) * s,
          wobbleAmp: (4 + Math.random() * 6) * s,
          phase: Math.random() * Math.PI * 2,
          age: 0,
          life: 0.52 + Math.random() * 0.36,
        });
      }
    };

    const drawSoftCloudPuff = (x, y, rad, rgbLit, rgbMid, rgbHaze, opacity, lightBias = 0.6) => {
      if (rad < 1.2 || opacity <= 0.008) return;
      const rCore = Math.round(lerp(rgbMid[0], rgbLit[0], lightBias));
      const gCore = Math.round(lerp(rgbMid[1], rgbLit[1], lightBias));
      const bCore = Math.round(lerp(rgbMid[2], rgbLit[2], lightBias));

      const grad = fxCtx.createRadialGradient(
        x - rad * 0.16,
        y - rad * 0.18,
        rad * 0.05,
        x,
        y,
        rad
      );
      grad.addColorStop(0.0, `rgba(${rCore}, ${gCore}, ${bCore}, ${(opacity * 0.82).toFixed(3)})`);
      grad.addColorStop(
        0.36,
        `rgba(${rgbMid[0]}, ${rgbMid[1]}, ${rgbMid[2]}, ${(opacity * 0.56).toFixed(3)})`
      );
      grad.addColorStop(
        0.72,
        `rgba(${rgbHaze[0]}, ${rgbHaze[1]}, ${rgbHaze[2]}, ${(opacity * 0.22).toFixed(3)})`
      );
      grad.addColorStop(1.0, `rgba(${rgbHaze[0]}, ${rgbHaze[1]}, ${rgbHaze[2]}, 0)`);

      fxCtx.fillStyle = grad;
      fxCtx.beginPath();
      fxCtx.arc(x, y, rad, 0, Math.PI * 2);
      fxCtx.fill();
    };

    const updateAndDrawEtherealMist = (
      dt,
      elapsed = 0,
      ghostX = 0,
      ghostY = 0,
      depthScale = 1,
      angryBlend = 0,
      vanishAmount = 0
    ) => {
      if (!fxCtx || !fxCanvas) return;
      const mistMult = clamp(configRef.current.mistDensity, 0, 2.5);
      const auraMult = clamp(configRef.current.auraHeat, 0, 2.5);
      const auraIntensity = angryBlend * auraMult * smoothstep(0.85, 0.1, vanishAmount);

      if (
        mistParticles.length === 0 &&
        breadcrumbNodes.length === 0 &&
        angryUpdraftParticles.length === 0 &&
        auraIntensity <= 0.01
      ) {
        if (fxHadPixels) {
          fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
          fxHadPixels = false;
        }
        return;
      }

      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      fxHadPixels = true;
      fxCtx.imageSmoothingEnabled = true;

      const inv = 1 / FX_PIXEL_RATIO;
      const smokeHex = configRef.current.smokeColor;
      const smokeBase =
        smokeHex && smokeHex !== 'auto'
          ? hexToRgb(smokeHex)
          : [Math.round(currentRgb[0]), Math.round(currentRgb[1]), Math.round(currentRgb[2])];
      const rC = smokeBase[0];
      const gC = smokeBase[1];
      const bC = smokeBase[2];

      const rgbLit = [clamp(rC + 18, 0, 255), clamp(gC + 18, 0, 255), clamp(bC + 16, 0, 255)];
      const rgbMid = [
        Math.round(rC * 0.8 + 14),
        Math.round(gC * 0.82 + 16),
        clamp(Math.round(bC * 0.92 + 20), 0, 255),
      ];
      const rgbHaze = [
        Math.round(rC * 0.46 + 18),
        Math.round(gC * 0.5 + 22),
        clamp(Math.round(bC * 0.72 + 32), 0, 255),
      ];

      for (let i = breadcrumbNodes.length - 1; i >= 0; i--) {
        const n = breadcrumbNodes[i];
        n.age += dt;
        n.y -= 9 * dt;
        if (n.age >= n.life) {
          breadcrumbNodes.splice(i, 1);
        }
      }

      if (breadcrumbNodes.length >= 2 && mistMult > 0.02) {
        for (let i = 0; i < breadcrumbNodes.length - 1; i++) {
          const a = breadcrumbNodes[i];
          const b = breadcrumbNodes[i + 1];
          const segDist = Math.hypot(b.x - a.x, b.y - a.y);
          if (segDist > 180) continue;

          const tA = 1 - a.age / a.life;
          const tB = 1 - b.age / b.life;
          const lifeF = Math.min(tA, tB);
          if (lifeF <= 0.02) continue;

          const steps = Math.max(1, Math.min(6, Math.ceil(segDist / 13)));
          for (let s = 0; s < steps; s++) {
            const f = s / steps;
            const px = lerp(a.x, b.x, f) * inv;
            const py = lerp(a.y, b.y, f) * inv;
            const ageExpand = 1.0 + (1 - lifeF) * 0.48;
            const rad = lerp(a.radius, b.radius, f) * ageExpand * (0.45 + lifeF * 0.55) * inv;
            const alpha = clamp(Math.pow(lifeF, 1.35) * 0.24 * mistMult, 0, 0.45);
            drawSoftCloudPuff(px, py, rad, rgbLit, rgbMid, rgbHaze, alpha, 0.55);
          }
        }
      }

      for (let i = mistParticles.length - 1; i >= 0; i--) {
        const p = mistParticles[i];
        p.age += dt;
        if (p.age >= p.life) {
          mistParticles.splice(i, 1);
          continue;
        }

        const t = p.age / p.life;
        const drag = Math.pow(0.11, dt);
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        fxCtx.save();

        if (p.kind === 'cloud') {
          const curl = Math.sin(p.age * p.curlFreq + p.phase) * p.curlAmp * t;
          const sx = (p.x - Math.sin(p.angle) * curl) * inv;
          const sy = (p.y + Math.cos(p.angle) * curl) * inv;

          const expand = 0.72 + smoothstep(0, 0.55, t) * 0.78;
          const alpha =
            t < 0.16
              ? smoothstep(0, 0.16, t)
              : Math.pow(1.0 - smoothstep(0.18, 1.0, t), 1.35);

          fxCtx.translate(sx, sy);
          fxCtx.rotate(p.angle + p.spin * p.age);
          fxCtx.scale(p.stretch, 1.0);

          for (let k = 0; k < p.lobes.length; k++) {
            const lb = p.lobes[k];
            const lr = p.radius * lb.rScale * expand * inv;
            const lx = lb.ox * expand * inv;
            const ly = lb.oy * expand * inv;
            drawSoftCloudPuff(
              lx,
              ly,
              lr,
              rgbLit,
              rgbMid,
              rgbHaze,
              clamp(alpha * 0.44 * mistMult, 0, 0.8),
              lb.lightBias
            );
          }
        } else if (p.kind === 'orb') {
          const sx = (p.x + Math.sin(p.age * 3.8 + p.phase) * p.wobbleAmp * t) * inv;
          const sy = p.y * inv;
          const rad = Math.max(1.5, p.radius * (0.85 + t * 0.35) * inv);
          const alpha =
            t < 0.15
              ? smoothstep(0, 0.15, t)
              : Math.pow(1.0 - smoothstep(0.22, 1.0, t), 1.3);

          drawSoftCloudPuff(
            sx,
            sy,
            rad * 1.35,
            rgbLit,
            rgbMid,
            rgbHaze,
            clamp(alpha * 0.58 * mistMult, 0, 0.85),
            0.85
          );
        }

        fxCtx.restore();
      }

      if (auraIntensity > 0.015) {
        const s = clamp(depthScale, 0.5, 1.65);
        const gx = ghostX * inv;
        const gy = ghostY * inv;
        const auraRgb = hexToRgb(configRef.current.auraColor || '#38BDF8');
        const flame = buildFlameRampFromRgb(auraRgb);

        angrySpawnCooldown -= dt;
        if (angrySpawnCooldown <= 0) {
          angrySpawnCooldown = 0.022;

          for (let k = 0; k < 2; k++) {
            const sideSpread = (Math.random() - 0.5) * 145 * s;
            angryUpdraftParticles.push({
              kind: 'streak',
              x: ghostX + sideSpread,
              y: ghostY + (36 + Math.random() * 58) * s,
              vx: (Math.random() - 0.5) * 18 * s,
              vy: -(390 + Math.random() * 440) * s,
              len: (42 + Math.random() * 76) * s,
              width: (1.5 + Math.random() * 3.0) * s,
              age: 0,
              life: 0.24 + Math.random() * 0.2,
              bright: Math.random(),
            });
          }

          if (Math.random() < 0.78) {
            const flameSpread = (Math.random() - 0.5) * 98 * s;
            angryUpdraftParticles.push({
              kind: 'flame',
              x: ghostX + flameSpread,
              y: ghostY + (30 + Math.random() * 38) * s,
              vx: -flameSpread * 0.45 + (Math.random() - 0.5) * 28 * s,
              vy: -(160 + Math.random() * 210) * s,
              radius: (10 + Math.random() * 16) * s,
              stretchY: 1.7 + Math.random() * 1.1,
              wiggleAmp: (5 + Math.random() * 11) * s,
              wiggleFreq: 10 + Math.random() * 8,
              phase: Math.random() * Math.PI * 2,
              age: 0,
              life: 0.34 + Math.random() * 0.24,
            });
          }
        }

        fxCtx.save();
        fxCtx.globalCompositeOperation = 'lighter';

        const haloW = 78 * s * inv;
        const haloH = 112 * s * inv;
        fxCtx.save();
        fxCtx.translate(gx, gy - 14 * s * inv);
        fxCtx.scale(1.0, haloH / Math.max(1, haloW));
        const haloGrad = fxCtx.createRadialGradient(0, 0, 8 * s * inv, 0, 0, haloW);
        haloGrad.addColorStop(
          0.0,
          `rgba(${flame.bright[0]}, ${flame.bright[1]}, ${flame.bright[2]}, ${(0.24 * auraIntensity).toFixed(3)})`
        );
        haloGrad.addColorStop(
          0.45,
          `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(0.2 * auraIntensity).toFixed(3)})`
        );
        haloGrad.addColorStop(
          0.78,
          `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, ${(0.1 * auraIntensity).toFixed(3)})`
        );
        haloGrad.addColorStop(1.0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
        fxCtx.fillStyle = haloGrad;
        fxCtx.beginPath();
        fxCtx.arc(0, 0, haloW, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();

        const auraLayers = [
          {
            scaleX: 1.16,
            scaleY: 1.18,
            speed: 11.5,
            alpha: 0.34,
            rgbMid: flame.deep,
            rgbTop: flame.mid,
          },
          {
            scaleX: 0.96,
            scaleY: 1.02,
            speed: 14.5,
            alpha: 0.36,
            rgbMid: flame.mid,
            rgbTop: flame.bright,
          },
          {
            scaleX: 0.76,
            scaleY: 0.84,
            speed: 17.5,
            alpha: 0.3,
            rgbMid: flame.bright,
            rgbTop: flame.core,
          },
        ];

        for (let l = 0; l < auraLayers.length; l++) {
          const lay = auraLayers[l];
          const baseY = gy + 44 * s * inv;
          const topY = gy - 118 * s * lay.scaleY * inv;
          const halfW = 54 * s * lay.scaleX * inv;

          const flameGrad = fxCtx.createLinearGradient(gx, baseY, gx, topY);
          flameGrad.addColorStop(0.0, `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, 0)`);
          flameGrad.addColorStop(
            0.22,
            `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, ${(lay.alpha * 0.55 * auraIntensity).toFixed(3)})`
          );
          flameGrad.addColorStop(
            0.52,
            `rgba(${lay.rgbTop[0]}, ${lay.rgbTop[1]}, ${lay.rgbTop[2]}, ${(lay.alpha * auraIntensity).toFixed(3)})`
          );
          flameGrad.addColorStop(
            0.84,
            `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, ${(lay.alpha * 0.45 * auraIntensity).toFixed(3)})`
          );
          flameGrad.addColorStop(1.0, `rgba(${lay.rgbMid[0]}, ${lay.rgbMid[1]}, ${lay.rgbMid[2]}, 0)`);

          const pts = [];
          const count = 13;
          for (let i = 0; i < count; i++) {
            const u = i / (count - 1);
            const ang = lerp(Math.PI * 1.05, -Math.PI * 0.05, u);
            const topBias = Math.sin(u * Math.PI);
            const lick =
              Math.sin(elapsed * lay.speed + i * 2.15 + l * 1.9) * 0.22 +
              Math.cos(elapsed * (lay.speed * 0.65) - i * 3.1) * 0.14;
            const spikeBoost = i % 2 === 1 ? 1.18 + lick : 0.84 + lick * 0.55;

            const rx = halfW * (0.86 + (1 - topBias) * 0.22) * spikeBoost;
            const ry = (64 + topBias * 58) * s * lay.scaleY * spikeBoost * inv;
            const sway = Math.sin(elapsed * 8.5 + i * 1.3 + l) * 6 * s * topBias * inv;
            pts.push({
              x: gx + Math.cos(ang) * rx + sway,
              y: gy + 18 * s * inv - Math.sin(Math.max(0, ang)) * ry,
            });
          }

          fxCtx.save();
          fxCtx.fillStyle = flameGrad;
          fxCtx.beginPath();
          fxCtx.moveTo(gx - halfW * 0.68, baseY);
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            if (i === 0) {
              fxCtx.quadraticCurveTo(gx - halfW * 0.92, gy + 24 * s * inv, p.x, p.y);
            } else {
              const prev = pts[i - 1];
              fxCtx.quadraticCurveTo(prev.x, prev.y, (prev.x + p.x) * 0.5, (prev.y + p.y) * 0.5);
            }
          }
          const lastPt = pts[pts.length - 1];
          fxCtx.quadraticCurveTo(lastPt.x, lastPt.y, gx + halfW * 0.68, baseY);
          fxCtx.lineTo(gx, baseY - 10 * s * inv);
          fxCtx.closePath();
          fxCtx.fill();
          fxCtx.restore();
        }

        for (let k = 0; k < 6; k++) {
          const side = k % 2 === 0 ? -1 : 1;
          const idx = Math.floor(k / 2);
          const phase = (elapsed * (2.6 + idx * 0.55) + k * 0.37) % 1;
          const lx =
            gx +
            side * (34 + idx * 14) * s * inv +
            Math.sin(elapsed * 10 + k * 2.3) * 6 * s * inv;
          const ly = gy + 28 * s * inv - phase * 96 * s * inv;
          const rad = (16 + idx * 4) * (1 - phase * 0.68) * s * inv;
          const lAlpha = Math.sin(phase * Math.PI) * 0.42 * auraIntensity;

          if (rad > 2 && lAlpha > 0.01) {
            fxCtx.save();
            fxCtx.translate(lx, ly);
            fxCtx.rotate(side * (-0.16 + Math.sin(elapsed * 9 + k) * 0.1));
            fxCtx.scale(0.62, 1.85);
            const wGrad = fxCtx.createRadialGradient(0, rad * 0.15, rad * 0.06, 0, 0, rad);
            wGrad.addColorStop(
              0.0,
              `rgba(${flame.core[0]}, ${flame.core[1]}, ${flame.core[2]}, ${(lAlpha * 0.85).toFixed(3)})`
            );
            wGrad.addColorStop(
              0.45,
              `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(lAlpha * 0.65).toFixed(3)})`
            );
            wGrad.addColorStop(
              0.82,
              `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, ${(lAlpha * 0.25).toFixed(3)})`
            );
            wGrad.addColorStop(1.0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
            fxCtx.fillStyle = wGrad;
            fxCtx.beginPath();
            fxCtx.arc(0, 0, rad, 0, Math.PI * 2);
            fxCtx.fill();
            fxCtx.restore();
          }
        }

        fxCtx.restore();
      }

      if (angryUpdraftParticles.length > 0) {
        const auraRgb = hexToRgb(configRef.current.auraColor || '#38BDF8');
        const flame = buildFlameRampFromRgb(auraRgb);
        fxCtx.save();
        fxCtx.globalCompositeOperation = 'lighter';

        for (let i = angryUpdraftParticles.length - 1; i >= 0; i--) {
          const p = angryUpdraftParticles[i];
          p.age += dt;
          if (p.age >= p.life) {
            angryUpdraftParticles.splice(i, 1);
            continue;
          }

          const t = p.age / p.life;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          const alpha =
            t < 0.16
              ? smoothstep(0, 0.16, t)
              : Math.pow(1 - smoothstep(0.18, 1, t), 1.25);

          if (p.kind === 'streak') {
            const sx = p.x * inv;
            const sy = p.y * inv;
            const len = p.len * (0.75 + t * 0.5) * inv;
            const grad = fxCtx.createLinearGradient(sx, sy + len, sx, sy);
            grad.addColorStop(0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
            grad.addColorStop(
              0.45,
              `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(alpha * 0.62 * clamp(auraMult, 0.2, 2.0)).toFixed(3)})`
            );
            grad.addColorStop(
              0.85,
              `rgba(${flame.core[0]}, ${flame.core[1]}, ${flame.core[2]}, ${(alpha * (0.55 + p.bright * 0.35)).toFixed(3)})`
            );
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

            fxCtx.strokeStyle = grad;
            fxCtx.lineWidth = Math.max(1, p.width * inv * (1 - t * 0.45));
            fxCtx.lineCap = 'round';
            fxCtx.beginPath();
            fxCtx.moveTo(sx, sy + len);
            fxCtx.lineTo(sx, sy);
            fxCtx.stroke();
          } else if (p.kind === 'flame') {
            const wiggleX = Math.sin(p.age * p.wiggleFreq + p.phase) * p.wiggleAmp * t;
            const sx = (p.x + wiggleX) * inv;
            const sy = p.y * inv;
            const rad = Math.max(1.5, p.radius * (1 - t * 0.58) * inv);

            fxCtx.save();
            fxCtx.translate(sx, sy);
            fxCtx.scale(0.68, p.stretchY);
            const grad = fxCtx.createRadialGradient(0, rad * 0.18, rad * 0.08, 0, 0, rad);
            grad.addColorStop(
              0.0,
              `rgba(${flame.core[0]}, ${flame.core[1]}, ${flame.core[2]}, ${(alpha * 0.78).toFixed(3)})`
            );
            grad.addColorStop(
              0.42,
              `rgba(${flame.mid[0]}, ${flame.mid[1]}, ${flame.mid[2]}, ${(alpha * 0.58).toFixed(3)})`
            );
            grad.addColorStop(
              0.78,
              `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, ${(alpha * 0.28).toFixed(3)})`
            );
            grad.addColorStop(1.0, `rgba(${flame.deep[0]}, ${flame.deep[1]}, ${flame.deep[2]}, 0)`);
            fxCtx.fillStyle = grad;
            fxCtx.beginPath();
            fxCtx.arc(0, 0, rad, 0, Math.PI * 2);
            fxCtx.fill();
            fxCtx.restore();
          }
        }

        fxCtx.restore();
      }
    };

    const drawOrbitingBats = (
      targetCtx,
      { elapsed, ghostX, ghostY, depthScale, darkBlend, vanishAmount, layer }
    ) => {
      const count = Math.round(clamp(configRef.current.batCount, 0, 10));
      const speedMult = clamp(configRef.current.batSpeed, 0.1, 3.0);
      if (!targetCtx || count <= 0) return;

      const batVisibility = darkBlend * smoothstep(0.72, 0.06, vanishAmount);
      if (batVisibility <= 0.015) return;

      const s = clamp(depthScale, 0.48, 1.65);
      const batPresets = [
        { rx: 64, ry: 18, yOff: -24, speed: 2.05, phase: 0.2, tilt: -0.22, flapSpeed: 15.5, size: 1.05 },
        { rx: 78, ry: 24, yOff: 4, speed: -1.75, phase: 1.65, tilt: 0.18, flapSpeed: 14.0, size: 0.95 },
        { rx: 56, ry: 15, yOff: -42, speed: 2.35, phase: 3.1, tilt: 0.14, flapSpeed: 17.0, size: 0.84 },
        { rx: 84, ry: 26, yOff: 22, speed: 1.6, phase: 4.35, tilt: -0.16, flapSpeed: 13.5, size: 1.0 },
        { rx: 70, ry: 20, yOff: -10, speed: -2.15, phase: 5.4, tilt: 0.25, flapSpeed: 16.2, size: 0.88 },
        { rx: 60, ry: 17, yOff: 32, speed: 1.9, phase: 0.9, tilt: 0.21, flapSpeed: 14.8, size: 0.9 },
        { rx: 88, ry: 25, yOff: -34, speed: -1.85, phase: 2.5, tilt: -0.19, flapSpeed: 15.2, size: 0.96 },
        { rx: 68, ry: 19, yOff: 12, speed: 2.25, phase: 3.8, tilt: 0.12, flapSpeed: 16.5, size: 0.82 },
        { rx: 76, ry: 22, yOff: -16, speed: -2.0, phase: 4.9, tilt: -0.24, flapSpeed: 14.4, size: 0.92 },
        { rx: 62, ry: 16, yOff: 26, speed: 1.7, phase: 5.9, tilt: 0.17, flapSpeed: 15.8, size: 0.86 },
      ];

      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;

      for (let i = 0; i < count; i++) {
        const b = batPresets[i % batPresets.length];
        const ang = elapsed * b.speed * speedMult + b.phase;
        const depth = Math.sin(ang);
        if (layer === 'back' && depth >= 0) continue;
        if (layer === 'front' && depth < 0) continue;

        const ox = Math.cos(ang) * b.rx * s;
        const oy = depth * b.ry * s + b.yOff * s + Math.sin(elapsed * 3.2 + b.phase) * 4 * s;
        const bx = ghostX + ox * Math.cos(b.tilt) - oy * Math.sin(b.tilt);
        const by = ghostY + ox * Math.sin(b.tilt) + oy * Math.cos(b.tilt);

        const persp = 0.8 + depth * 0.22;
        const bs = s * b.size * persp * (0.72 + 0.28 * batVisibility);
        const flap = Math.sin(elapsed * b.flapSpeed + b.phase * 2.1);
        const wingSpan = (12.5 - Math.abs(flap) * 2.4) * bs;
        const wingTipY = (-4.5 + flap * 6.2) * bs;
        const wingMidY = (-5.5 + flap * 2.8) * bs;

        const alpha = clamp(batVisibility * (0.82 + depth * 0.16), 0, 0.96);

        targetCtx.save();
        targetCtx.translate(bx, by);
        targetCtx.rotate(Math.cos(ang) * (b.speed > 0 ? 0.14 : -0.14));

        targetCtx.fillStyle = `rgba(8, 10, 22, ${alpha.toFixed(3)})`;
        targetCtx.strokeStyle = `rgba(129, 140, 248, ${(alpha * 0.48).toFixed(3)})`;
        targetCtx.lineWidth = Math.max(0.8, 1.05 * bs);
        targetCtx.lineJoin = 'round';

        targetCtx.beginPath();
        targetCtx.moveTo(-2.4 * bs, -2.2 * bs);
        targetCtx.lineTo(-2.9 * bs, -5.4 * bs);
        targetCtx.lineTo(-0.9 * bs, -3.3 * bs);
        targetCtx.lineTo(0.9 * bs, -3.3 * bs);
        targetCtx.lineTo(2.9 * bs, -5.4 * bs);
        targetCtx.lineTo(2.4 * bs, -2.2 * bs);

        targetCtx.quadraticCurveTo(wingSpan * 0.56, wingMidY, wingSpan, wingTipY);
        targetCtx.quadraticCurveTo(wingSpan * 0.74, wingTipY + 3.6 * bs, wingSpan * 0.52, 2.2 * bs);
        targetCtx.quadraticCurveTo(wingSpan * 0.3, 1.0 * bs, 1.9 * bs, 3.4 * bs);

        targetCtx.lineTo(0, 4.7 * bs);
        targetCtx.lineTo(-1.9 * bs, 3.4 * bs);

        targetCtx.quadraticCurveTo(-wingSpan * 0.3, 1.0 * bs, -wingSpan * 0.52, 2.2 * bs);
        targetCtx.quadraticCurveTo(-wingSpan * 0.74, wingTipY + 3.6 * bs, -wingSpan, wingTipY);
        targetCtx.quadraticCurveTo(-wingSpan * 0.56, wingMidY, -2.4 * bs, -2.2 * bs);
        targetCtx.closePath();

        targetCtx.fill();
        targetCtx.stroke();

        targetCtx.fillStyle = `rgba(226, 232, 255, ${(alpha * 0.92).toFixed(3)})`;
        const eyeR = Math.max(0.65, 0.85 * bs);
        targetCtx.beginPath();
        targetCtx.arc(-1.05 * bs, -1.35 * bs, eyeR, 0, Math.PI * 2);
        targetCtx.arc(1.05 * bs, -1.35 * bs, eyeR, 0, Math.PI * 2);
        targetCtx.fill();

        targetCtx.restore();
      }

      targetCtx.restore();
    };

    const spawnBubble = (variant = 'idle', customText = null) => {
      if (configRef.current.decoyEnabled && variant !== 'custom') return;
      const emo = getEffectiveEmotion();
      let text = customText;

      if (!text) {
        const list =
          variant === 'spoof'
            ? SPOOF_MESSAGES
            : IDLE_MESSAGES_BY_EMOTION[emo] || IDLE_MESSAGES_BY_EMOTION.happy;
        if (!list || list.length === 0) return;

        let idx = Math.floor(Math.random() * list.length);
        if (list.length > 1 && idx === state.lastMsgIdx) {
          idx = (idx + 1) % list.length;
        }
        state.lastMsgIdx = idx;
        text = list[idx];
      }

      bubbleCounter += 1;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 800;
      const tailSide = dynX.y > vw * 0.45 ? 'right' : 'left';

      const nextMeta = {
        id: bubbleCounter,
        text,
        variant,
        emotion: emo,
        auraColor: configRef.current.auraColor,
        tailSide,
      };
      activeBubbleMetaRef.current = nextMeta;
      setActiveBubble(nextMeta);
      state.bubbleTimer =
        variant === 'spoof'
          ? 2.1
          : Math.max(3.2, Math.min(6.4, text.length * 0.085 + 1.8));
    };

    const clearBubble = () => {
      if (activeBubbleMetaRef.current) {
        activeBubbleMetaRef.current = null;
        setActiveBubble(null);
      }
      state.bubbleTimer = 0;
    };

    const pickRandomRoamTarget = (vw, vh) => {
      const marginX = Math.max(96, vw * 0.12);
      const rightReserve = vw >= 768 ? 390 : 96;
      const maxX = Math.max(marginX + 20, vw - rightReserve);
      const marginTop = Math.max(125, vh * 0.18);
      const marginBottom = Math.max(140, vh * 0.22);
      return {
        x: lerp(marginX, maxX, Math.random()),
        y: lerp(marginTop, Math.max(marginTop + 10, vh - marginBottom), Math.random()),
        z: lerp(-0.68, 0.3, Math.random()),
      };
    };

    const startPhantomVanish = (vw, vh, customTarget = null) => {
      clearBubble();
      let pt = customTarget || pickRandomRoamTarget(vw, vh);
      if (!customTarget) {
        for (let attempt = 0; attempt < 4; attempt++) {
          if (Math.hypot(pt.x - dynX.y, pt.y - dynY.y) >= 135) break;
          pt = pickRandomRoamTarget(vw, vh);
        }
      }

      const dx = pt.x - dynX.y;
      const dy = pt.y - dynY.y;
      const dist = Math.hypot(dx, dy) || 1;
      state.vanishDirX = dx / dist;
      state.vanishDirY = dy / dist;

      state.warpFromX = dynX.y;
      state.warpFromY = dynY.y;
      state.warpFromZ = dynZ.y;
      state.pendingX = pt.x;
      state.pendingY = pt.y;
      state.pendingZ = pt.z;

      state.roamMode = 'vanish-out';
      state.warpElapsed = 0;
      state.warpDuration = 0.24;
      state.breadcrumbTimer = 0;

      soundEngine.playGhostPhase(configRef.current.soundEnabled, false);
      spawnEtherealWake(
        dynX.y,
        dynY.y,
        dx,
        dy,
        Math.pow(1.95, clamp(dynZ.y, -1, 1.1)),
        'vanish-out'
      );
    };

    const triggerSpoofSequence = (vw, vh) => {
      clearBubble();
      const centerStageX = vw >= 768 ? (vw - 360) * 0.5 : vw * 0.5;
      state.roamMode = 'spoof-prep';
      state.roamTimer = 0.24;
      state.goalZ = -0.58;
      state.goalY = clamp(dynY.y + 18, 90, vh - 170);
      state.pendingX = centerStageX + (Math.random() - 0.5) * Math.min(140, vw * 0.14);
      state.pendingY = vh * 0.46 + (Math.random() - 0.5) * 40;
      state.pendingZ = 0.88;
      dynSquash.impulse(-0.65);
    };

    if (externalCmdRef) {
      externalCmdRef.current = (cmd) => {
        if (!cmd) return;
        soundEngine.unlock();
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        if (cmd.type === 'say' && cmd.text) {
          spawnBubble('custom', cmd.text);
          dynSquash.impulse(0.65);
        } else if (cmd.type === 'pose') {
          const idx = HAND_POSE_OPTIONS.findIndex((p) => p.id === configRef.current.pose);
          const nextPose = HAND_POSE_OPTIONS[(idx + 1) % HAND_POSE_OPTIONS.length].id;
          state.poseChangeCooldown = 9.0;
          dynSquash.impulse(0.55);
          soundEngine.playJellyBounce(configRef.current.soundEnabled, 0.95);
          if (onConfigPatch) {
            onConfigPatch({ pose: nextPose });
          }
        } else if (cmd.type === 'warp') {
          startPhantomVanish(vw, vh);
        } else if (cmd.type === 'spoof') {
          triggerSpoofSequence(vw, vh);
        }
      };
    }

    const handlePointerMove = (e) => {
      const pt = e.touches ? e.touches[0] : e;
      if (!pt) return;
      state.pointerX = pt.clientX;
      state.pointerY = pt.clientY;
      state.pointerActive = true;
      state.lastPointerMoveTime = performance.now() / 1000;
    };

    const handlePointerDown = (e) => {
      soundEngine.unlock();
      if (e.target && e.target.closest && e.target.closest('[data-ghost-ui="true"]')) {
        return;
      }

      const pt = e.touches ? e.touches[0] : e;
      if (pt) {
        state.pointerX = pt.clientX;
        state.pointerY = pt.clientY;
        state.pointerActive = true;
        state.lastPointerMoveTime = performance.now() / 1000;
      }

      if (configRef.current.decoyEnabled) {
        dynSquash.impulse(1.0);
        soundEngine.playJellyBounce(configRef.current.soundEnabled, 1.0);
      } else if (state.roamMode === 'idle') {
        triggerSpoofSequence(window.innerWidth, window.innerHeight);
      }
    };

    const handleResize = () => {
      resizeOverlays();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      state.goalX = clamp(state.goalX, 80, vw - 80);
      state.goalY = clamp(state.goalY, 90, vh - 120);
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('touchmove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize);

    const putPixel = (x, y, rgb, alpha = 255) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= GRID_SIZE || iy < 0 || iy >= GRID_SIZE) return;
      const pIdx = (iy * GRID_SIZE + ix) * 4;
      if (alpha >= 254 || data[pIdx + 3] === 0) {
        data[pIdx] = rgb[0];
        data[pIdx + 1] = rgb[1];
        data[pIdx + 2] = rgb[2];
        data[pIdx + 3] = alpha;
      } else {
        const a = alpha / 255;
        data[pIdx] = Math.round(lerp(data[pIdx], rgb[0], a));
        data[pIdx + 1] = Math.round(lerp(data[pIdx + 1], rgb[1], a));
        data[pIdx + 2] = Math.round(lerp(data[pIdx + 2], rgb[2], a));
        data[pIdx + 3] = Math.min(255, data[pIdx + 3] + alpha);
      }
    };

    const drawDisk = (cx0, cy0, rad, rgb, alpha = 255) => {
      const minX = Math.max(0, Math.floor(cx0 - rad - 1));
      const maxX = Math.min(GRID_SIZE - 1, Math.ceil(cx0 + rad + 1));
      const minY = Math.max(0, Math.floor(cy0 - rad - 1));
      const maxY = Math.min(GRID_SIZE - 1, Math.ceil(cy0 + rad + 1));
      const r2 = rad * rad;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx0;
          const dy = y - cy0;
          if (dx * dx + dy * dy <= r2) {
            putPixel(x, y, rgb, alpha);
          }
        }
      }
    };

    const drawThickSegment = (x0, y0, x1, y1, radius, rgb, alpha = 255) => {
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist * 2));
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        drawDisk(lerp(x0, x1, s), lerp(y0, y1, s), radius, rgb, alpha);
      }
    };

    const renderGhostPixelFrame = ({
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
    }) => {
      data.fill(0);

      if (vanishAmount >= 0.96) {
        ctx.putImageData(imageData, 0, 0);
        return;
      }

      const cx = 64;
      const angryShakeX = emotion === 'angry' && vanishAmount < 0.25 ? Math.sin(t * 36) * 0.6 : 0;
      const angryShakeY = emotion === 'angry' && vanishAmount < 0.25 ? Math.cos(t * 31) * 0.45 : 0;

      const headCenterY = 40 + bobOffset + angryShakeY;
      const headR = 18.0;
      const clothStartY = headCenterY - 4;
      const hemBaseY = 89 + bobOffset + angryShakeY;
      const clothSpanY = hemBaseY - clothStartY;
      const shadowCy = 109;
      const shadowRx = clamp(19.5 - bobOffset * 0.65, 11, 24);
      const shadowRy = clamp(4.3 - bobOffset * 0.14, 2.4, 5.4);

      const sampleClothCenterX = (u) => {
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

      const buildClothArmSpec = (side, reachRaw, liftVal, hipRaw) => {
        const reach = clamp(reachRaw, 0, 1.4);
        const hip = clamp(hipRaw, 0, 1);
        if (reach <= 0.025) return null;

        const turnScale = 1.0 + side * gazeYaw * 0.12;
        const ax = armSpineX + side * (headR * 0.48) + gazeYaw * 1.4;
        const ay = armAnchorY;

        const openEx =
          armSpineX +
          side * lerp(9.0, 35.5 * turnScale, reach) +
          clothMidX * 0.15 * reach;
        const openEy =
          headCenterY +
          lerp(22.5, 16.0 - liftVal * 11.5, reach) +
          Math.sin(clothPhase - 1.2) * 0.9 * reach;
        const openMx = lerp(ax, openEx, 0.52);
        const openMy = lerp(ay, openEy, 0.52) + 1.8 * reach;

        const hipMx =
          armSpineX +
          side * lerp(10.0, 29.5 * turnScale, reach) +
          clothMidX * 0.18 * reach;
        const hipMy = headCenterY + lerp(23.0, 29.5, reach);
        const hipEx =
          armSpineX +
          side * lerp(9.0, 16.5 * turnScale, reach) +
          clothMidX * 0.24 * reach;
        const hipEy = headCenterY + lerp(26.0, 38.5, reach);

        const mx = lerp(openMx, hipMx, hip);
        const my = lerp(openMy, hipMy, hip);
        const ex = lerp(openEx, hipEx, hip);
        const ey = lerp(openEy, hipEy, hip);

        const s1dx = mx - ax;
        const s1dy = my - ay;
        const s1Len = Math.max(0.001, Math.hypot(s1dx, s1dy));
        const s2dx = ex - mx;
        const s2dy = ey - my;
        const s2Len = Math.max(0.001, Math.hypot(s2dx, s2dy));

        return {
          side,
          reach,
          hip,
          ax,
          ay,
          mx,
          my,
          ex,
          ey,
          s1nx: s1dx / s1Len,
          s1ny: s1dy / s1Len,
          s1Len,
          s2nx: s2dx / s2Len,
          s2ny: s2dy / s2Len,
          s2Len,
          rStart: lerp(6.8, 10.2, Math.min(1.15, reach)),
          rMid: lerp(5.2, lerp(7.2, 6.2, hip), Math.min(1.15, reach)),
          rEnd: lerp(3.4, lerp(4.7, 5.4, hip), Math.min(1.15, reach)),
          blendK: lerp(11.0, 8.6, hip) * smoothstep(0.025, 0.5, reach),
        };
      };

      const leftClothArm = buildClothArmSpec(-1, armReachL, armLiftL, armHipL);
      const rightClothArm = buildClothArmSpec(1, armReachR, armLiftR, armHipR);

      const evalClothArmSDF = (arm, x, y) => {
        const p1 = clamp(
          ((x - arm.ax) * arm.s1nx + (y - arm.ay) * arm.s1ny) / arm.s1Len,
          0,
          1
        );
        const px1 = arm.ax + arm.s1nx * (p1 * arm.s1Len);
        const py1 = arm.ay + arm.s1ny * (p1 * arm.s1Len);
        const drape1 =
          y > py1 ? Math.sin(p1 * Math.PI) * 2.4 * arm.reach * (1 - arm.hip * 0.55) : 0;
        const r1 = lerp(arm.rStart, arm.rMid, p1) + drape1;
        const d1 = Math.hypot(x - px1, y - py1) - r1;

        const p2 = clamp(
          ((x - arm.mx) * arm.s2nx + (y - arm.my) * arm.s2ny) / arm.s2Len,
          0,
          1
        );
        const px2 = arm.mx + arm.s2nx * (p2 * arm.s2Len);
        const py2 = arm.my + arm.s2ny * (p2 * arm.s2Len);
        const drape2 =
          y > py2 ? Math.sin(p2 * Math.PI) * 2.2 * arm.reach * (1 - arm.hip * 0.65) : 0;
        const r2 = lerp(arm.rMid, arm.rEnd, p2) + drape2;
        const d2 = Math.hypot(x - px2, y - py2) - r2;

        if (d1 <= d2) {
          return {
            d: d1,
            px: px1,
            py: py1,
            proj: p1 * 0.5,
            rHere: r1,
            side: arm.side,
            reach: arm.reach,
            blendK: arm.blendK,
          };
        }
        return {
          d: d2,
          px: px2,
          py: py2,
          proj: 0.5 + p2 * 0.5,
          rHere: r2,
          side: arm.side,
          reach: arm.reach,
          blendK: arm.blendK,
        };
      };

      const vAmt = clamp(vanishAmount, 0, 1);
      const vSolid = 1 - vAmt;
      const vDirX = vanishDirX || 0;
      const vDirY = vanishDirY || 0;
      const vPerpX = -vDirY;
      const vPerpY = vDirX;

      const shadowFade = smoothstep(0.86, 0.06, vAmt);
      if (shadowFade > 0.02) {
        for (
          let y = Math.floor(shadowCy - shadowRy - 2);
          y <= Math.ceil(shadowCy + shadowRy + 2);
          y++
        ) {
          if (y < 0 || y >= GRID_SIZE) continue;
          const bayerRow = BAYER_2X2[y & 1];
          for (
            let x = Math.floor(cx - shadowRx - 2);
            x <= Math.ceil(cx + shadowRx + 2);
            x++
          ) {
            if (x < 0 || x >= GRID_SIZE) continue;
            const dx = (x - cx) / shadowRx;
            const dy = (y - shadowCy) / shadowRy;
            const d2 = dx * dx + dy * dy;
            if (d2 < 1.0) {
              const strength = (1.0 - d2) * 0.72 * shadowFade;
              if (strength > bayerRow[x & 1] * 0.85) {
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
          const bayerRow = BAYER_2X2[y & 1];
          const uCloth = clamp((y - clothStartY) / clothSpanY, 0, 1.3);
          const lagX = sampleClothCenterX(uCloth) + angryShakeX;

          const minBX = Math.max(6, Math.floor(cx + lagX - 38));
          const maxBX = Math.min(GRID_SIZE - 7, Math.ceil(cx + lagX + 38));

          for (let x = minBX; x <= maxBX; x++) {
            const relX = x - (cx + lagX);
            const halfW =
              headR + (14.8 + angryBlend * 7.5) * Math.pow(Math.min(1.15, uCloth), 1.02);
            if (Math.abs(relX) > halfW * 0.85) continue;

            const nx = relX / Math.max(1, halfW);
            const backDragSkew = clamp(clothTailX * 0.04, -0.52, 0.52) * Math.min(1, uCloth);
            const backPhase = (nx - gazeYaw * 0.12) * Math.PI * 2.5 - backDragSkew;
            const flutter =
              (Math.cos(backPhase + Math.PI) * (2.8 + clothEnergy * 1.1) +
                Math.cos(Math.abs(nx) * 4.4 - clothPhase) * (1.45 + clothEnergy * 0.65)) *
              clothWaveMult;
            const updraftCavLift =
              angryBlend * (3.5 + Math.pow(Math.abs(nx), 1.45) * 10.5);
            const bottomLimit =
              hemBaseY +
              4.6 +
              clothTailY * 0.45 +
              flutter * 0.68 -
              nx * nx * 2.8 -
              updraftCavLift;

            if (y <= bottomLimit && y >= hemBaseY - 9 - angryBlend * 6 + clothTailY * 0.35) {
              const shade = clamp((bottomLimit - y) / 10.5, 0, 1);
              if (shade + bayerRow[x & 1] * 0.25 > 0.14) {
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
      const botLimitY = Math.min(
        GRID_SIZE - 2,
        Math.ceil(hemBaseY + 17 + Math.max(0, clothTailY) + vanishPadY)
      );

      for (let y = topLimitY; y <= botLimitY; y++) {
        const bayerRow = BAYER_2X2[y & 1];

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
            halfWidth =
              domeW > 0 ? domeW + shoulderBlend * Math.sin(clothPhase) * 0.45 * clothWaveMult : 0;
          } else {
            const skirtU = clamp((sy - headCenterY) / (hemBaseY - headCenterY), 0, 1.32);
            const billowMask = Math.pow(Math.min(1, skirtU), 0.78);
            const bellWave =
              Math.sin(clothPhase - skirtU * 3.9) *
              (2.15 + clothEnergy * 1.35) *
              billowMask *
              clothWaveMult;
            const updraftWave =
              angryBlend > 0.01
                ? Math.sin(clothPhase * 2.15 + skirtU * 6.8) * 2.55 * angryBlend * billowMask
                : 0;
            const updraftBillow =
              angryBlend * 11.2 * Math.pow(Math.min(1.15, skirtU), 0.72);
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

          let dBody;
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
                (Math.cos(foldPhase) *
                  (4.4 + radialBreath * 1.15 + clothEnergy * 1.1 + angryBlend * 1.5) +
                  Math.cos(Math.abs(nxBody) * Math.PI * 2.0 - clothPhase * 0.85) * 1.45 +
                  tipFlutter) *
                clothWaveMult;
              const updraftHemLift =
                angryBlend * (3.5 + Math.pow(Math.abs(nxBody), 1.45) * 10.5);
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
          let activeArmInfo = null;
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

          const bayer = bayerRow[x & 1];
          let pixelAlpha = 255;

          if (vAmt > 0.001) {
            const featherInner = -Math.max(0.002, Math.pow(vAmt, 0.72) * 11.5);
            const edgeSoft = smoothstep(mistHaloEdge, featherInner, dGhost);
            const pocketErode = (swirlPocket * 0.5 + 0.5) * 0.58 + 0.42;
            const erodeBlend = smoothstep(0.02, 0.42, vAmt);
            const density =
              edgeSoft * Math.pow(vSolid, 1.05) * lerp(1.0, pocketErode, erodeBlend * 0.95);

            if (density <= 0.02) continue;
            pixelAlpha = clamp(Math.round(density * 255), 0, 255);
            if (pixelAlpha < 6) continue;
          }

          const nzBody = Math.sqrt(Math.max(0.04, 1 - nxBody * nxBody));
          const nyBody =
            sy < headCenterY ? clamp((sy - headCenterY) / headR, -1, 0) : -0.08 + u01 * 0.14;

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
            const { px, py, rHere, proj, side, reach } = activeArmInfo;
            const nxArm = clamp(
              (sx - px) / Math.max(1, rHere) + side * 0.24 * proj,
              -1,
              1
            );
            const nyArm = clamp((sy - py) / Math.max(1, rHere) - 0.1, -1, 1);
            const edgeDepth = clamp(-dGhost / 7.5, 0, 1);
            const nzArm = Math.sqrt(clamp(1 - Math.pow(1 - edgeDepth, 2), 0.06, 1));

            nx = lerp(nxArm, nx, bodyBlend);
            ny = lerp(nyArm, ny, bodyBlend);
            nz = lerp(nzArm, nz, bodyBlend);
            sleeveCreaseAO = 4 * bodyBlend * (1 - bodyBlend) * 0.16 * reach * vSolid;
          }

          const lx = -0.52;
          const ly = -0.56;
          const lz = 0.64;
          const diffuse = clamp(nx * lx + ny * ly + nz * lz, 0, 1);
          const rim = Math.pow(1 - nz, 2.1) * (nx > 0 ? 0.34 : 0.18);
          const valleyAO = Math.max(0, -foldVal) * 0.27 + sleeveCreaseAO;
          const hemLift = smoothstep(0.8, 1.0, uCloth) * 0.1 * bodyBlend * vSolid;

          const mistEdgeTint = vAmt > 0.01 ? smoothstep(-5, mistHaloEdge, dGhost) * vAmt * 0.38 : 0;
          const lum = clamp(
            0.23 + diffuse * 0.72 + rim - valleyAO + hemLift - mistEdgeTint,
            0,
            0.999
          );
          const ramp = palette.ramp;
          const scaled = lum * (ramp.length - 1);
          const baseBand = Math.floor(scaled);
          const frac = scaled - baseBand;
          const ditherThresh = 0.16 + bayer * 0.68;
          const band =
            frac > ditherThresh ? Math.min(ramp.length - 1, baseBand + 1) : baseBand;

          const col = ramp[band];
          const pIdx = (y * GRID_SIZE + x) * 4;
          if (angryBlend > 0.02) {
            const edgeAura = smoothstep(-4.8, 0.0, dGhost);
            const hemAura = smoothstep(0.55, 1.0, uCloth) * 0.45;
            const blueRimMix = clamp((edgeAura * 0.62 + hemAura * 0.36) * angryBlend, 0, 0.72);
            data[pIdx] = Math.round(lerp(col[0], palette.angryRim[0], blueRimMix));
            data[pIdx + 1] = Math.round(lerp(col[1], palette.angryRim[1], blueRimMix));
            data[pIdx + 2] = Math.round(lerp(col[2], palette.angryRim[2], blueRimMix));
          } else {
            data[pIdx] = col[0];
            data[pIdx + 1] = col[1];
            data[pIdx + 2] = col[2];
          }
          data[pIdx + 3] = pixelAlpha;
        }
      }

      if (vAmt > 0.68) {
        ctx.putImageData(imageData, 0, 0);
        return;
      }

      const faceOpacity = smoothstep(0.68, 0.06, vAmt);
      const blendFacePixel = (x, y, rgb, alpha = 255) => {
        const ix = Math.round(x);
        const iy = Math.round(y);
        if (ix < 0 || ix >= GRID_SIZE || iy < 0 || iy >= GRID_SIZE) return;
        const pIdx = (iy * GRID_SIZE + ix) * 4;
        if (data[pIdx + 3] === 0) return;
        const effA = (alpha / 255) * faceOpacity;
        if (effA <= 0.04) return;
        data[pIdx] = Math.round(lerp(data[pIdx], rgb[0], effA));
        data[pIdx + 1] = Math.round(lerp(data[pIdx + 1], rgb[1], effA));
        data[pIdx + 2] = Math.round(lerp(data[pIdx + 2], rgb[2], effA));
      };

      const headShiftX = -spineBend * 2.6 + clothMidX * 0.12 + angryShakeX;
      const faceCenterX = cx + headShiftX + gazeYaw * 5.2 - vDirX * vAmt * 3.5;
      const faceCenterY = headCenterY + 2.4 + gazePitch * 2.8 - vDirY * vAmt * 3.5;

      state.smoothFace = {
        faceCenterX,
        faceCenterY,
        gazeYaw,
        gazePitch,
        blinkScaleY,
        faceOpacity,
        emotion,
      };

      if (!eyeGlowWhite && (emotion === 'happy' || emotion === 'wink')) {
        const blushY = faceCenterY + 5.6;
        const blushPositions = [faceCenterX - 9.4, faceCenterX + 9.4];
        for (let b = 0; b < blushPositions.length; b++) {
          const bcx = blushPositions[b];
          for (let y = Math.floor(blushY - 2); y <= Math.ceil(blushY + 2); y++) {
            for (let x = Math.floor(bcx - 3); x <= Math.ceil(bcx + 3); x++) {
              if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) continue;
              const pIdx = (y * GRID_SIZE + x) * 4;
              if (data[pIdx + 3] === 0) continue;
              const dx = (x - bcx) / 2.8;
              const dy = (y - blushY) / 1.7;
              if (dx * dx + dy * dy <= 1.0 && BAYER_2X2[y & 1][x & 1] < 0.6) {
                blendFacePixel(x, y, palette.blush, 140);
              }
            }
          }
        }
      }

      if (mouthEnabled) {
        if (emotion === 'dark') {
          const darkMouthSpecs = {
            DARK_IDLE: { rx: 9.4, ry: 4.2, topDip: 0.36, smileCurve: 0.24, skew: 0.18, waveAmp: 0.11, waveFreq: 3.0 },
            A: { rx: 10.2, ry: 5.2, topDip: 0.28, smileCurve: 0.18, skew: 0.16, waveAmp: 0.13, waveFreq: 3.0 },
            E: { rx: 10.8, ry: 3.9, topDip: 0.38, smileCurve: 0.32, skew: 0.2, waveAmp: 0.14, waveFreq: 4.0 },
            I: { rx: 11.0, ry: 2.9, topDip: 0.42, smileCurve: 0.36, skew: 0.22, waveAmp: 0.15, waveFreq: 5.0 },
            O: { rx: 7.8, ry: 4.9, topDip: 0.22, smileCurve: 0.12, skew: 0.16, waveAmp: 0.12, waveFreq: 3.0 },
            U: { rx: 6.2, ry: 3.7, topDip: 0.2, smileCurve: 0.1, skew: 0.18, waveAmp: 0.12, waveFreq: 3.0 },
            HALF_OPEN: { rx: 9.0, ry: 2.7, topDip: 0.34, smileCurve: 0.28, skew: 0.18, waveAmp: 0.13, waveFreq: 4.0 },
            CLOSED: { rx: 8.8, ry: 2.1, topDip: 0.34, smileCurve: 0.28, skew: 0.18, waveAmp: 0.13, waveFreq: 4.0 },
          };
          const spec = darkMouthSpecs[mouthKey] || darkMouthSpecs.DARK_IDLE;
          const mcx = faceCenterX + 0.35;
          const mcy = faceCenterY + 10.2;

          const minMX = Math.max(0, Math.floor(mcx - spec.rx * 1.45 - 2));
          const maxMX = Math.min(GRID_SIZE - 1, Math.ceil(mcx + spec.rx * 1.45 + 2));
          const minMY = Math.max(0, Math.floor(mcy - spec.ry * 1.65 - 2));
          const maxMY = Math.min(GRID_SIZE - 1, Math.ceil(mcy + spec.ry * 1.65 + 2));

          for (let y = minMY; y <= maxMY; y++) {
            for (let x = minMX; x <= maxMX; x++) {
              const pIdx = (y * GRID_SIZE + x) * 4;
              if (data[pIdx + 3] === 0) continue;

              const nx = (x - mcx) / spec.rx;
              const cornerLift = -spec.smileCurve * (nx * nx - 0.35);
              const asymBend = spec.skew * nx * (0.55 - 0.45 * nx);
              const localY = (y - mcy) / spec.ry - cornerLift - asymBend;

              const dipOffset = spec.topDip * Math.exp(-Math.pow((nx + 0.18) * 2.25, 2));
              const ny =
                localY < 0
                  ? (localY + dipOffset) / Math.max(0.45, 1 - dipOffset * 0.55)
                  : localY;

              const theta = Math.atan2(ny, nx);
              const patternWave =
                Math.sin(theta * spec.waveFreq + 0.65 + t * 2.0) * spec.waveAmp +
                Math.cos(theta * (spec.waveFreq + 2) - 0.9 - t * 1.45) * (spec.waveAmp * 0.55) +
                Math.sin(nx * Math.PI * 2.0 - 0.4) * 0.06;

              const dist = Math.hypot(nx, ny) / (1.0 + patternWave);

              if (dist <= 1.0) {
                blendFacePixel(x, y, palette.darkVoid, 255);
              } else if (dist <= 1.18 && BAYER_2X2[y & 1][x & 1] < 0.5) {
                blendFacePixel(x, y, palette.darkShadow, 110);
              }
            }
          }
        } else {
          const spriteRows = MOUTH_SPRITES[mouthKey] || MOUTH_SPRITES.CLOSED;
          const spriteH = spriteRows.length;
          const spriteW = spriteRows[0].length;
          const mouthOriginX = Math.round(faceCenterX - spriteW * 0.5);
          const mouthOriginY = Math.round(faceCenterY + 6.4);

          const mouthColorMap = {
            O: palette.mouthOutline,
            D: palette.mouthDeep,
            M: palette.mouthMid,
            P: palette.mouthTongue,
            L: palette.mouthTongueLit,
            W: palette.mouthTeeth,
            S: palette.mouthTeethShade,
          };

          for (let sy = 0; sy < spriteH; sy++) {
            const row = spriteRows[sy];
            const py = mouthOriginY + sy;
            if (py < 0 || py >= GRID_SIZE) continue;
            for (let sx = 0; sx < spriteW; sx++) {
              const code = row[sx];
              if (code === '.') continue;
              const col = mouthColorMap[code];
              if (!col) continue;
              const px = mouthOriginX + sx;
              if (px < 0 || px >= GRID_SIZE) continue;
              blendFacePixel(px, py, col, 255);
            }
          }
        }
      }

      const effectAlphaScale = smoothstep(0.38, 0.04, vAmt);
      if (effectAlphaScale <= 0.02) {
        ctx.putImageData(imageData, 0, 0);
        return;
      }
      const headTopY = headCenterY - headR;

      if (emotion === 'angry') {
        for (let k = 0; k < 5; k++) {
          const phase = (t * 2.1 + k * 0.21) % 1;
          const side = k % 2 === 0 ? -1 : 1;
          const sx =
            cx + headShiftX + side * (20 + (k % 3) * 4.5) + Math.sin(t * 11 + k * 2.2) * 1.8;
          const sy = headCenterY + 12 - phase * 34;
          const alpha = Math.round(Math.sin(phase * Math.PI) * 235 * effectAlphaScale);
          if (alpha > 12) {
            drawThickSegment(sx, sy + 3.2, sx, sy - 2.6, 0.9, palette.angryMark, alpha);
            putPixel(sx, sy - 1.5, palette.angryMarkLight, alpha);
          }
        }
      } else if (emotion === 'happy' || emotion === 'wink') {
        const side = emotion === 'wink' ? 1 : -1;
        const pop = Math.sin(t * 8) * 1.1;
        const lx = cx + headShiftX + side * (23 + pop);
        const ly = headCenterY - 2;
        const sparkA = Math.round(235 * effectAlphaScale);
        drawThickSegment(lx, ly - 5, lx + side * 5.5, ly - 8.5, 1.15, palette.sparkColor, sparkA);
        drawThickSegment(
          lx + side * 0.8,
          ly + 1,
          lx + side * 6.5,
          ly + 1.5,
          1.15,
          palette.sparkColor,
          sparkA
        );
      } else if (emotion === 'dark') {
        for (let k = 0; k < 4; k++) {
          const phase = (t * 0.52 + k * 0.25) % 1;
          const side = k % 2 === 0 ? -1 : 1;
          const wx =
            cx + headShiftX + side * (21 + (k % 3) * 3) + Math.sin(t * 3.2 + k * 2) * 2.2;
          const wy = headCenterY + 14 - phase * 34;
          const wr = 1.6 + Math.sin(phase * Math.PI) * 1.5;
          const alpha = Math.round(Math.sin(phase * Math.PI) * 205 * effectAlphaScale);
          drawDisk(wx, wy, wr, palette.darkVoid, alpha);
          putPixel(wx, wy - 1, palette.darkWisp, Math.round(alpha * 0.7));
        }
      } else if (emotion === 'sleepy') {
        const drawPixelZ = (zx, zy, size, alpha) => {
          drawThickSegment(zx - size, zy - size, zx + size, zy - size, 0.75, palette.zzzColor, alpha);
          drawThickSegment(zx + size, zy - size, zx - size, zy + size, 0.75, palette.zzzColor, alpha);
          drawThickSegment(zx - size, zy + size, zx + size, zy + size, 0.75, palette.zzzColor, alpha);
        };
        for (let k = 0; k < 3; k++) {
          const phase = (t * 0.48 + k * 0.33) % 1;
          const zx = cx + headShiftX + 20 + phase * 12 + Math.sin(t * 2.4 + k) * 1.6;
          const zy = headTopY + 12 - phase * 24;
          const size = 1.6 + phase * 1.9;
          const alpha = Math.round(Math.sin(phase * Math.PI) * 235 * effectAlphaScale);
          if (alpha > 15) {
            drawPixelZ(zx, zy, size, alpha);
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
    };

    // =========================================================================
    // MAIN 60FPS ANIMATION LOOP
    // =========================================================================
    let rafId = null;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const cfg = configRef.current;

      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const goalRgb = hexToRgb(cfg.color);
      const colorLerp = Math.min(1, dt * 8);
      currentRgb[0] = lerp(currentRgb[0], goalRgb[0], colorLerp);
      currentRgb[1] = lerp(currentRgb[1], goalRgb[1], colorLerp);
      currentRgb[2] = lerp(currentRgb[2], goalRgb[2], colorLerp);

      if (cfg.emotion === 'auto') {
        state.autoEmotionTimer -= dt;
        if (state.autoEmotionTimer <= 0) {
          let nextEmo = autoEmotionPool[Math.floor(Math.random() * autoEmotionPool.length)];
          if (nextEmo === state.autoEmotion) {
            nextEmo =
              autoEmotionPool[(autoEmotionPool.indexOf(nextEmo) + 1) % autoEmotionPool.length];
          }
          state.autoEmotion = nextEmo;
          state.autoEmotionTimer = 6.0 + Math.random() * 5.0;
        }
      }

      const activeEmotion = getEffectiveEmotion();
      state.angryBlend = lerp(
        state.angryBlend,
        activeEmotion === 'angry' ? 1 : 0,
        Math.min(1, dt * 6)
      );
      state.darkBlend = lerp(
        state.darkBlend,
        activeEmotion === 'dark' ? 1 : 0,
        Math.min(1, dt * 6)
      );

      if (state.bubbleTimer > 0) {
        state.bubbleTimer -= dt;
        if (state.bubbleTimer <= 0) {
          clearBubble();
        }
      }

      // Dynamic spring tuning from sliders
      const stiffMult = clamp(cfg.stiffness, 0.35, 2.5);
      const bounceDamping = lerp(0.88, 0.34, clamp(cfg.bounce, 0, 1));

      let isSpoofClose = false;

      if (cfg.decoyEnabled) {
        dynX.setParams(2.5 * stiffMult, bounceDamping, 0.0);
        dynY.setParams(2.5 * stiffMult, bounceDamping, 0.0);
        dynZ.setParams(2.1 * stiffMult, bounceDamping, 0.0);

        const idlePointerSec = now / 1000 - state.lastPointerMoveTime;
        state.goalX = state.pointerActive
          ? clamp(state.pointerX + 46, 78, vw - 78)
          : vw * 0.44 + Math.sin(elapsed * 0.9) * 115;
        state.goalY = state.pointerActive
          ? clamp(state.pointerY - 38, 80, vh - 120)
          : vh * 0.46 + Math.sin(elapsed * 1.4) * 26;
        state.goalZ = 0.0;

        const dxGoal = state.goalX - dynX.y;
        const dyGoal = state.goalY - dynY.y;
        const distGoal = Math.hypot(dxGoal, dyGoal);
        const curSpeed = Math.hypot(dynX.yd, dynY.yd);

        const cursorIsMoving = state.pointerActive && idlePointerSec < 0.22;
        const shouldBeMist = cursorIsMoving || distGoal > 46 || curSpeed > 155;

        if (shouldBeMist) {
          state.targetVanish = distGoal > 95 || cursorIsMoving ? 1.0 : 0.78;
          if (distGoal > 6) {
            state.vanishDirX = lerp(state.vanishDirX, dxGoal / distGoal, Math.min(1, dt * 12));
            state.vanishDirY = lerp(state.vanishDirY, dyGoal / distGoal, Math.min(1, dt * 12));
          }
          if (!state.decoyWasVanished && state.vanishAmount > 0.3) {
            state.decoyWasVanished = true;
            if (elapsed - state.lastPointerPhaseSfx > 0.5) {
              state.lastPointerPhaseSfx = elapsed;
              soundEngine.playGhostPhase(cfg.soundEnabled, false);
            }
            spawnEtherealWake(dynX.y, dynY.y, dxGoal, dyGoal, 1.0, 'vanish-out');
          }
          state.breadcrumbTimer -= dt;
          if (state.breadcrumbTimer <= 0) {
            state.breadcrumbTimer = 0.032;
            spawnEtherealWake(dynX.y, dynY.y, dxGoal, dyGoal, 0.96, 'trail');
          }
        } else {
          state.targetVanish = 0.0;
          if (state.decoyWasVanished && state.vanishAmount < 0.55) {
            state.decoyWasVanished = false;
            dynSquash.impulse(0.75 * cfg.squash);
            if (elapsed - state.lastPointerPhaseSfx > 0.35) {
              state.lastPointerPhaseSfx = elapsed;
              soundEngine.playGhostPhase(cfg.soundEnabled, true);
            }
            spawnEtherealWake(dynX.y, dynY.y, state.vanishDirX, state.vanishDirY, 1.0, 'reappear');
          }
        }

        const vanishRate = state.targetVanish > state.vanishAmount ? 9.0 : 3.6;
        state.vanishAmount = lerp(state.vanishAmount, state.targetVanish, Math.min(1, dt * vanishRate));

        if (state.pointerActive && idlePointerSec < 1.35) {
          state.targetGazeYaw = clamp((state.pointerX - dynX.y) / 130, -1, 1);
          state.targetGazePitch = clamp((state.pointerY - dynY.y) / 140, -0.65, 0.65);
        } else {
          state.gazeTimer -= dt;
          if (state.gazeTimer <= 0) {
            state.gazeIndex = (state.gazeIndex + 1) % gazeSequence.length;
            const step = gazeSequence[state.gazeIndex];
            state.targetGazeYaw = step.yaw;
            state.targetGazePitch = step.pitch;
            state.gazeTimer = step.hold + (Math.random() - 0.5) * 0.4;
          }
        }
      } else {
        state.decoyWasVanished = false;
        if (state.roamMode === 'idle') {
          dynX.setParams(1.95 * stiffMult, bounceDamping, 0.0);
          dynY.setParams(1.95 * stiffMult, bounceDamping, 0.0);
          dynZ.setParams(1.9 * stiffMult, bounceDamping, 0.0);

          state.vanishAmount = lerp(state.vanishAmount, 0, Math.min(1, dt * 8.5));
          if (cfg.autoRoam) {
            state.roamTimer -= dt;
          }

          state.gazeTimer -= dt;
          if (state.gazeTimer <= 0) {
            state.gazeIndex = (state.gazeIndex + 1) % gazeSequence.length;
            const step = gazeSequence[state.gazeIndex];
            state.targetGazeYaw = step.yaw;
            state.targetGazePitch = step.pitch;
            state.gazeTimer = step.hold + (Math.random() - 0.5) * 0.4;
            if (step.yaw > 0.4) {
              dynSquash.impulse(0.7 * cfg.squash);
              soundEngine.playJellyBounce(cfg.soundEnabled, 0.85);
            }
          }

          if (cfg.autoRoam && state.roamTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.26) {
              triggerSpoofSequence(vw, vh);
            } else {
              startPhantomVanish(vw, vh);
            }
          }
        } else if (state.roamMode === 'vanish-out') {
          state.warpElapsed += dt;
          const p = clamp(state.warpElapsed / state.warpDuration, 0, 1);
          state.vanishAmount = smoothstep(0, 1, p);

          const driftDist = p * p * 34;
          const curX = state.warpFromX + state.vanishDirX * driftDist;
          const curY = state.warpFromY + state.vanishDirY * driftDist;
          dynX.reset(curX);
          dynY.reset(curY);
          state.goalX = curX;
          state.goalY = curY;

          state.breadcrumbTimer -= dt;
          if (state.breadcrumbTimer <= 0) {
            state.breadcrumbTimer = 0.04;
            spawnEtherealWake(
              curX,
              curY,
              state.vanishDirX,
              state.vanishDirY,
              Math.pow(1.95, clamp(dynZ.y, -1, 1.1)),
              'trail'
            );
          }

          if (p >= 1) {
            state.roamMode = 'phantom-zip';
            state.warpElapsed = 0;
            state.warpDuration = 0.32;
            state.breadcrumbTimer = 0;
            state.warpFromX = curX;
            state.warpFromY = curY;
            state.warpFromZ = dynZ.y;
          }
        } else if (state.roamMode === 'phantom-zip') {
          state.vanishAmount = 1.0;
          state.warpElapsed += dt;
          const p = clamp(state.warpElapsed / state.warpDuration, 0, 1);
          const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

          const arcOffset = Math.sin(p * Math.PI) * 24;
          const perpX = -state.vanishDirY;
          const perpY = state.vanishDirX;

          const curX = lerp(state.warpFromX, state.pendingX, ease) + perpX * arcOffset;
          const curY = lerp(state.warpFromY, state.pendingY, ease) + perpY * arcOffset;
          const curZ = lerp(state.warpFromZ, state.pendingZ, ease);

          const prevX = dynX.y;
          const prevY = dynY.y;
          dynX.reset(curX);
          dynY.reset(curY);
          dynZ.reset(curZ);
          state.goalX = curX;
          state.goalY = curY;
          state.goalZ = curZ;

          state.breadcrumbTimer -= dt;
          if (state.breadcrumbTimer <= 0) {
            state.breadcrumbTimer = 0.026;
            spawnEtherealWake(
              curX,
              curY,
              curX - prevX || state.vanishDirX,
              curY - prevY || state.vanishDirY,
              Math.pow(1.95, clamp(curZ, -1, 1.1)) * 0.94,
              'trail'
            );
          }

          if (p >= 1) {
            state.roamMode = 'reappear';
            state.warpElapsed = 0;
            state.warpDuration = 0.52;
            state.goalX = state.pendingX;
            state.goalY = state.pendingY;
            state.goalZ = state.pendingZ;
            dynX.setParams(1.95 * stiffMult, bounceDamping, 0.0);
            dynY.setParams(1.95 * stiffMult, bounceDamping, 0.0);
            dynZ.setParams(1.9 * stiffMult, bounceDamping, 0.0);
            dynSquash.impulse(0.95 * cfg.squash);

            if (Math.random() < 0.6 && onConfigPatch) {
              const randPose =
                HAND_POSE_OPTIONS[Math.floor(Math.random() * HAND_POSE_OPTIONS.length)].id;
              onConfigPatch({ pose: randPose });
            }

            soundEngine.playGhostPhase(cfg.soundEnabled, true);
            spawnEtherealWake(
              state.pendingX,
              state.pendingY,
              state.vanishDirX,
              state.vanishDirY,
              Math.pow(1.95, clamp(state.pendingZ, -1, 1.1)),
              'reappear'
            );
          }
        } else if (state.roamMode === 'reappear') {
          state.warpElapsed += dt;
          const p = clamp(state.warpElapsed / state.warpDuration, 0, 1);
          const easeOut = 1 - Math.pow(1 - p, 2.6);
          state.vanishAmount = 1.0 - easeOut;
          state.targetGazeYaw = 0;
          state.targetGazePitch = 0;

          if (p >= 1) {
            state.vanishAmount = 0.0;
            state.roamMode = 'idle';
            state.roamTimer = 2.6 + Math.random() * 1.9;
            if (Math.random() < 0.8) spawnBubble('idle');
          }
        } else if (state.roamMode === 'spoof-prep') {
          state.vanishAmount = lerp(state.vanishAmount, 0, Math.min(1, dt * 10));
          state.roamTimer -= dt;
          state.targetGazeYaw = 0;
          state.targetGazePitch = -0.12;

          if (state.roamTimer <= 0) {
            dynX.setParams(2.35 * stiffMult, bounceDamping, 0.0);
            dynY.setParams(2.35 * stiffMult, bounceDamping, 0.0);
            dynZ.setParams(2.55 * stiffMult, bounceDamping, 0.0);
            state.goalX = state.pendingX;
            state.goalY = state.pendingY;
            state.goalZ = state.pendingZ;
            state.roamMode = 'spoof-lunge';
            state.roamTimer = 0.48;

            dynSquash.impulse(0.95 * cfg.squash);
            soundEngine.playSpoofLunge(cfg.soundEnabled);
            spawnEtherealWake(dynX.y, dynY.y, 0, -1, 0.9, 'spoof');
          }
        } else if (state.roamMode === 'spoof-lunge') {
          isSpoofClose = true;
          state.roamTimer -= dt;
          state.targetGazeYaw = 0;
          state.targetGazePitch = 0.05;

          if (state.roamTimer <= 0) {
            dynSquash.impulse(-0.95 * cfg.squash);
            spawnEtherealWake(dynX.y, dynY.y + 18, 0, 1, 1.4, 'spoof');
            spawnBubble('spoof');
            state.roamMode = 'spoof-hold';
            state.roamTimer = 1.75;
          }
        } else if (state.roamMode === 'spoof-hold') {
          isSpoofClose = true;
          state.roamTimer -= dt;
          state.targetGazeYaw = Math.sin(elapsed * 5.2) * 0.2;
          state.targetGazePitch = 0.04;

          if (state.roamTimer <= 0) {
            startPhantomVanish(vw, vh);
          }
        }
      }

      // 3. INTEGRASI FISIKA & LENGKUNGAN KAIN PENUH
      const isPhantomZipping =
        state.roamMode === 'phantom-zip' || state.roamMode === 'vanish-out';
      const posX = isPhantomZipping ? dynX.y : dynX.update(dt, state.goalX);
      const posY = isPhantomZipping ? dynY.y : dynY.update(dt, state.goalY);
      const posZ = isPhantomZipping ? dynZ.y : dynZ.update(dt, state.goalZ);

      const frameVelX = (posX - state.lastPosX) / Math.max(dt, 0.001);
      const frameVelY = (posY - state.lastPosY) / Math.max(dt, 0.001);
      state.lastPosX = posX;
      state.lastPosY = posY;

      const velX = isPhantomZipping ? frameVelX : dynX.yd;
      const velY = isPhantomZipping ? frameVelY : dynY.yd;
      const speed = Math.hypot(velX, velY);
      const speedZ = isPhantomZipping ? 0 : Math.abs(dynZ.yd);

      const velSmooth = Math.min(1, dt * 8.5);
      state.smoothVelX = lerp(state.smoothVelX, velX, velSmooth);
      state.smoothVelY = lerp(state.smoothVelY, velY, velSmooth);

      const jellySquash = clamp(dynSquash.update(dt, 0), -0.25, 0.28);
      const targetSpine = clamp(state.smoothVelX * 0.0022 * cfg.tilt, -1.2, 1.2);
      const spineBend = clamp(dynSpine.update(dt, targetSpine), -1.3, 1.3);

      const motionNorm = Math.max(clamp(speed / 450, 0, 1.3), state.angryBlend * 1.15);
      state.clothEnergy = lerp(state.clothEnergy, motionNorm, Math.min(1, dt * 5));
      state.clothPhase +=
        dt * (2.9 + state.clothEnergy * 3.8 + state.angryBlend * 2.2) * cfg.clothSpeed;
      state.clothFlutterPhase +=
        dt * (5.2 + state.clothEnergy * 5.5 + state.angryBlend * 4.0) * cfg.clothSpeed;

      const targetMidX = clamp(-state.smoothVelX * 0.015 * cfg.clothDrag, -14, 14);
      const targetTailX = clamp(-state.smoothVelX * 0.032 * cfg.clothDrag, -26, 26);
      const targetTailY = clamp(
        (-state.smoothVelY * 0.014 * cfg.clothDrag) - state.angryBlend * 4.2,
        -11,
        10
      );

      const clothMidX = clamp(dynClothMidX.update(dt, targetMidX), -16, 16);
      const clothTailX = clamp(dynClothTailX.update(dt, targetTailX), -28, 28);
      const clothTailY = clamp(dynClothTailY.update(dt, targetTailY), -12, 12);

      // 4. ANALISIS AUDIO REAL-TIME
      let audioVisemeKey = null;
      let audioEnergy = 0;
      const analyser = audioAnalyserRef ? audioAnalyserRef.current : null;

      if (analyser) {
        if (!freqData || freqData.length !== analyser.frequencyBinCount) {
          freqData = new Uint8Array(analyser.frequencyBinCount);
        }
        analyser.getByteFrequencyData(freqData);

        const binHz = (analyser.context.sampleRate || 44100) / (analyser.fftSize || 512);
        const bandAvg = (minHz, maxHz) => {
          const i0 = Math.max(0, Math.floor(minHz / binHz));
          const i1 = Math.min(freqData.length - 1, Math.ceil(maxHz / binHz));
          let sum = 0;
          let count = 0;
          for (let i = i0; i <= i1; i++) {
            sum += freqData[i];
            count += 1;
          }
          return count > 0 ? sum / count / 255 : 0;
        };

        const low = bandAvg(140, 460);
        const lowMid = bandAvg(460, 1050);
        const mid = bandAvg(1050, 2100);
        const high = bandAvg(2100, 3800);
        audioEnergy = clamp(low * 0.9 + lowMid * 1.2 + mid * 1.0 + high * 0.65, 0, 1.5);

        if (audioEnergy > 0.14) {
          if (high > lowMid * 0.92 && high > 0.12) audioVisemeKey = 'I';
          else if (lowMid > low * 1.05 && mid > 0.12) audioVisemeKey = 'A';
          else if (mid > lowMid * 0.95 && mid > 0.11) audioVisemeKey = 'E';
          else if (low > lowMid * 1.15) audioVisemeKey = 'U';
          else audioVisemeKey = 'O';
        }
      }

      // 5. RESOLUSI VISEME MULUT
      let desiredVisemeKey = 'CLOSED';
      let talkEnergy = 0;

      if (manualVowelRef.current) {
        desiredVisemeKey = manualVowelRef.current;
        talkEnergy = 1.0;
      } else if (audioVisemeKey) {
        desiredVisemeKey = audioVisemeKey;
        talkEnergy = clamp(audioEnergy, 0, 1);
      } else if (typingVisemeRef.current.energy > 0.05) {
        desiredVisemeKey = typingVisemeRef.current.key;
        talkEnergy = typingVisemeRef.current.energy;
      } else {
        if (activeEmotion === 'happy' || activeEmotion === 'wink') desiredVisemeKey = 'SMILE_CLOSED';
        else if (activeEmotion === 'angry') desiredVisemeKey = 'ANGRY_CLOSED';
        else if (activeEmotion === 'sleepy') desiredVisemeKey = 'SLEEPY_CLOSED';
        else if (activeEmotion === 'dark') desiredVisemeKey = 'DARK_IDLE';
        else desiredVisemeKey = 'CLOSED';
      }

      if (onLiveVisemeReport && now - state.lastReportTime > 85) {
        state.lastReportTime = now;
        onLiveVisemeReport(desiredVisemeKey, talkEnergy);
      }

      // 5B. POSE TANGAN STAGNAN & BERVARIASI
      if (state.roamMode === 'idle' && cfg.autoRoam) {
        state.poseChangeCooldown -= dt;
        if (state.poseChangeCooldown <= 0) {
          const curIdx = HAND_POSE_OPTIONS.findIndex((p) => p.id === cfg.pose);
          const nextIdx =
            (Math.max(0, curIdx) + 1 + Math.floor(Math.random() * 2)) % HAND_POSE_OPTIONS.length;
          state.poseChangeCooldown = 6.0 + Math.random() * 4.5;
          if (onConfigPatch) onConfigPatch({ pose: HAND_POSE_OPTIONS[nextIdx].id });
        }
      }

      let targetReachL = 0.0;
      let targetReachR = 0.0;
      let targetLiftL = 0.0;
      let targetLiftR = 0.0;
      let targetHipL = 0.0;
      let targetHipR = 0.0;

      if (state.roamMode === 'spoof-prep') {
        targetReachL = 0.0;
        targetReachR = 0.0;
      } else if (isSpoofClose) {
        targetReachL = 1.02;
        targetReachR = 1.02;
        targetLiftL = 0.9;
        targetLiftR = 0.9;
      } else if (activeEmotion === 'angry') {
        targetReachL = 0.96;
        targetReachR = 0.96;
        targetLiftL = 0.34 + Math.sin(elapsed * 10.5) * 0.14;
        targetLiftR = 0.34 + Math.cos(elapsed * 11.2) * 0.14;
      } else if (activeEmotion === 'sleepy' || activeEmotion === 'dark') {
        targetReachL = 0.0;
        targetReachR = 0.0;
      } else {
        switch (cfg.pose) {
          case 'right-up-left-hip':
            targetReachR = 0.96;
            targetLiftR = 0.78;
            targetReachL = 0.94;
            targetHipL = 1.0;
            break;
          case 'left-up-right-hip':
            targetReachL = 0.96;
            targetLiftL = 0.78;
            targetReachR = 0.94;
            targetHipR = 1.0;
            break;
          case 'both-hips':
            targetReachL = 0.94;
            targetReachR = 0.94;
            targetHipL = 1.0;
            targetHipR = 1.0;
            break;
          case 'cheer':
            targetReachL = 0.96;
            targetReachR = 0.96;
            targetLiftL = 0.65;
            targetLiftR = 0.65;
            break;
          case 'wave-right':
            targetReachL = 0.0;
            targetReachR = 0.95;
            targetLiftR = 0.58 + Math.sin(elapsed * 4.2) * 0.22;
            break;
          case 'rest':
          default:
            targetReachL = 0.0;
            targetReachR = 0.0;
            break;
        }
      }

      const armMult = clamp(cfg.armReach, 0, 1.5);
      const armReachL = clamp(dynArmReachL.update(dt, targetReachL * armMult), 0, 1.4);
      const armReachR = clamp(dynArmReachR.update(dt, targetReachR * armMult), 0, 1.4);
      const armLiftL = clamp(dynArmLiftL.update(dt, targetLiftL), -0.9, 1.25);
      const armLiftR = clamp(dynArmLiftR.update(dt, targetLiftR), -0.9, 1.25);
      const armHipL = clamp(dynArmHipL.update(dt, targetHipL), 0, 1);
      const armHipR = clamp(dynArmHipR.update(dt, targetHipR), 0, 1);

      // 6. Tatapan mata & kedipan natural
      const speechFocusYaw = talkEnergy > 0.2 ? Math.sin(elapsed * 4.5) * 0.14 : state.targetGazeYaw;
      const speechFocusPitch = talkEnergy > 0.2 ? -0.05 : state.targetGazePitch;
      const gazeLerp = Math.min(1, dt * 8.5);
      state.currentGazeYaw = lerp(state.currentGazeYaw, speechFocusYaw, gazeLerp);
      state.currentGazePitch = lerp(state.currentGazePitch, speechFocusPitch, gazeLerp);

      let blinkScaleY = 1.0;
      if (state.blinkPhase >= 0) {
        state.blinkPhase += dt * 5.8;
        if (state.blinkPhase >= 1.0) {
          if (state.pendingDoubleBlink) {
            state.pendingDoubleBlink = false;
            state.blinkPhase = 0.0;
          } else {
            state.blinkPhase = -1;
            state.blinkCooldown = 2.1 + Math.random() * 2.8;
          }
        } else {
          const bp = state.blinkPhase;
          const closeAmt = bp < 0.42 ? smoothstep(0, 0.42, bp) : 1.0 - smoothstep(0.42, 1.0, bp);
          blinkScaleY = 1.0 - closeAmt * 0.92;
        }
      } else if (cfg.autoBlink) {
        state.blinkCooldown -= dt;
        if (state.blinkCooldown <= 0 && !isSpoofClose && activeEmotion !== 'sleepy') {
          state.blinkPhase = 0.0;
          state.pendingDoubleBlink = Math.random() < 0.24;
        }
      }

      // 7. Render Frame Pixel Sprite Utama
      const clampedZ = clamp(posZ, -0.95, 1.15);
      const depthScale = Math.pow(1.98, clampedZ) * clamp(cfg.scale, 0.4, 1.8);
      const fogFactor = clampedZ < 0 ? clamp(-clampedZ * 0.42, 0, 0.42) : 0;
      const auraRgb = hexToRgb(cfg.auraColor || '#38BDF8');
      const bgRgb = hexToRgb(cfg.bgColor || '#181C33');
      const palette = buildRetroGhostPalette(
        currentRgb,
        fogFactor,
        state.angryBlend,
        state.darkBlend,
        auraRgb,
        bgRgb
      );

      const floatT = elapsed * cfg.floatSpeed;
      const floatBob =
        (Math.sin(floatT * 2.6) * 3.1 + Math.abs(Math.sin(floatT * 1.3)) * 1.3) * cfg.floatAmp -
        state.angryBlend * 5.2;

      renderGhostPixelFrame({
        t: elapsed,
        bobOffset: floatBob,
        spineBend,
        clothMidX,
        clothTailX,
        clothTailY,
        clothPhase: state.clothPhase,
        clothFlutterPhase: state.clothFlutterPhase,
        clothEnergy: state.clothEnergy,
        clothWaveMult: cfg.clothWave,
        armReachL,
        armReachR,
        armLiftL,
        armLiftR,
        armHipL,
        armHipR,
        vanishAmount: state.vanishAmount,
        vanishDirX: state.vanishDirX,
        vanishDirY: state.vanishDirY,
        gazeYaw: state.currentGazeYaw,
        gazePitch: state.currentGazePitch,
        blinkScaleY,
        emotion: activeEmotion,
        angryBlend: state.angryBlend,
        eyeGlowWhite: cfg.eyeGlowWhite,
        mouthEnabled: cfg.mouthEnabled,
        mouthKey: desiredVisemeKey,
        palette,
      });

      // 8. Transformasi Squash & Stretch Empuk
      const vanishStretch = state.vanishAmount * 0.16;
      const dashStretch = clamp(speed / 2400, 0, 0.14) + vanishStretch;
      const angryLiftStretch = state.angryBlend * 0.055;
      const tiltDeg =
        state.vanishAmount > 0.65
          ? clamp(state.smoothVelX * 0.012 * cfg.tilt, -14, 14)
          : clamp((state.smoothVelX * 0.02 + spineBend * 3.5) * cfg.tilt, -22, 22);
      const scaleX = depthScale * (1 - jellySquash * 0.55 + dashStretch * 0.65 - angryLiftStretch * 0.45);
      const scaleY = depthScale * (1 + jellySquash * 0.72 - dashStretch * 0.35 + angryLiftStretch);

      const vanishBlurPx = Math.pow(state.vanishAmount, 0.85) * 5.2;
      const wrapperOpacity = smoothstep(0.97, 0.04, state.vanishAmount);
      const filterParts = [];
      if (vanishBlurPx > 0.06) {
        filterParts.push(`blur(${vanishBlurPx.toFixed(2)}px)`);
      }
      if (state.angryBlend > 0.03 && wrapperOpacity > 0.05 && cfg.auraHeat > 0.05) {
        const glowAmt = state.angryBlend * wrapperOpacity * Math.min(1.4, cfg.auraHeat);
        filterParts.push(
          `drop-shadow(0 0 ${(11 * glowAmt).toFixed(1)}px rgba(${auraRgb[0]}, ${auraRgb[1]}, ${auraRgb[2]}, ${(0.62 * glowAmt).toFixed(2)}))`
        );
      }

      wrapper.style.opacity = wrapperOpacity.toFixed(3);
      wrapper.style.filter = filterParts.length > 0 ? filterParts.join(' ') : 'none';
      wrapper.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      wrapper.style.zIndex = clampedZ > 0.35 ? '25' : '20';

      // 9. REAL MOTION BLUR HALUS
      const slot = historyBuffers[historyHead];
      if (slot.ctx) {
        slot.ctx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
        if (state.vanishAmount < 0.96) {
          slot.ctx.drawImage(canvas, 0, 0);
        }
      }
      slot.x = posX;
      slot.y = posY;
      slot.rot = (tiltDeg * Math.PI) / 180;
      slot.sx = scaleX;
      slot.sy = scaleY;
      slot.speed = speed + speedZ * 420 + (state.vanishAmount > 0.06 ? 480 : 0);
      slot.valid = state.vanishAmount < 0.96;
      historyHead = (historyHead + 1) % HISTORY_FRAMES;

      const blurMult = clamp(cfg.motionBlur, 0, 2.5);
      if (blurCtx && blurCanvas) {
        const totalMotion =
          speed +
          speedZ * 420 +
          (state.vanishAmount > 0.02 && state.vanishAmount < 0.96
            ? 520 * Math.sin(state.vanishAmount * Math.PI)
            : 0);
        const motionFade = smoothstep(95, 290, totalMotion) * blurMult;
        const angryUpBlur =
          state.angryBlend * smoothstep(0.8, 0.1, state.vanishAmount) * cfg.auraHeat;

        if (motionFade > 0.01 || angryUpBlur > 0.02) {
          blurCtx.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
          blurHadPixels = true;
          blurCtx.imageSmoothingEnabled = true;

          const basePx = vw >= 640 ? 248 : 216;
          const invB = 1 / BLUR_PIXEL_RATIO;
          const drawDim = basePx * invB;

          if (motionFade > 0.01) {
            const subSteps = 14;
            for (let age = 1; age < HISTORY_FRAMES - 1; age++) {
              const idxA = (historyHead - 1 - age + HISTORY_FRAMES) % HISTORY_FRAMES;
              const idxB = (historyHead - age + HISTORY_FRAMES) % HISTORY_FRAMES;
              const snapA = historyBuffers[idxA];
              const snapB = historyBuffers[idxB];
              if (!snapA.valid || !snapB.valid) continue;

              for (let s = 0; s < subSteps; s++) {
                const frac = s / subSteps;
                const ix = lerp(snapA.x, snapB.x, frac);
                const iy = lerp(snapA.y, snapB.y, frac);
                const irot = lerp(snapA.rot, snapB.rot, frac);
                const isx = lerp(snapA.sx, snapB.sx, frac);
                const isy = lerp(snapA.sy, snapB.sy, frac);

                const continuousAge = age - frac;
                const falloff = Math.pow(1 - continuousAge / HISTORY_FRAMES, 1.85);
                const alpha = clamp(motionFade * (totalMotion / 1250) * falloff * 0.048, 0, 0.075);
                if (alpha < 0.003) continue;

                blurCtx.save();
                blurCtx.globalAlpha = alpha;
                blurCtx.translate(ix * invB, iy * invB);
                blurCtx.rotate(irot);
                blurCtx.scale(isx, isy);
                blurCtx.drawImage(snapA.canvas, -drawDim * 0.5, -drawDim * 0.5, drawDim, drawDim);
                blurCtx.restore();
              }
            }
          }

          if (angryUpBlur > 0.02 && blueTintCtx) {
            blueTintCtx.globalCompositeOperation = 'source-over';
            blueTintCtx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
            blueTintCtx.drawImage(canvas, 0, 0);
            blueTintCtx.globalCompositeOperation = 'source-atop';
            blueTintCtx.fillStyle = `rgba(${auraRgb[0]}, ${auraRgb[1]}, ${auraRgb[2]}, 0.72)`;
            blueTintCtx.fillRect(0, 0, GRID_SIZE, GRID_SIZE);
            blueTintCtx.globalCompositeOperation = 'source-over';

            const microLayers = 22;
            const driftPulse = (elapsed * 3.6) % 1;

            blurCtx.save();
            blurCtx.globalCompositeOperation = 'lighter';
            for (let k = 0; k < microLayers; k++) {
              const frac = (k + driftPulse * 0.35) / microLayers;
              const liftPx = frac * 46 * depthScale;
              const swayPx = Math.sin(elapsed * 9 + frac * 4.5) * 1.6 * depthScale;
              const env = Math.sin(frac * Math.PI) * Math.pow(1 - frac, 1.15);
              const alpha = env * 0.068 * angryUpBlur;
              if (alpha < 0.003) continue;

              blurCtx.save();
              blurCtx.globalAlpha = alpha;
              blurCtx.translate((posX + swayPx) * invB, (posY - liftPx) * invB);
              blurCtx.rotate((tiltDeg * Math.PI) / 180);
              blurCtx.scale(scaleX * (1 + frac * 0.05), scaleY * (1 + frac * 0.24));
              blurCtx.drawImage(blueTintCanvas, -drawDim * 0.5, -drawDim * 0.5, drawDim, drawDim);
              blurCtx.restore();
            }
            blurCtx.restore();
          }
        } else if (blurHadPixels) {
          blurCtx.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
          blurHadPixels = false;
        }
      }

      // 10. Posisikan Speech Bubble
      if (bubbleWrapRef.current && activeBubbleMetaRef.current) {
        const isWide = vw >= 640;
        const bubbleW = isWide ? 236 : 212;
        const bubbleH = isWide ? 105 : 95;
        const tailSide = activeBubbleMetaRef.current.tailSide === 'right' ? 'right' : 'left';
        const tipRatioX =
          tailSide === 'right'
            ? RETRO_BUBBLE_MASKS.tipRightRatioX
            : RETRO_BUBBLE_MASKS.tipLeftRatioX;

        const bubbleScale = clamp(depthScale, 0.48, 1.32);
        const headOffset = 68 * depthScale;

        const anchorX = posX + (tailSide === 'left' ? 12 : -12) * depthScale;
        const anchorY = posY - headOffset;

        const scaledLeftOverhang = bubbleW * tipRatioX * bubbleScale;
        const scaledRightOverhang = bubbleW * (1 - tipRatioX) * bubbleScale;
        const minAnchorX = 12 + scaledLeftOverhang;
        const maxAnchorX = vw - 12 - scaledRightOverhang;
        const clampedAnchorX = clamp(anchorX, minAnchorX, Math.max(minAnchorX, maxAnchorX));

        const scaledH = bubbleH * bubbleScale;
        const minAnchorY = 12 + scaledH;
        const maxAnchorY = vh - 60;
        const clampedAnchorY = clamp(anchorY, minAnchorY, Math.max(minAnchorY, maxAnchorY));

        const finalBx = clampedAnchorX - bubbleW * tipRatioX;
        const finalBy = clampedAnchorY - bubbleH;
        const bubbleDepthOpacity = clampedZ < -0.15 ? Math.max(0.68, 1 + clampedZ * 0.28) : 1;

        bubbleWrapRef.current.style.opacity = bubbleDepthOpacity.toFixed(2);
        bubbleWrapRef.current.style.transform = `translate3d(${finalBx.toFixed(1)}px, ${finalBy.toFixed(1)}px, 0) scale(${bubbleScale.toFixed(3)})`;
      }

      // 11. Update & gambar jejak kabut, breadcrumbs, aura biru & kelelawar belakang
      updateAndDrawEtherealMist(
        dt,
        elapsed,
        posX,
        posY,
        depthScale,
        state.angryBlend,
        state.vanishAmount
      );
      if (fxCtx && state.darkBlend > 0.015) {
        if (!fxHadPixels) {
          fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
          fxHadPixels = true;
        }
        drawOrbitingBats(fxCtx, {
          elapsed,
          ghostX: posX,
          ghostY: posY,
          depthScale,
          darkBlend: state.darkBlend,
          vanishAmount: state.vanishAmount,
          layer: 'back',
        });
      }

      // 12. RENDER MATA SMOOTH ANTI-ALIASED + TAIL FIRE + FRONT BATS
      if (eyeGlowCtx && eyeGlowCanvas) {
        const sf = state.smoothFace;
        const eyeAlpha = state.vanishAmount >= 0.68 ? 0 : sf.faceOpacity;
        const hasFrontBats = state.darkBlend > 0.015 && state.vanishAmount < 0.72;

        if (eyeAlpha > 0.01 || hasFrontBats) {
          eyeGlowCtx.clearRect(0, 0, eyeGlowCanvas.width, eyeGlowCanvas.height);
          eyeGlowHadPixels = true;
          eyeGlowCtx.imageSmoothingEnabled = true;

          if (eyeAlpha > 0.01) {
            const basePx = vw >= 640 ? 248 : 216;
            const spriteToPx = basePx / GRID_SIZE;
            const radRot = (tiltDeg * Math.PI) / 180;

            const activeStyle =
              cfg.eyeStyle && cfg.eyeStyle !== 'auto'
                ? cfg.eyeStyle
                : sf.emotion === 'angry' && (cfg.eyeGlowWhite || cfg.eyeTailFire)
                  ? 'sharp'
                  : 'auto';

            const isGlowOn = Boolean(cfg.eyeGlowWhite);
            const isTailFireOn = Boolean(cfg.eyeTailFire);
            const rawEyeColor = cfg.eyeColor;
            const rawEyeGlowColor = cfg.eyeGlowColor;
            const eyeScaleMult = clamp(cfg.eyeScale, 0.5, 1.8);
            const eyeSpacingMult = clamp(cfg.eyeSpacing, 0.6, 1.6);
            const glowMult = clamp(cfg.glowIntensity, 0, 2.5);
            const fireLenMult = clamp(cfg.fireLength, 0.2, 2.5);
            const fireIntMult = clamp(cfg.fireIntensity, 0.1, 2.5);

            let coreRgb = [18, 22, 42];
            let ambientRgb = [56, 189, 248];
            let isWhiteCore = false;

            if (rawEyeColor && rawEyeColor !== 'auto') {
              const parsed = hexToRgb(rawEyeColor);
              const isNearlyWhite = parsed[0] > 235 && parsed[1] > 235 && parsed[2] > 235;
              if (isNearlyWhite) {
                isWhiteCore = true;
                coreRgb = [255, 255, 255];
              } else {
                coreRgb = isGlowOn
                  ? [
                      Math.round(lerp(parsed[0], 255, 0.62)),
                      Math.round(lerp(parsed[1], 255, 0.62)),
                      Math.round(lerp(parsed[2], 255, 0.62)),
                    ]
                  : parsed;
              }
            } else if (isGlowOn) {
              isWhiteCore = true;
              coreRgb = [255, 255, 255];
            } else if (sf.emotion === 'dark') {
              coreRgb = [6, 8, 16];
            }

            if (rawEyeGlowColor && rawEyeGlowColor !== 'auto') {
              ambientRgb = hexToRgb(rawEyeGlowColor);
            } else if (rawEyeColor && rawEyeColor !== 'auto') {
              const parsed = hexToRgb(rawEyeColor);
              const isNearlyWhite = parsed[0] > 235 && parsed[1] > 235 && parsed[2] > 235;
              ambientRgb = isNearlyWhite ? [56, 189, 248] : parsed;
            }

            const coreCss = `rgb(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]})`;
            const eyeSpacing = (activeStyle === 'sharp' ? 6.8 : 5.4) * eyeSpacingMult;

            eyeGlowCtx.save();
            eyeGlowCtx.globalAlpha = eyeAlpha;
            if (vanishBlurPx > 0.08) {
              eyeGlowCtx.filter = `blur(${vanishBlurPx.toFixed(2)}px)`;
            }
            eyeGlowCtx.translate(posX, posY);
            eyeGlowCtx.rotate(radRot);
            eyeGlowCtx.scale(scaleX * spriteToPx, scaleY * spriteToPx);
            eyeGlowCtx.translate(-GRID_SIZE * 0.5, -GRID_SIZE * 0.5);

            const traceSmoothEyePath = (ecx, ecy, isLeft) => {
              const dirSign = isLeft ? -1 : 1;
              eyeGlowCtx.beginPath();

              if (activeStyle === 'sharp') {
                const inX = ecx - dirSign * 5.8 * eyeScaleMult;
                const inY = ecy + 2.5 * eyeScaleMult;
                const outX = ecx + dirSign * 6.6 * eyeScaleMult;
                const outY = ecy - 2.9 * sf.blinkScaleY * eyeScaleMult;
                const midX = ecx + dirSign * 0.4 * eyeScaleMult;
                const topY = ecy - 2.45 * sf.blinkScaleY * eyeScaleMult;
                const botY = ecy + 2.35 * sf.blinkScaleY * eyeScaleMult;

                eyeGlowCtx.moveTo(inX, inY);
                eyeGlowCtx.quadraticCurveTo(midX - dirSign * 0.6 * eyeScaleMult, topY, outX, outY);
                eyeGlowCtx.quadraticCurveTo(midX + dirSign * 1.1 * eyeScaleMult, botY, inX, inY);
                eyeGlowCtx.closePath();
                return {
                  tipX: outX,
                  tipY: outY,
                  rx: 6.2 * eyeScaleMult,
                  ry: 2.8 * sf.blinkScaleY * eyeScaleMult,
                };
              }

              if (activeStyle === 'flat') {
                const w = 4.1 * eyeScaleMult;
                const h = Math.max(0.75, 1.15 * sf.blinkScaleY * eyeScaleMult);
                eyeGlowCtx.roundRect(ecx - w, ecy - h, w * 2, h * 2, h);
                return { tipX: ecx + dirSign * w, tipY: ecy, rx: w, ry: h };
              }

              if (activeStyle === 'halflid') {
                const rx = 4.3 * eyeScaleMult;
                const ry = Math.max(0.9, 3.85 * sf.blinkScaleY * eyeScaleMult);
                eyeGlowCtx.ellipse(ecx, ecy - 0.3, rx, ry, 0, 0, Math.PI, false);
                eyeGlowCtx.closePath();
                return { tipX: ecx + dirSign * rx, tipY: ecy - 0.3, rx, ry };
              }

              if (activeStyle === 'happyarc') {
                const rx = 4.1 * eyeScaleMult;
                const ry = Math.max(0.9, 3.8 * sf.blinkScaleY * eyeScaleMult);
                eyeGlowCtx.ellipse(ecx, ecy + 0.8, rx, ry, 0, Math.PI, 0, false);
                eyeGlowCtx.closePath();
                return { tipX: ecx + dirSign * rx, tipY: ecy + 0.4, rx, ry };
              }

              if (activeStyle === 'pill') {
                const w = 3.05 * eyeScaleMult;
                const h = Math.max(1.0, 4.9 * sf.blinkScaleY * eyeScaleMult);
                eyeGlowCtx.roundRect(ecx - w, ecy - h, w * 2, h * 2, w);
                return { tipX: ecx + dirSign * w, tipY: ecy - h * 0.35, rx: w, ry: h };
              }

              if (activeStyle === 'crescent') {
                const rx = 3.85 * eyeScaleMult;
                const ry = Math.max(0.95, 3.85 * sf.blinkScaleY * eyeScaleMult);
                const cutDir = sf.gazeYaw < -0.15 ? 1 : -1;
                eyeGlowCtx.beginPath();
                if (cutDir < 0) {
                  eyeGlowCtx.moveTo(ecx - rx * 0.25, ecy - ry);
                  eyeGlowCtx.bezierCurveTo(
                    ecx + rx * 1.15,
                    ecy - ry * 0.85,
                    ecx + rx * 1.15,
                    ecy + ry * 0.85,
                    ecx - rx * 0.25,
                    ecy + ry
                  );
                  eyeGlowCtx.bezierCurveTo(
                    ecx + rx * 0.38,
                    ecy + ry * 0.45,
                    ecx + rx * 0.38,
                    ecy - ry * 0.45,
                    ecx - rx * 0.25,
                    ecy - ry
                  );
                } else {
                  eyeGlowCtx.moveTo(ecx + rx * 0.25, ecy - ry);
                  eyeGlowCtx.bezierCurveTo(
                    ecx - rx * 1.15,
                    ecy - ry * 0.85,
                    ecx - rx * 1.15,
                    ecy + ry * 0.85,
                    ecx + rx * 0.25,
                    ecy + ry
                  );
                  eyeGlowCtx.bezierCurveTo(
                    ecx - rx * 0.38,
                    ecy + ry * 0.45,
                    ecx - rx * 0.38,
                    ecy - ry * 0.45,
                    ecx + rx * 0.25,
                    ecy - ry
                  );
                }
                eyeGlowCtx.closePath();
                return { tipX: ecx + dirSign * rx * 0.85, tipY: ecy - ry * 0.3, rx, ry };
              }

              const isDarkMode = rawEyeColor === 'auto' && !isGlowOn && sf.emotion === 'dark';
              let rx = (isDarkMode ? 3.4 : 3.2) * eyeScaleMult;
              let ry = Math.max(
                0.85,
                (sf.emotion === 'angry' ? 4.65 : isDarkMode ? 5.0 : 5.1) *
                  sf.blinkScaleY *
                  eyeScaleMult
              );
              if (activeStyle === 'curious') {
                rx = (isLeft ? 2.85 : 4.15) * eyeScaleMult;
                ry = Math.max(0.85, (isLeft ? 3.65 : 4.75) * sf.blinkScaleY * eyeScaleMult);
              }

              if (activeStyle === 'auto' && sf.emotion === 'angry') {
                const topInnerY = ecy - ry * 0.12;
                const topOuterY = ecy - ry * 0.92;
                eyeGlowCtx.moveTo(ecx - dirSign * rx, topInnerY);
                eyeGlowCtx.lineTo(ecx + dirSign * rx, topOuterY);
                eyeGlowCtx.bezierCurveTo(
                  ecx + dirSign * rx * 1.12,
                  ecy + ry * 0.72,
                  ecx + dirSign * rx * 0.35,
                  ecy + ry * 1.05,
                  ecx,
                  ecy + ry * 1.02
                );
                eyeGlowCtx.bezierCurveTo(
                  ecx - dirSign * rx * 0.45,
                  ecy + ry * 1.0,
                  ecx - dirSign * rx * 1.05,
                  ecy + ry * 0.55,
                  ecx - dirSign * rx,
                  topInnerY
                );
                eyeGlowCtx.closePath();
                return { tipX: ecx + dirSign * rx, tipY: topOuterY, rx, ry };
              }

              eyeGlowCtx.ellipse(ecx, ecy, rx, ry, 0, 0, Math.PI * 2);
              return { tipX: ecx + dirSign * rx * 0.92, tipY: ecy - ry * 0.32, rx, ry };
            };

            for (let e = 0; e < 2; e++) {
              const isLeft = e === 0;
              const dirSign = isLeft ? -1 : 1;
              const ecx = sf.faceCenterX + dirSign * eyeSpacing;
              const ecy =
                activeStyle === 'curious'
                  ? sf.faceCenterY + (isLeft ? 0.9 : -0.7)
                  : sf.faceCenterY;

              const isSleepyCurve = activeStyle === 'auto' && sf.emotion === 'sleepy';
              const isWinkCurve = activeStyle === 'auto' && sf.emotion === 'wink' && !isLeft;

              if (isSleepyCurve || isWinkCurve) {
                eyeGlowCtx.save();
                eyeGlowCtx.lineCap = 'round';
                eyeGlowCtx.lineJoin = 'round';
                eyeGlowCtx.lineWidth = 1.9 * eyeScaleMult;
                eyeGlowCtx.strokeStyle = coreCss;

                if ((isGlowOn || isTailFireOn) && glowMult > 0.05) {
                  eyeGlowCtx.shadowColor = `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0.85)`;
                  eyeGlowCtx.shadowBlur = 7 * glowMult;
                }

                eyeGlowCtx.beginPath();
                if (isSleepyCurve) {
                  eyeGlowCtx.moveTo(ecx - 3.3 * eyeScaleMult, ecy + 1.0);
                  eyeGlowCtx.quadraticCurveTo(ecx, ecy + 3.8 * eyeScaleMult, ecx + 3.3 * eyeScaleMult, ecy + 1.0);
                } else {
                  eyeGlowCtx.moveTo(ecx + 2.6 * eyeScaleMult, ecy - 2.3 * eyeScaleMult);
                  eyeGlowCtx.lineTo(ecx - 2.4 * eyeScaleMult, ecy + 0.1);
                  eyeGlowCtx.lineTo(ecx + 2.6 * eyeScaleMult, ecy + 2.2 * eyeScaleMult);
                }
                eyeGlowCtx.stroke();
                eyeGlowCtx.restore();
                continue;
              }

              // A. Natural Integrated Fire Tail
              if (isTailFireOn && fireIntMult > 0.05) {
                const info = traceSmoothEyePath(ecx, ecy, isLeft);
                const rootX = lerp(ecx, info.tipX, 0.55);
                const rootY = lerp(ecy, info.tipY, 0.65);
                const windLagX = clamp(clothMidX * 0.22, -4.0, 4.0);

                eyeGlowCtx.save();
                eyeGlowCtx.globalCompositeOperation = 'lighter';

                const strands = [
                  {
                    len: 15.5 * fireLenMult,
                    lift: 12.2 * fireLenMult,
                    maxR: 2.35 * eyeScaleMult,
                    speed: 11.5,
                    freq: 5.5,
                    phase: 0.0,
                    alpha: 0.34,
                  },
                  {
                    len: 12.0 * fireLenMult,
                    lift: 9.4 * fireLenMult,
                    maxR: 1.85 * eyeScaleMult,
                    speed: 14.5,
                    freq: 7.2,
                    phase: 2.1,
                    alpha: 0.32,
                  },
                  {
                    len: 8.8 * fireLenMult,
                    lift: 14.0 * fireLenMult,
                    maxR: 1.45 * eyeScaleMult,
                    speed: 17.0,
                    freq: 8.5,
                    phase: 4.2,
                    alpha: 0.28,
                  },
                ];

                for (let st = 0; st < strands.length; st++) {
                  const fl = strands[st];
                  const samples = 15;
                  for (let k = 0; k < samples; k++) {
                    const u = k / (samples - 1);
                    const wave =
                      Math.sin(u * fl.freq - elapsed * fl.speed + fl.phase + e * 1.5) *
                      1.35 *
                      Math.pow(u, 0.85);
                    const px =
                      rootX +
                      dirSign * (u * fl.len) +
                      windLagX * Math.pow(u, 1.35) +
                      wave * 0.28;
                    const py = rootY - Math.pow(u, 1.28) * fl.lift + wave * 0.65;

                    const rad = Math.max(
                      0.35,
                      fl.maxR * Math.pow(1 - u, 0.82) * (0.85 + 0.15 * sf.blinkScaleY)
                    );
                    const a = clamp(fl.alpha * Math.pow(1 - u, 1.15) * fireIntMult, 0, 0.85);
                    if (a <= 0.008) continue;

                    const hotMix = Math.pow(1 - u, 2.2);
                    const rF = Math.round(lerp(ambientRgb[0], isWhiteCore ? 255 : coreRgb[0], hotMix));
                    const gF = Math.round(lerp(ambientRgb[1], isWhiteCore ? 255 : coreRgb[1], hotMix));
                    const bF = Math.round(lerp(ambientRgb[2], isWhiteCore ? 255 : coreRgb[2], hotMix));

                    const puffGrad = eyeGlowCtx.createRadialGradient(
                      px,
                      py,
                      rad * 0.08,
                      px,
                      py,
                      rad * 1.65
                    );
                    puffGrad.addColorStop(0.0, `rgba(${rF}, ${gF}, ${bF}, ${a.toFixed(3)})`);
                    puffGrad.addColorStop(
                      0.48,
                      `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${(a * 0.55).toFixed(3)})`
                    );
                    puffGrad.addColorStop(
                      1.0,
                      `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0)`
                    );

                    eyeGlowCtx.fillStyle = puffGrad;
                    eyeGlowCtx.beginPath();
                    eyeGlowCtx.arc(px, py, rad * 1.65, 0, Math.PI * 2);
                    eyeGlowCtx.fill();
                  }
                }

                for (let w = 0; w < 4; w++) {
                  const wp = (elapsed * (1.65 + w * 0.35) + w * 0.27 + e * 0.45) % 1;
                  const wx =
                    info.tipX +
                    dirSign * (4.0 + wp * 11.5 * fireLenMult) +
                    windLagX * wp +
                    Math.sin(elapsed * 8.5 + w * 2.1) * 1.15;
                  const wy = info.tipY - (2.2 + wp * 11.5 * fireLenMult);
                  const wr = (1.35 - wp * 0.95) * eyeScaleMult;
                  const wa = clamp(Math.sin(wp * Math.PI) * 0.45 * fireIntMult, 0, 0.9);
                  if (wr > 0.2 && wa > 0.01) {
                    const spGrad = eyeGlowCtx.createRadialGradient(wx, wy, 0.1, wx, wy, wr * 1.7);
                    spGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(wa * 0.9).toFixed(3)})`);
                    spGrad.addColorStop(
                      0.45,
                      `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${(wa * 0.65).toFixed(3)})`
                    );
                    spGrad.addColorStop(
                      1.0,
                      `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0)`
                    );
                    eyeGlowCtx.fillStyle = spGrad;
                    eyeGlowCtx.beginPath();
                    eyeGlowCtx.arc(wx, wy, wr * 1.7, 0, Math.PI * 2);
                    eyeGlowCtx.fill();
                  }
                }

                eyeGlowCtx.restore();
              }

              // B. Ambient White -> Smooth Blue Glow
              if ((isGlowOn || isTailFireOn) && glowMult > 0.02) {
                const info = traceSmoothEyePath(ecx, ecy, isLeft);
                const ambientRad = Math.max(info.rx, info.ry) * (1.7 + glowMult * 0.85);
                const ambGrad = eyeGlowCtx.createRadialGradient(
                  ecx,
                  ecy,
                  Math.min(info.rx, info.ry) * 0.2,
                  ecx,
                  ecy,
                  ambientRad
                );
                ambGrad.addColorStop(
                  0.0,
                  isWhiteCore
                    ? `rgba(255, 255, 255, ${clamp(0.55 * glowMult, 0, 0.9).toFixed(3)})`
                    : `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${clamp(0.5 * glowMult, 0, 0.85).toFixed(3)})`
                );
                ambGrad.addColorStop(
                  0.42,
                  `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${clamp(0.32 * glowMult, 0, 0.7).toFixed(3)})`
                );
                ambGrad.addColorStop(
                  0.78,
                  `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${clamp(0.1 * glowMult, 0, 0.35).toFixed(3)})`
                );
                ambGrad.addColorStop(
                  1.0,
                  `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0)`
                );

                eyeGlowCtx.save();
                eyeGlowCtx.fillStyle = ambGrad;
                eyeGlowCtx.beginPath();
                eyeGlowCtx.arc(ecx, ecy, ambientRad, 0, Math.PI * 2);
                eyeGlowCtx.fill();
                eyeGlowCtx.restore();
              }

              // C. Core Smooth Anti-Aliased Eye Shape
              eyeGlowCtx.save();
              const info = traceSmoothEyePath(ecx, ecy, isLeft);
              if ((isGlowOn || isTailFireOn) && glowMult > 0.05) {
                eyeGlowCtx.shadowColor = `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, 0.92)`;
                eyeGlowCtx.shadowBlur = 5.5 * glowMult;
              }
              eyeGlowCtx.fillStyle = coreCss;
              eyeGlowCtx.fill();

              const isDarkVoidEyes =
                rawEyeColor === 'auto' && !isGlowOn && !isTailFireOn && sf.emotion === 'dark';
              const showGlints =
                !isGlowOn &&
                !isTailFireOn &&
                !isWhiteCore &&
                !isDarkVoidEyes &&
                (activeStyle === 'auto' || activeStyle === 'curious') &&
                sf.blinkScaleY > 0.45;

              if (showGlints) {
                eyeGlowCtx.shadowBlur = 0;
                const glint1X = ecx - info.rx * 0.28 + sf.gazeYaw * 0.65;
                const glint1Y = ecy - info.ry * 0.32 + sf.gazePitch * 0.55;
                eyeGlowCtx.fillStyle = 'rgba(244, 248, 255, 0.94)';
                eyeGlowCtx.beginPath();
                eyeGlowCtx.arc(glint1X, glint1Y, 1.05 * eyeScaleMult, 0, Math.PI * 2);
                eyeGlowCtx.fill();

                if (sf.emotion !== 'angry' && sf.blinkScaleY > 0.65) {
                  const glint2X = ecx + info.rx * 0.28 + sf.gazeYaw * 0.35;
                  const glint2Y = ecy + info.ry * 0.35 + sf.gazePitch * 0.35;
                  eyeGlowCtx.fillStyle = 'rgba(186, 206, 255, 0.8)';
                  eyeGlowCtx.beginPath();
                  eyeGlowCtx.arc(glint2X, glint2Y, 0.65 * eyeScaleMult, 0, Math.PI * 2);
                  eyeGlowCtx.fill();
                }
              }
              eyeGlowCtx.restore();
            }

            eyeGlowCtx.restore();
          }

          if (hasFrontBats) {
            drawOrbitingBats(eyeGlowCtx, {
              elapsed,
              ghostX: posX,
              ghostY: posY,
              depthScale,
              darkBlend: state.darkBlend,
              vanishAmount: state.vanishAmount,
              layer: 'front',
            });
          }
        } else if (eyeGlowHadPixels) {
          eyeGlowCtx.clearRect(0, 0, eyeGlowCanvas.width, eyeGlowCanvas.height);
          eyeGlowHadPixels = false;
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
    };
  }, [audioAnalyserRef, externalCmdRef, onLiveVisemeReport, onConfigPatch]);

  return (
    <>
      <RetroPixelCanvasAtom
        wrapperRef={wrapperRef}
        canvasRef={canvasRef}
        fxCanvasRef={fxCanvasRef}
        blurCanvasRef={blurCanvasRef}
        eyeGlowCanvasRef={eyeGlowCanvasRef}
      />
      <RetroCloudBubbleAtom
        bubble={activeBubble}
        bubbleWrapRef={bubbleWrapRef}
        soundEngine={soundEngineRef.current}
        soundEnabled={config.soundEnabled}
        onTypingViseme={handleTypingViseme}
      />
    </>
  );
}

/**
 * ============================================================================
 * RIGHT STUDIO SIDEBAR + SINGLE TRIGGER & SELECTION CONTEXT MENU
 * ============================================================================
 */
function GhostStudioSidebar({
  isOpen,
  onToggleOpen,
  config,
  onPatchConfig,
  onResetConfig,
  onDownloadJson,
  onImportJson,
  manualVowel,
  onSelectVowel,
  liveViseme,
  micActive,
  audioPlaying,
  onToggleMic,
  onUploadAudio,
  onStopAudio,
  onSayText,
  onTriggerAction,
}) {
  const [activeContext, setActiveContext] = useState('all');
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [sayInput, setSayInput] = useState('');
  const audioInputRef = useRef(null);
  const jsonInputRef = useRef(null);

  const handleSaySubmit = (e) => {
    e.preventDefault();
    const trimmed = sayInput.trim();
    if (!trimmed) return;
    onSayText(trimmed);
    setSayInput('');
  };

  const handleAddSwatch = (hex) => {
    const exists = config.palette.some((c) => c.toLowerCase() === hex.toLowerCase());
    if (exists) {
      onPatchConfig({ color: hex });
      return;
    }
    const nextPalette =
      config.palette.length >= 10
        ? [...config.palette.slice(1), hex]
        : [...config.palette, hex];
    onPatchConfig({ palette: nextPalette, color: hex });
  };

  const handleRemoveSwatch = () => {
    if (config.palette.length <= 1) return;
    const filtered = config.palette.filter(
      (c) => c.toLowerCase() !== config.color.toLowerCase()
    );
    const nextPalette = filtered.length > 0 ? filtered : config.palette.slice(0, -1);
    onPatchConfig({
      palette: nextPalette,
      color: nextPalette[nextPalette.length - 1],
    });
  };

  const showStyle = activeContext === 'all' || activeContext === 'style';
  const showPhysics = activeContext === 'all' || activeContext === 'physics';
  const showFx = activeContext === 'all' || activeContext === 'fx';
  const showVoice = activeContext === 'all' || activeContext === 'voice';

  return (
    <>
      {/* Single Minimal Trigger Button (when sidebar is closed) */}
      {!isOpen && (
        <button
          data-ghost-ui="true"
          type="button"
          onClick={onToggleOpen}
          aria-label="Open Customize Studio"
          className="fixed top-4 right-4 z-50 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#141419]/90 hover:bg-[#1c1c24] text-white border border-white/[0.1] shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl text-xs font-semibold tracking-tight cursor-pointer transition-all"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#a1a1aa]" />
          <span>Customize</span>
        </button>
      )}

      {/* Right Studio Sidebar */}
      <aside
        data-ghost-ui="true"
        aria-label="Customize Sidebar"
        className={`fixed top-3 right-3 bottom-3 z-50 w-[calc(100vw-24px)] max-w-[368px] rounded-2xl bg-[#121217]/95 backdrop-blur-2xl border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col transition-all duration-200 ${
          isOpen
            ? 'translate-x-0 opacity-100 pointer-events-auto'
            : 'translate-x-[108%] opacity-0 pointer-events-none'
        }`}
      >
        {/* Top Header matching Screenshot */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.07] shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-white tracking-tight">
              Customize
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Single-Button Selection Context Menu Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setContextMenuOpen((prev) => !prev)}
                aria-expanded={contextMenuOpen}
                aria-label="Filter control section"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium border cursor-pointer transition-colors ${
                  activeContext !== 'all' || contextMenuOpen
                    ? 'bg-[#262630] text-white border-white/15'
                    : 'bg-[#1b1b22] text-[#9898a6] hover:text-white border-white/[0.06]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {CONTEXT_SECTIONS.find((s) => s.id === activeContext)?.label.split(' ')[0]}
                </span>
              </button>

              {contextMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-40 rounded-xl bg-[#191920] border border-white/[0.1] shadow-2xl p-1 z-50"
                >
                  {CONTEXT_SECTIONS.map((sec) => {
                    const active = activeContext === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActiveContext(sec.id);
                          setContextMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-white text-[#121217] font-semibold'
                            : 'text-[#a1a1aa] hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onDownloadJson}
              title="Download JSON Config"
              aria-label="Download JSON Config"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1b1b22] hover:bg-[#272732] text-[#d4d4d8] hover:text-white border border-white/[0.06] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Close Customize Sidebar"
              className="p-1.5 rounded-lg text-[#9898a6] hover:text-white hover:bg-white/[0.07] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Studio Cards Body */}
        <div
          onClick={() => {
            if (contextMenuOpen) setContextMenuOpen(false);
          }}
          className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5 ghost-studio-scroll"
        >
          {/* SECTION 1: STYLE, COLORS & FACE */}
          {showStyle && (
            <>
              <StudioColorPaletteCard
                label="Colors"
                palette={config.palette}
                selectedColor={config.color}
                onSelectColor={(hex) => onPatchConfig({ color: hex })}
                onAddColor={handleAddSwatch}
                onRemoveColor={handleRemoveSwatch}
              />

              <StudioCompactSwatchCard
                label="Backdrop"
                presets={BG_COLOR_PRESETS}
                value={config.bgColor}
                onChange={(val) => onPatchConfig({ bgColor: val })}
              />

              <div className="grid grid-cols-2 gap-2">
                <StudioDropdownCard
                  label="Emotion"
                  value={config.emotion}
                  options={EMOTION_OPTIONS}
                  onChange={(val) => onPatchConfig({ emotion: val })}
                />
                <StudioDropdownCard
                  label="Pose"
                  value={config.pose}
                  options={HAND_POSE_OPTIONS}
                  onChange={(val) => onPatchConfig({ pose: val })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <StudioDropdownCard
                  label="Eyes"
                  value={config.eyeStyle}
                  options={EYE_STYLE_OPTIONS}
                  onChange={(val) => onPatchConfig({ eyeStyle: val })}
                />
                <StudioDropdownCard
                  label="Eye Color"
                  value={config.eyeColor}
                  options={EYE_COLOR_OPTIONS}
                  onChange={(val) => onPatchConfig({ eyeColor: val })}
                />
              </div>

              <StudioCompactSwatchCard
                label="Eye Glow"
                presets={EYE_GLOW_COLOR_PRESETS}
                value={config.eyeGlowColor}
                onChange={(val) =>
                  onPatchConfig({
                    eyeGlowColor: val,
                    ...(val !== 'auto' ? { eyeGlowWhite: true } : {}),
                  })
                }
              />

              <div className="grid grid-cols-2 gap-2">
                <StudioTickSlider
                  label="Glow"
                  value={config.glowIntensity}
                  min={0}
                  max={2.2}
                  step={0.05}
                  onChange={(val) => onPatchConfig({ glowIntensity: val })}
                />
                <StudioTickSlider
                  label="Fire Length"
                  value={config.fireLength}
                  min={0.3}
                  max={2.2}
                  step={0.05}
                  onChange={(val) => onPatchConfig({ fireLength: val })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <StudioTickSlider
                  label="Fire Heat"
                  value={config.fireIntensity}
                  min={0.2}
                  max={2.2}
                  step={0.05}
                  onChange={(val) => onPatchConfig({ fireIntensity: val })}
                />
                <StudioTickSlider
                  label="Aura Heat"
                  value={config.auraHeat}
                  min={0}
                  max={2.2}
                  step={0.05}
                  onChange={(val) => onPatchConfig({ auraHeat: val })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <StudioTickSlider
                  label="Mist Cloud"
                  value={config.mistDensity}
                  min={0}
                  max={2.2}
                  step={0.05}
                  onChange={(val) => onPatchConfig({ mistDensity: val })}
                />
                <StudioTickSlider
                  label="Bat Count"
                  value={config.batCount}
                  min={0}
                  max={10}
                  step={1}
                  tickCount={11}
                  onChange={(val) => onPatchConfig({ batCount: val })}
                />
              </div>

              <StudioTickSlider
                label="Bat Speed"
                value={config.batSpeed}
                min={0.2}
                max={2.5}
                step={0.05}
                onChange={(val) => onPatchConfig({ batSpeed: val })}
              />
            </>
          )}

          {/* SECTION 4: TOGGLES, VOICE & QUICK TRIGGERS */}
          {showVoice && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <StudioToggleCard
                  label="Eye Glow"
                  checked={config.eyeGlowWhite}
                  onChange={(v) => onPatchConfig({ eyeGlowWhite: v })}
                />
                <StudioToggleCard
                  label="Tail Fire"
                  checked={config.eyeTailFire}
                  onChange={(v) => onPatchConfig({ eyeTailFire: v })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <StudioToggleCard
                  label="Mouth"
                  checked={config.mouthEnabled}
                  onChange={(v) => onPatchConfig({ mouthEnabled: v })}
                />
                <StudioToggleCard
                  label="Auto Blink"
                  checked={config.autoBlink}
                  onChange={(v) => onPatchConfig({ autoBlink: v })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <StudioToggleCard
                  label="Decoy"
                  checked={config.decoyEnabled}
                  onChange={(v) => onPatchConfig({ decoyEnabled: v })}
                />
                <StudioToggleCard
                  label="Auto Roam"
                  checked={config.autoRoam}
                  onChange={(v) => onPatchConfig({ autoRoam: v })}
                />
              </div>

              <StudioToggleCard
                label="Sound FX"
                checked={config.soundEnabled}
                onChange={(v) => onPatchConfig({ soundEnabled: v })}
              />

              {/* Compact Vowel & Action Triggers */}
              <div className="rounded-xl bg-[#1b1b22] border border-white/[0.06] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {VOWEL_BUTTONS.map((v) => {
                      const active = manualVowel === v || (!manualVowel && liveViseme === v);
                      return (
                        <button
                          key={v}
                          type="button"
                          onMouseDown={() => onSelectVowel(v)}
                          onMouseUp={() => onSelectVowel(null)}
                          onMouseLeave={() => {
                            if (manualVowel === v) onSelectVowel(null);
                          }}
                          onTouchStart={() => onSelectVowel(v)}
                          onTouchEnd={() => onSelectVowel(null)}
                          className={`w-7 h-7 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                            active
                              ? 'bg-white text-[#121217] scale-105'
                              : 'bg-[#25252f] text-[#a1a1aa] hover:text-white'
                          }`}
                        >
                          {v}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onTriggerAction('warp')}
                      className="px-2.5 h-7 rounded-lg bg-[#25252f] hover:bg-[#30303d] text-white text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      Vanish
                    </button>
                    <button
                      type="button"
                      onClick={() => onTriggerAction('spoof')}
                      className="px-2.5 h-7 rounded-lg bg-[#25252f] hover:bg-[#30303d] text-white text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      Boo!
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSaySubmit} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={sayInput}
                    onChange={(e) => setSayInput(e.target.value)}
                    placeholder="Say something..."
                    maxLength={64}
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[#121217] text-white placeholder-[#686876] text-xs border border-white/[0.07] focus:outline-none focus:border-white/25"
                  />
                  <button
                    type="submit"
                    aria-label="Send speech"
                    className="h-8 px-2.5 rounded-lg bg-white hover:bg-[#e4e4e7] text-[#121217] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMic}
                    aria-label="Toggle microphone sync"
                    className={`h-8 w-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
                      micActive
                        ? 'bg-emerald-400 text-[#071f12]'
                        : 'bg-[#25252f] hover:bg-[#30303d] text-[#d4d4d8]'
                    }`}
                  >
                    {micActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                  </button>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files && e.target.files[0];
                      if (file) onUploadAudio(file);
                      e.target.value = '';
                    }}
                  />
                  {audioPlaying ? (
                    <button
                      type="button"
                      onClick={onStopAudio}
                      aria-label="Stop audio"
                      className="h-8 w-8 rounded-lg bg-rose-400 text-[#260710] inline-flex items-center justify-center cursor-pointer"
                    >
                      <VolumeX className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => audioInputRef.current && audioInputRef.current.click()}
                      aria-label="Upload audio"
                      className="h-8 w-8 rounded-lg bg-[#25252f] hover:bg-[#30303d] text-[#d4d4d8] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>
              </div>
            </>
          )}
        </div>

        {/* Footer: Export JSON, Import JSON & Reset */}
        <div className="px-3.5 py-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2 shrink-0 bg-[#111116]">
          <div className="flex items-center gap-1.5">
            <input
              ref={jsonInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current && jsonInputRef.current.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1b1b22] hover:bg-[#25252f] text-[#a1a1aa] hover:text-white border border-white/[0.06] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={onResetConfig}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1b1b22] hover:bg-[#25252f] text-[#a1a1aa] hover:text-white border border-white/[0.06] text-[11.5px] font-medium cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#e4e4e7] text-[#121217] text-[12px] font-semibold cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </aside>
    </>
  );
}

/**
 * ============================================================================
 * ERROR BOUNDARY & APPLICATION SHELL
 * ============================================================================
 */
class RetroGhostErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center w-full h-screen bg-[#161a2e] text-slate-300 font-sans text-sm p-6 text-center">
          Failed to render Cute Cartoon Pixel Ghost.
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [ghostConfig, setGhostConfig] = useState(DEFAULT_GHOST_CONFIG);
  const [manualVowel, setManualVowel] = useState(null);
  const [liveViseme, setLiveViseme] = useState('CLOSED');

  const [micActive, setMicActive] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const externalCmdRef = useRef(null);
  const audioAnalyserRef = useRef(null);
  const audioCtxRef = useRef(null);
  const micStreamRef = useRef(null);
  const audioElRef = useRef(null);

  const handlePatchConfig = useCallback((patch) => {
    setGhostConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetConfig = useCallback(() => {
    setGhostConfig(DEFAULT_GHOST_CONFIG);
  }, []);

  const handleDownloadJson = useCallback(() => {
    const payload = {
      schema: 'cute-cartoon-pixel-ghost-v1',
      exportedAt: new Date().toISOString(),
      config: { ...ghostConfig },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghost-studio-config-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [ghostConfig]);

  const handleImportJson = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const incoming = parsed && parsed.config ? parsed.config : parsed;
        if (incoming && typeof incoming === 'object') {
          setGhostConfig((prev) => ({
            ...prev,
            ...incoming,
            palette:
              Array.isArray(incoming.palette) && incoming.palette.length > 0
                ? incoming.palette.slice(0, 10)
                : prev.palette,
          }));
        }
      } catch {
        // Ignore invalid JSON file
      }
    };
    reader.readAsText(file);
  }, []);

  const stopAllAudioSources = useCallback(() => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        if (audioElRef.current.src && audioElRef.current.src.startsWith('blob:')) {
          URL.revokeObjectURL(audioElRef.current.src);
        }
      } catch {
        // Ignore cleanup errors
      }
      audioElRef.current = null;
    }
    audioAnalyserRef.current = null;
    setMicActive(false);
    setAudioPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudioSources();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopAllAudioSources]);

  const ensureAudioContext = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const handleToggleMic = useCallback(async () => {
    if (micActive) {
      stopAllAudioSources();
      return;
    }

    stopAllAudioSources();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = ensureAudioContext();
      if (!ctx) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);

      micStreamRef.current = stream;
      audioAnalyserRef.current = analyser;
      setMicActive(true);
    } catch {
      // Ignore denied permission
    }
  }, [micActive, stopAllAudioSources, ensureAudioContext]);

  const handleUploadAudio = useCallback(
    (file) => {
      stopAllAudioSources();
      try {
        const ctx = ensureAudioContext();
        if (!ctx) return;
        const url = URL.createObjectURL(file);
        const audio = new Audio(url);
        audio.crossOrigin = 'anonymous';

        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.55;
        source.connect(analyser);
        analyser.connect(ctx.destination);

        audio.onended = () => {
          stopAllAudioSources();
        };

        audioElRef.current = audio;
        audioAnalyserRef.current = analyser;
        audio
          .play()
          .then(() => {
            setAudioPlaying(true);
          })
          .catch(() => {
            stopAllAudioSources();
          });
      } catch {
        // Ignore unsupported audio
      }
    },
    [stopAllAudioSources, ensureAudioContext]
  );

  const handleSayText = useCallback((text) => {
    if (externalCmdRef.current) {
      externalCmdRef.current({ type: 'say', text });
    }
  }, []);

  const handleTriggerAction = useCallback((actionType) => {
    if (externalCmdRef.current) {
      externalCmdRef.current({ type: actionType });
    }
  }, []);

  const handleLiveVisemeReport = useCallback((visemeKey) => {
    setLiveViseme(visemeKey);
  }, []);

  const bgRgb = hexToRgb(ghostConfig.bgColor || '#181C33');
  const bgCenter = `rgb(${clamp(bgRgb[0] + 14, 0, 255)}, ${clamp(bgRgb[1] + 16, 0, 255)}, ${clamp(bgRgb[2] + 24, 0, 255)})`;
  const bgMid = `rgb(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]})`;
  const bgEdge = `rgb(${Math.max(0, bgRgb[0] - 8)}, ${Math.max(0, bgRgb[1] - 9)}, ${Math.max(0, bgRgb[2] - 14)})`;

  return (
    <RetroGhostErrorBoundary>
      <style>{`
        @keyframes retroBubblePop {
          0% { opacity: 0; transform: scale(0.76) translateY(8px); }
          65% { opacity: 1; transform: scale(1.04) translateY(-2px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes retroBubbleFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3px); }
        }
        @keyframes retroKineticChar {
          0% { opacity: 0; transform: translateY(4px) scale(0.86); }
          60% { opacity: 1; transform: translateY(-2px) scale(1.08); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes retroKineticCharIntense {
          0% { opacity: 0; transform: translateY(5px) scale(0.75) rotate(-5deg); }
          50% { opacity: 1; transform: translateY(-3px) scale(1.18) rotate(4deg); }
          100% { opacity: 1; transform: translateY(0) scale(1) rotate(0deg); }
        }
        .retro-bubble-pop {
          animation: retroBubblePop 230ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .retro-bubble-float {
          animation: retroBubbleFloat 2.8s ease-in-out infinite;
        }
        .retro-kinetic-char {
          animation: retroKineticChar 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .retro-kinetic-char-intense {
          animation: retroKineticCharIntense 210ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .ghost-studio-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .ghost-studio-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .ghost-studio-scroll::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.14);
          border-radius: 9999px;
        }
      `}</style>

      <main
        className="relative w-full h-screen min-h-[560px] overflow-hidden select-none"
        style={{
          background: `radial-gradient(circle at 42% 45%, ${bgCenter} 0%, ${bgMid} 58%, ${bgEdge} 100%)`,
        }}
      >
        <RetroGhostOrganism
          config={ghostConfig}
          manualVowel={manualVowel}
          audioAnalyserRef={audioAnalyserRef}
          externalCmdRef={externalCmdRef}
          onLiveVisemeReport={handleLiveVisemeReport}
          onConfigPatch={handlePatchConfig}
        />

        <GhostStudioSidebar
          isOpen={sidebarOpen}
          onToggleOpen={() => setSidebarOpen((p) => !p)}
          config={ghostConfig}
          onPatchConfig={handlePatchConfig}
          onResetConfig={handleResetConfig}
          onDownloadJson={handleDownloadJson}
          onImportJson={handleImportJson}
          manualVowel={manualVowel}
          onSelectVowel={setManualVowel}
          liveViseme={liveViseme}
          micActive={micActive}
          audioPlaying={audioPlaying}
          onToggleMic={handleToggleMic}
          onUploadAudio={handleUploadAudio}
          onStopAudio={stopAllAudioSources}
          onSayText={handleSayText}
          onTriggerAction={handleTriggerAction}
        />
      </main>
    </RetroGhostErrorBoundary>
  );
}