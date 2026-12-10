import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

/**
 * ============================================================================
 * VERCEL OKLCH DITHER & PIXELATE TEXTURE ENGINE
 * Architecture: Clean Architecture (Domain -> Application -> Infrastructure -> Presentation)
 * Color Space : Vercel Geist OKLCH Design System
 * ============================================================================
 *
 * STRUKTUR LAYER:
 * 1. DOMAIN LAYER         : Value Objects (OKLCH Palettes, Config), Pure Math/PRNG,
 *                           50 Dither Strategy Algorithms, & Port Contracts.
 * 2. APPLICATION LAYER    : Use Cases (GenerateTextureMatrix, HeightMasking, ExportSnippet).
 * 3. INFRASTRUCTURE LAYER : OKLCH-to-sRGB Mathematical Adapter, Canvas2D High-DPI Renderer,
 *                           Clipboard & PNG Export Adapters.
 * 4. PRESENTATION LAYER   : Reusable <DitherBackground /> Component + Studio UI.
 */

// ============================================================================
// LAYER 1: DOMAIN LAYER (Pure Business Logic, Zero DOM / Framework Dependency)
// ============================================================================

/**
 * Value Object: Palet Warna OKLCH Versi Vercel (Geist Design System)
 * Setiap palet menyediakan pasangan warna Dark & Light Mode dalam format OKLCH:
 * { l: Lightness [0..1], c: Chroma [0..0.37], h: Hue [0..360] }
 */
const VERCEL_OKLCH_PALETTES = Object.freeze({
  neutral: {
    id: 'neutral',
    name: 'Geist Neutral',
    badge: 'Mono',
    dark: {
      bg: { l: 0.135, c: 0.004, h: 260 },       // Vercel Canvas Dark (#0a0a0c)
      surface: { l: 0.175, c: 0.005, h: 260 },  // Card Surface
      border: { l: 0.27, c: 0.006, h: 260 },    // Crisp 1px Border
      inkLow: { l: 0.25, c: 0.008, h: 260 },    // Subtle pixel level 1
      inkMid: { l: 0.42, c: 0.010, h: 260 },    // Medium pixel level 2
      inkHigh: { l: 0.72, c: 0.012, h: 260 },   // Bright pixel highlight
      accent: { l: 0.93, c: 0.004, h: 260 },
    },
    light: {
      bg: { l: 0.99, c: 0.002, h: 260 },        // Vercel Canvas Light (#fafafa)
      surface: { l: 0.96, c: 0.003, h: 260 },
      border: { l: 0.88, c: 0.005, h: 260 },
      inkLow: { l: 0.84, c: 0.005, h: 260 },
      inkMid: { l: 0.56, c: 0.006, h: 260 },
      inkHigh: { l: 0.18, c: 0.005, h: 260 },
      accent: { l: 0.15, c: 0.005, h: 260 },
    },
  },
  blue: {
    id: 'blue',
    name: 'Geist Blue',
    badge: '255°',
    dark: {
      bg: { l: 0.135, c: 0.010, h: 255 },
      surface: { l: 0.175, c: 0.012, h: 255 },
      border: { l: 0.28, c: 0.025, h: 255 },
      inkLow: { l: 0.26, c: 0.055, h: 255 },
      inkMid: { l: 0.48, c: 0.145, h: 255 },
      inkHigh: { l: 0.68, c: 0.195, h: 252 },
      accent: { l: 0.64, c: 0.205, h: 255 },
    },
    light: {
      bg: { l: 0.985, c: 0.006, h: 255 },
      surface: { l: 0.955, c: 0.010, h: 255 },
      border: { l: 0.86, c: 0.025, h: 255 },
      inkLow: { l: 0.82, c: 0.065, h: 255 },
      inkMid: { l: 0.60, c: 0.165, h: 255 },
      inkHigh: { l: 0.42, c: 0.195, h: 258 },
      accent: { l: 0.54, c: 0.215, h: 255 },
    },
  },
  teal: {
    id: 'teal',
    name: 'Geist Teal',
    badge: '190°',
    dark: {
      bg: { l: 0.135, c: 0.008, h: 195 },
      surface: { l: 0.175, c: 0.010, h: 195 },
      border: { l: 0.28, c: 0.025, h: 192 },
      inkLow: { l: 0.27, c: 0.045, h: 192 },
      inkMid: { l: 0.52, c: 0.105, h: 188 },
      inkHigh: { l: 0.76, c: 0.135, h: 184 },
      accent: { l: 0.72, c: 0.138, h: 186 },
    },
    light: {
      bg: { l: 0.985, c: 0.005, h: 190 },
      surface: { l: 0.955, c: 0.010, h: 190 },
      border: { l: 0.86, c: 0.025, h: 190 },
      inkLow: { l: 0.83, c: 0.055, h: 188 },
      inkMid: { l: 0.62, c: 0.115, h: 188 },
      inkHigh: { l: 0.40, c: 0.110, h: 192 },
      accent: { l: 0.55, c: 0.125, h: 188 },
    },
  },
  purple: {
    id: 'purple',
    name: 'Geist Violet',
    badge: '292°',
    dark: {
      bg: { l: 0.135, c: 0.010, h: 292 },
      surface: { l: 0.175, c: 0.014, h: 292 },
      border: { l: 0.29, c: 0.032, h: 292 },
      inkLow: { l: 0.27, c: 0.065, h: 292 },
      inkMid: { l: 0.48, c: 0.155, h: 292 },
      inkHigh: { l: 0.69, c: 0.195, h: 296 },
      accent: { l: 0.64, c: 0.215, h: 294 },
    },
    light: {
      bg: { l: 0.985, c: 0.006, h: 292 },
      surface: { l: 0.955, c: 0.012, h: 292 },
      border: { l: 0.86, c: 0.028, h: 292 },
      inkLow: { l: 0.82, c: 0.068, h: 292 },
      inkMid: { l: 0.58, c: 0.165, h: 292 },
      inkHigh: { l: 0.39, c: 0.185, h: 294 },
      accent: { l: 0.52, c: 0.215, h: 294 },
    },
  },
  amber: {
    id: 'amber',
    name: 'Geist Amber',
    badge: '75°',
    dark: {
      bg: { l: 0.135, c: 0.007, h: 75 },
      surface: { l: 0.175, c: 0.010, h: 75 },
      border: { l: 0.28, c: 0.022, h: 75 },
      inkLow: { l: 0.28, c: 0.050, h: 72 },
      inkMid: { l: 0.56, c: 0.125, h: 74 },
      inkHigh: { l: 0.80, c: 0.160, h: 78 },
      accent: { l: 0.77, c: 0.168, h: 75 },
    },
    light: {
      bg: { l: 0.988, c: 0.006, h: 80 },
      surface: { l: 0.958, c: 0.012, h: 80 },
      border: { l: 0.86, c: 0.028, h: 78 },
      inkLow: { l: 0.84, c: 0.065, h: 78 },
      inkMid: { l: 0.66, c: 0.145, h: 74 },
      inkHigh: { l: 0.44, c: 0.125, h: 68 },
      accent: { l: 0.64, c: 0.165, h: 72 },
    },
  },
  green: {
    id: 'green',
    name: 'Geist Green',
    badge: '148°',
    dark: {
      bg: { l: 0.135, c: 0.008, h: 150 },
      surface: { l: 0.175, c: 0.011, h: 150 },
      border: { l: 0.28, c: 0.025, h: 148 },
      inkLow: { l: 0.27, c: 0.055, h: 148 },
      inkMid: { l: 0.52, c: 0.130, h: 148 },
      inkHigh: { l: 0.74, c: 0.175, h: 146 },
      accent: { l: 0.70, c: 0.180, h: 148 },
    },
    light: {
      bg: { l: 0.985, c: 0.005, h: 148 },
      surface: { l: 0.955, c: 0.010, h: 148 },
      border: { l: 0.86, c: 0.025, h: 148 },
      inkLow: { l: 0.83, c: 0.060, h: 148 },
      inkMid: { l: 0.60, c: 0.140, h: 148 },
      inkHigh: { l: 0.38, c: 0.130, h: 150 },
      accent: { l: 0.54, c: 0.165, h: 148 },
    },
  },
  pink: {
    id: 'pink',
    name: 'Geist Pink',
    badge: '350°',
    dark: {
      bg: { l: 0.135, c: 0.009, h: 350 },
      surface: { l: 0.175, c: 0.012, h: 350 },
      border: { l: 0.28, c: 0.028, h: 350 },
      inkLow: { l: 0.27, c: 0.062, h: 350 },
      inkMid: { l: 0.50, c: 0.155, h: 350 },
      inkHigh: { l: 0.70, c: 0.195, h: 352 },
      accent: { l: 0.66, c: 0.215, h: 350 },
    },
    light: {
      bg: { l: 0.985, c: 0.006, h: 350 },
      surface: { l: 0.955, c: 0.010, h: 350 },
      border: { l: 0.86, c: 0.025, h: 350 },
      inkLow: { l: 0.82, c: 0.065, h: 350 },
      inkMid: { l: 0.60, c: 0.165, h: 350 },
      inkHigh: { l: 0.42, c: 0.175, h: 352 },
      accent: { l: 0.56, c: 0.215, h: 350 },
    },
  },
  red: {
    id: 'red',
    name: 'Geist Red',
    badge: '25°',
    dark: {
      bg: { l: 0.135, c: 0.009, h: 25 },
      surface: { l: 0.175, c: 0.012, h: 25 },
      border: { l: 0.28, c: 0.028, h: 25 },
      inkLow: { l: 0.27, c: 0.060, h: 25 },
      inkMid: { l: 0.49, c: 0.155, h: 25 },
      inkHigh: { l: 0.67, c: 0.200, h: 27 },
      accent: { l: 0.63, c: 0.220, h: 25 },
    },
    light: {
      bg: { l: 0.985, c: 0.005, h: 25 },
      surface: { l: 0.955, c: 0.010, h: 25 },
      border: { l: 0.86, c: 0.025, h: 25 },
      inkLow: { l: 0.83, c: 0.062, h: 25 },
      inkMid: { l: 0.60, c: 0.165, h: 25 },
      inkHigh: { l: 0.42, c: 0.180, h: 24 },
      accent: { l: 0.55, c: 0.215, h: 25 },
    },
  },
});

/**
 * Pure Math Utilities (Domain Kernel)
 * Deterministik, tanpa side-effect, cepat menggunakan operasi bitwise & TypedArray.
 */
const DomainMath = {
  clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  },

  /** Fast deterministic 2D coordinate hash -> [0, 1) */
  hash2D(x, y, seed = 1337) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },

  /** Smoothstep interpolation */
  smoothstep(t) {
    return t * t * (3 - 2 * t);
  },

  /** 2D Value Noise deterministik */
  valueNoise2D(x, y, seed = 1337) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = this.smoothstep(x - xi);
    const yf = this.smoothstep(y - yi);

    const n00 = this.hash2D(xi, yi, seed);
    const n10 = this.hash2D(xi + 1, yi, seed);
    const n01 = this.hash2D(xi, yi + 1, seed);
    const n11 = this.hash2D(xi + 1, yi + 1, seed);

    const nx0 = n00 + (n10 - n00) * xf;
    const nx1 = n01 + (n11 - n01) * xf;
    return nx0 + (nx1 - nx0) * yf;
  },

  /** Fractional Brownian Motion (3 octaves) untuk tekstur organik */
  fbm2D(x, y, seed = 1337, octaves = 3) {
    let value = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      value += amp * this.valueNoise2D(x * freq, y * freq, seed + i * 97);
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return value / norm;
  },

  /** R2 Quasirandom Low-Discrepancy Sequence (Blue-noise-like distribution) */
  r2Noise(x, y, seed = 1337) {
    const g = 1.324717957244746;
    const a1 = 1.0 / g;
    const a2 = 1.0 / (g * g);
    const v = (x * a1 + y * a2 + (seed % 1000) * 0.6180339887) % 1;
    return v < 0 ? v + 1 : v;
  },

  /** Interleaved Gradient Noise (Jorge Jimenez) — distribusi dither modern sangat halus */
  interleavedGradientNoise(x, y, seed = 1337) {
    const sx = x + (seed % 97) * 0.37;
    const sy = y + ((seed >>> 4) % 89) * 0.53;
    const f = 0.06711056 * sx + 0.00583715 * sy;
    const v = (52.9829189 * (f - Math.floor(f))) % 1;
    return v < 0 ? v + 1 : v;
  },

  /** 2D Voronoi Cellular Distance (F2 - F1 ridge & F1 cell distance) */
  voronoi2D(x, y, seed = 1337) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let minD1 = 99;
    let minD2 = 99;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = xi + dx;
        const cy = yi + dy;
        const px = cx + this.hash2D(cx, cy, seed);
        const py = cy + this.hash2D(cx, cy, seed + 541);
        const d = Math.hypot(x - px, y - py);
        if (d < minD1) {
          minD2 = minD1;
          minD1 = d;
        } else if (d < minD2) {
          minD2 = d;
        }
      }
    }
    return { f1: minD1, edge: minD2 - minD1 };
  },

  /** Matriks Bayer 4x4 (0..15) */
  BAYER_4X4: [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ],

  /** Matriks Bayer 8x8 (0..63) */
  BAYER_8X8: [
    [0, 32, 8, 40, 2, 34, 10, 42],
    [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44, 4, 36, 14, 46, 6, 38],
    [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41],
    [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47, 7, 39, 13, 45, 5, 37],
    [63, 31, 55, 23, 61, 29, 53, 21],
  ],

  /** Matriks Halftone Clustered Dot 4x4 */
  HALFTONE_4X4: [
    [12, 5, 6, 13],
    [4, 0, 1, 7],
    [11, 3, 2, 8],
    [15, 10, 9, 14],
  ],

  /** Matriks Diamond Screen 6x6 */
  DIAMOND_6X6: [
    [35, 29, 21, 22, 30, 34],
    [28, 16, 10, 11, 17, 31],
    [20, 9, 1, 2, 12, 23],
    [19, 8, 0, 3, 13, 24],
    [27, 15, 7, 6, 14, 32],
    [33, 26, 18, 25, 4, 5],
  ],

  /** Helper menerapkan kurva density & contrast ke sinyal gradien [0..1] */
  shapeSignal(rawSignal, density, contrast, invert) {
    let s = invert ? 1 - rawSignal : rawSignal;
    // Contrast pivot di 0.5
    s = (s - 0.5) * contrast + 0.5;
    // Density menggeser threshold cakupan
    s = s + (density - 0.55) * 1.15;
    return this.clamp01(s);
  },

  /**
   * Kuantisasi multi-level (0 = kosong, 1 = low ink, 2 = mid ink, 3 = high ink)
   * Memberikan efek kedalaman piksel bertingkat ala Vercel dashboard (referensi gambar 1).
   */
  quantizeMultiLevel(signal, threshold) {
    if (signal <= threshold) return 0;
    const excess = signal - threshold;
    if (excess > 0.42) return 3;
    if (excess > 0.18) return 2;
    return 1;
  },
};

/**
 * Helper Error Diffusion Engine (Domain Service untuk Floyd-Steinberg, Atkinson, Stucki)
 */
function runErrorDiffusion(width, height, signalFn, kernel, divisor, config) {
  const { density, contrast, invert } = config;
  const buf = new Float32Array(width * height);
  const out = new Uint8Array(width * height);

  // Inisialisasi field gradien awal
  for (let y = 0; y < height; y++) {
    const ny = height > 1 ? y / (height - 1) : 0;
    for (let x = 0; x < width; x++) {
      const nx = width > 1 ? x / (width - 1) : 0;
      const raw = signalFn(nx, ny, x, y);
      buf[y * width + x] = DomainMath.shapeSignal(raw, density, contrast, invert);
    }
  }

  // Serpentine / standard error propagation
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldVal = buf[idx];
      // 4-state quantization (0, 0.33, 0.66, 1.0) untuk efek halus tapi tetap crisp
      let newVal = 0;
      let level = 0;
      if (oldVal > 0.78) {
        newVal = 1.0;
        level = 3;
      } else if (oldVal > 0.52) {
        newVal = 0.66;
        level = 2;
      } else if (oldVal > 0.28) {
        newVal = 0.33;
        level = 1;
      }
      out[idx] = level;

      const err = oldVal - newVal;
      for (let k = 0; k < kernel.length; k++) {
        const [dx, dy, weight] = kernel[k];
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          buf[ny * width + nx] += (err * weight) / divisor;
        }
      }
    }
  }
  return out;
}

/**
 * ============================================================================
 * 20 DOMAIN DITHERING & PIXELATE TEXTURE STRATEGIES
 * ============================================================================
 * Masing-masing strategi menghasilkan:
 * - matrix: Uint8Array (0..3 intensity levels per grid cell)
 * - defaultShape: 'square' | 'dot' | 'cross' | 'diamond' | 'bar'
 */
const DITHER_TEXTURE_STRATEGIES = [
  // 1. Persis gaya gambar referensi 1 & 2 (Bottom-up stochastic + ordered blend)
  {
    id: 'bottom-cascade',
    name: '01. Bottom Cascade',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Dispersi piksel naik dari dasar layar seperti referensi utama, ideal untuk body dashboard.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        // Kurva eksponensial halus agar area atas bersih & bawah padat bergradasi
        const baseGrad = Math.pow(ny, 1.75);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const edgeBoost = Math.pow(Math.abs(nx - 0.5) * 2, 2.2) * 0.18;
          const s = DomainMath.shapeSignal(baseGrad + edgeBoost, cfg.density, cfg.contrast, cfg.invert);
          const rnd = DomainMath.hash2D(x, y, cfg.seed);
          const bayer = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          const threshold = rnd * 0.72 + bayer * 0.28;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 2. Dual-Edge Dashboard Frame (seperti framing sisi kiri-kanan-bawah gambar 1)
  {
    id: 'dashboard-frame-vignette',
    name: '02. Dashboard Frame',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Piksel memeluk sisi kiri, kanan, dan bawah dengan area konten tengah tetap lapang.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const sideDist = Math.abs(nx - 0.5) * 2; // 0 tengah, 1 pinggir
          const bottomDist = Math.pow(ny, 1.85);
          const raw = Math.max(Math.pow(sideDist, 2.3) * 0.92, bottomDist * 0.95);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const rnd = DomainMath.hash2D(x, y, cfg.seed);
          const bayer = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, rnd * 0.65 + bayer * 0.35);
        }
      }
      return out;
    },
  },

  // 3. Top-Down Pixel Rain (Referensi gambar 2 versi jatuh dari atas)
  {
    id: 'top-pixel-rain',
    name: '03. Top-Down Rain',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Hujan piksel yang memudar dari header ke bawah dengan sedikit korelasi kolom.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) {
        const colJitter = DomainMath.hash2D(x, 0, cfg.seed + 19) * 0.22;
        for (let y = 0; y < h; y++) {
          const ny = y / Math.max(1, h - 1);
          const raw = Math.pow(1 - ny, 1.65) + colJitter * (1 - ny);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const rnd = DomainMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, rnd);
        }
      }
      return out;
    },
  },

  // 4. Bayer 4x4 Ordered Matrix
  {
    id: 'bayer-4x4-ordered',
    name: '04. Bayer 4×4 Matrix',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Algoritma ordered dithering Bayer 4×4 presisi tinggi dengan gradien diagonal lembut.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = ny * 0.72 + nx * 0.28;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = (DomainMath.BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 5. Bayer 8x8 Deep Mesh
  {
    id: 'bayer-8x8-mesh',
    name: '05. Bayer 8×8 Deep',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Matriks Bayer 8×8 (64 tingkat threshold) untuk gradasi halus bergaya retro-UI.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(ny, 1.25) * 0.8 + Math.sin(nx * Math.PI) * 0.2;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = (DomainMath.BAYER_8X8[y & 7][x & 7] + 0.5) / 64;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 6. Floyd-Steinberg Error Diffusion
  {
    id: 'floyd-steinberg',
    name: '06. Floyd-Steinberg',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi error klasik (7/16, 3/16, 5/16, 1/16) menciptakan tekstur organik tanpa garis grid.',
    generate(w, h, cfg) {
      const kernel = [
        [1, 0, 7],
        [-1, 1, 3],
        [0, 1, 5],
        [1, 1, 1],
      ];
      return runErrorDiffusion(
        w,
        h,
        (nx, ny) => Math.pow(ny, 1.35) * 0.78 + (1 - Math.abs(nx - 0.5) * 2) * 0.14 + DomainMath.hash2D(Math.floor(nx * w), Math.floor(ny * h), cfg.seed) * 0.08,
        kernel,
        16,
        cfg
      );
    },
  },

  // 7. Atkinson Macintosh Dither
  {
    id: 'atkinson-dither',
    name: '07. Atkinson Classic',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Algoritma Bill Atkinson (6/8 difusi error) dengan kontras tinggi & area highlight super bersih.',
    generate(w, h, cfg) {
      const kernel = [
        [1, 0, 1],
        [2, 0, 1],
        [-1, 1, 1],
        [0, 1, 1],
        [1, 1, 1],
        [0, 2, 1],
      ];
      return runErrorDiffusion(
        w,
        h,
        (nx, ny) => {
          const dx = nx - 0.5;
          const dy = ny - 0.95;
          const radial = 1 - Math.min(1, Math.sqrt(dx * dx * 1.2 + dy * dy * 1.1));
          return Math.pow(radial, 1.2);
        },
        kernel,
        8,
        cfg
      );
    },
  },

  // 8. Stucki Smooth Diffusion
  {
    id: 'stucki-smooth',
    name: '08. Stucki Smooth',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi error 12-tetangga (pembagi 42) untuk transisi tonal paling halus dan seimbang.',
    generate(w, h, cfg) {
      const kernel = [
        [1, 0, 8], [2, 0, 4],
        [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2],
        [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1],
      ];
      return runErrorDiffusion(
        w,
        h,
        (nx, ny) => {
          const n = DomainMath.fbm2D(nx * 3.2, ny * 3.2, cfg.seed, 3);
          return ny * 0.65 + n * 0.45;
        },
        kernel,
        42,
        cfg
      );
    },
  },

  // 9. Starlight Express Clusters (Terinspirasi gambar 3 kiri)
  {
    id: 'starlight-clusters',
    name: '09. Starlight Clusters',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Klaster blok dither terstruktur dengan pola catur mikro & kilau bintang ala arsip digital.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const blockSize = 8;
      for (let y = 0; y < h; y++) {
        const by = Math.floor(y / blockSize);
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const bx = Math.floor(x / blockSize);
          const blockEnergy = DomainMath.hash2D(bx, by, cfg.seed + 77);
          const blockMode = Math.floor(DomainMath.hash2D(bx + 11, by - 5, cfg.seed) * 3);
          const raw = ny * 0.68 + blockEnergy * 0.45 - 0.12;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);

          let threshold;
          if (blockMode === 0) {
            threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          } else if (blockMode === 1) {
            threshold = ((x + y) & 1) * 0.45 + 0.2;
          } else {
            threshold = DomainMath.hash2D(x, y, cfg.seed);
          }

          // Sparse starlight micro-dots di area kosong
          const star = DomainMath.hash2D(x, y, cfg.seed + 999) > 0.992 ? 2 : 0;
          out[y * w + x] = Math.max(star, DomainMath.quantizeMultiLevel(s, threshold));
        }
      }
      return out;
    },
  },

  // 10. Radial Horizon Vortex (Terinspirasi gambar 3 tengah-bawah biru)
  {
    id: 'radial-horizon-vortex',
    name: '10. Radial Horizon',
    category: 'Ordered & Halftone',
    shape: 'dot',
    description: 'Cahaya horizon melengkung dengan dot-matrix presisi yang memancar dari pusat bawah.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const dx = (nx - 0.5) * 1.45;
          const dy = (ny - 0.55) * 1.25;
          const dist = Math.sqrt(dx * dx + dy * dy);
          // Cincin horizon bercahaya + inti gelap di tengah
          const ring = Math.exp(-Math.pow((dist - 0.48) * 4.2, 2));
          const ambient = Math.max(0, 1 - dist * 1.1) * 0.35;
          const raw = ring * 0.92 + ambient;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.HALFTONE_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold * 0.75 + 0.08);
        }
      }
      return out;
    },
  },

  // 11. Stochastic Blue-Noise Dust
  {
    id: 'blue-noise-dust',
    name: '11. Blue-Noise Dust',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Distribusi R2 quasirandom (blue-noise approximation) tanpa pola kotak yang repetitif.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(ny, 1.3) * 0.85 + Math.pow(nx, 1.8) * 0.2;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.r2Noise(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 12. Halftone Circular Matrix
  {
    id: 'halftone-dots',
    name: '12. Halftone Dots',
    category: 'Ordered & Halftone',
    shape: 'dot',
    description: 'Grid titik halftone melingkar bergaya cetak modern dengan gradasi sudut kanan-bawah.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.sqrt(nx * nx + ny * ny) / 1.414;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = (DomainMath.HALFTONE_4X4[y & 3][x & 3] + 0.5) / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 13. Corner Vignette Pixelate
  {
    id: 'corner-vignette',
    name: '13. Corner Vignette',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Tekstur terkonsentrasi lembut di keempat sudut layar, menjaga fokus penuh di tengah.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = (y / Math.max(1, h - 1)) * 2 - 1;
        for (let x = 0; x < w; x++) {
          const nx = (x / Math.max(1, w - 1)) * 2 - 1;
          const dist = Math.sqrt(nx * nx + ny * ny) / 1.414;
          const raw = Math.pow(dist, 1.9);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const bayer = DomainMath.BAYER_8X8[y & 7][x & 7] / 64;
          const rnd = DomainMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, bayer * 0.55 + rnd * 0.45);
        }
      }
      return out;
    },
  },

  // 14. FBM Organic Cloud Dither
  {
    id: 'fbm-cloud-dither',
    name: '14. FBM Nebula Cloud',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Kabut nebula organik berbasis Fractional Brownian Motion yang dikuantisasi Bayer 4×4.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const cloud = DomainMath.fbm2D(nx * 4.5, ny * 3.5, cfg.seed, 3);
          const s = DomainMath.shapeSignal(cloud, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 15. Cross-Hatch Technical Matrix (Terinspirasi gambar 3 kanan atas)
  {
    id: 'cross-hatch-tech',
    name: '15. Technical Crosses',
    category: 'Generative & Glitch',
    shape: 'cross',
    description: 'Elemen tanda silang (+) bergaya terminal CAD & blok telemetry dengan densitas dinamis.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const patch = DomainMath.valueNoise2D(nx * 6, ny * 4, cfg.seed + 31);
          const raw = patch * 0.72 + ny * 0.35;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 16. Mosaic Block Glitch (Terinspirasi gambar 3 kanan bawah)
  {
    id: 'mosaic-block-glitch',
    name: '16. Mosaic Blocks',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Patch rektangular besar ala desain editorial Swiss dengan subdivisi dither tiap blok.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const bw = 12;
      const bh = 18;
      for (let y = 0; y < h; y++) {
        const by = Math.floor(y / bh);
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const bx = Math.floor(x / bw);
          const blockVal = DomainMath.hash2D(bx, by, cfg.seed + 404);
          const raw = blockVal * 0.75 + ny * 0.25;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 17. Diagonal Scanline Dither
  {
    id: 'diagonal-scanlines',
    name: '17. Diagonal Scanline',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Garis pindai diagonal 45° ter-dither untuk nuansa industrial teknis yang rapi.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const wave = (Math.sin((x + y) * 0.55) + 1) * 0.5;
          const raw = ny * 0.6 + wave * 0.3 + nx * 0.15;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = ((x + y) & 3) / 4;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 18. Wave Interference Matrix
  {
    id: 'wave-interference',
    name: '18. Wave Interference',
    category: 'Generative & Glitch',
    shape: 'dot',
    description: 'Interferensi dua sumber gelombang sinus 2D yang dikuantisasi ke dot-matrix.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const phase = (cfg.seed % 100) * 0.06;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const d1 = Math.hypot(nx - 0.25, ny - 0.75);
          const d2 = Math.hypot(nx - 0.8, ny - 0.3);
          const w1 = Math.sin(d1 * 24 + phase);
          const w2 = Math.cos(d2 * 20 - phase);
          const raw = (w1 + w2) * 0.25 + 0.5;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 19. Diamond Ordered Screen
  {
    id: 'diamond-screen',
    name: '19. Diamond Screen',
    category: 'Ordered & Halftone',
    shape: 'diamond',
    description: 'Matriks threshold 6×6 berbentuk belah ketupat dengan karakter geometris tajam.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(ny, 1.3) * 0.7 + (1 - Math.abs(nx - 0.5) * 1.4) * 0.3;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = (DomainMath.DIAMOND_6X6[y % 6][x % 6] + 0.5) / 36;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 20. Architectural Coordinate Grid (Terinspirasi gambar 3 bawah-tengah & kanan)
  {
    id: 'architectural-grid',
    name: '20. Geist Blueprint Grid',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Kisi koordinat arsitektural Vercel dengan persimpangan node & dither bayangan lembut.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const step = 8;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const onGridX = x % step === 0;
          const onGridY = y % step === 0;
          if (onGridX && onGridY) {
            // Node koordinat utama
            const nodePulse = DomainMath.fbm2D(nx * 3, ny * 3, cfg.seed, 2);
            const sNode = DomainMath.shapeSignal(nodePulse + 0.25, cfg.density, cfg.contrast, cfg.invert);
            out[y * w + x] = sNode > 0.35 ? 3 : 2;
          } else if (onGridX || onGridY) {
            // Garis bantu putus-putus halus
            const dash = ((x + y) & 1) === 0;
            const sLine = DomainMath.shapeSignal(ny * 0.65 + 0.15, cfg.density, cfg.contrast, cfg.invert);
            out[y * w + x] = dash && sLine > 0.32 ? 1 : 0;
          } else {
            // Sub-dither lembut di dekat bagian bawah
            const sub = Math.pow(ny, 2.2) * 0.65;
            const s = DomainMath.shapeSignal(sub, cfg.density, cfg.contrast, cfg.invert);
            const rnd = DomainMath.hash2D(x, y, cfg.seed);
            out[y * w + x] = s > rnd + 0.25 ? 1 : 0;
          }
        }
      }
      return out;
    },
  },

  // ==========================================================================
  // 30 TEKSTUR TAMBAHAN (21–50): OPTICAL, GLASS, CLASSIC DIFFUSION & GENERATIVE
  // ==========================================================================

  // 21. Fluted Halftone Columns (Gaya kolom vertikal stepped + diagonal halftone)
  {
    id: 'fluted-halftone-columns',
    name: '21. Fluted Halftone',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Kolom vertikal bertingkat dengan gradasi halftone diagonal rapat bergaya editorial.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const colSteps = 7;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const band = Math.floor(nx * colSteps);
          const localX = (nx * colSteps) % 1;
          const bandOffset = DomainMath.hash2D(band, 1, cfg.seed + 13) * 0.28;
          const raw = (1 - nx * 0.65) * 0.72 + (1 - localX) * 0.26 + ny * 0.14 - bandOffset;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const diagThreshold = ((x + y) & 1) * 0.5 + (DomainMath.HALFTONE_4X4[y & 3][x & 3] / 16) * 0.5;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, diagThreshold);
        }
      }
      return out;
    },
  },

  // 22. Ribbed Glass Ripples (Efek kaca bergelombang vertikal)
  {
    id: 'ribbed-glass-ripples',
    name: '22. Ribbed Glass',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Refraksi kaca berusuk vertikal dengan highlight cahaya lembut dan bayangan tajam.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const flutes = 14;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const rib = Math.pow((Math.sin(nx * Math.PI * flutes + ny * 1.2) + 1) * 0.5, 1.35);
          const sweep = Math.sin((nx * 0.7 + ny * 0.5) * Math.PI) * 0.38;
          const raw = rib * 0.62 + sweep;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_8X8[y & 7][x & 7] / 64;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 23. Brushed Anisotropic Grain (Logam tergores diagonal halus)
  {
    id: 'brushed-anisotropic',
    name: '23. Brushed Metal',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Serat anisotropik diagonal berkilau menyerupai permukaan logam terpoles.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const u = nx * 0.8 + ny * 0.6;
          const v = -nx * 0.6 + ny * 0.8;
          const streak = DomainMath.valueNoise2D(u * 26, v * 2.5, cfg.seed + 88);
          const sheen = Math.pow(Math.sin((nx * 1.15 - ny * 0.35) * Math.PI), 2) * 0.55;
          const raw = streak * 0.5 + sheen;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.interleavedGradientNoise(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 24. Plasma Ink Blobs (Metaballs organik ter-dither)
  {
    id: 'plasma-ink-blobs',
    name: '24. Plasma Blobs',
    category: 'Generative & Glitch',
    shape: 'dot',
    description: 'Gumpalan plasma organik bertepi kontras tinggi yang dikuantisasi ke dot-matrix.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const blobs = [
        { cx: 0.24, cy: 0.35, r: 0.24 },
        { cx: 0.68, cy: 0.28, r: 0.26 },
        { cx: 0.48, cy: 0.72, r: 0.28 },
        { cx: 0.84, cy: 0.78, r: 0.22 },
        { cx: 0.16, cy: 0.82, r: 0.20 },
      ];
      const jitterX = (DomainMath.hash2D(1, 2, cfg.seed) - 0.5) * 0.16;
      const jitterY = (DomainMath.hash2D(3, 4, cfg.seed) - 0.5) * 0.16;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          let field = 0;
          for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const dx = nx - (b.cx + (i % 2 === 0 ? jitterX : -jitterX));
            const dy = ny - (b.cy + (i % 2 === 0 ? jitterY : -jitterY));
            field += (b.r * b.r) / (dx * dx + dy * dy + 0.018);
          }
          const raw = DomainMath.clamp01((field - 0.85) * 0.42);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.HALFTONE_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 25. Stained Pixel Tiles (Patchwork ubin piksel multi-skala)
  {
    id: 'stained-pixel-tiles',
    name: '25. Stained Pixel Tiles',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Mozaik ubin kaca buram multi-skala dengan variasi luminositas berlapis.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const coarse = DomainMath.hash2D(x >> 3, y >> 3, cfg.seed + 21);
          const mid = DomainMath.hash2D(x >> 2, y >> 2, cfg.seed + 55);
          const fine = DomainMath.hash2D(x >> 1, y >> 1, cfg.seed + 91);
          const raw = coarse * 0.45 + mid * 0.35 + fine * 0.2;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold * 0.55 + 0.15);
        }
      }
      return out;
    },
  },

  // 26. Aurora Soft Matrix (Pendaran aurora lembut ber-matrix)
  {
    id: 'aurora-soft-matrix',
    name: '26. Aurora Matrix',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Pendaran cahaya aurora vertikal lembut yang disaring oleh grid dot-matrix rapat.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const warp = DomainMath.fbm2D(nx * 2.2, ny * 1.8, cfg.seed + 17, 3);
          const beam1 = Math.exp(-Math.pow((nx - 0.62 + (warp - 0.5) * 0.45) * 3.1, 2));
          const beam2 = Math.exp(-Math.pow((nx - 0.25 - (warp - 0.5) * 0.35) * 3.8, 2)) * 0.65;
          const vFade = Math.sin(ny * Math.PI * 0.92 + 0.12);
          const raw = (beam1 + beam2) * vFade;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_8X8[y & 7][x & 7] / 64;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 27. Silk Contour Wave (Gelombang pita sutra bertitik)
  {
    id: 'silk-contour-wave',
    name: '27. Silk Contour',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Lipatan gelombang sutra 3D dengan kerapatan titik mengikuti puncak kontur cahaya.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const shift = (cfg.seed % 60) * 0.1;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const curve = 0.5 + 0.28 * Math.sin(nx * 4.2 + shift) * Math.cos(ny * 2.4 - shift * 0.5);
          const dist = Math.abs(ny - curve);
          const crest = Math.exp(-dist * 7.5);
          const ripples = (Math.sin(dist * 38) + 1) * 0.16 * Math.exp(-dist * 2.2);
          const raw = crest * 0.88 + ripples;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.interleavedGradientNoise(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 28. Motion Glitch Streaks (Gaya sapuan blur horizontal Weiden Haus)
  {
    id: 'motion-glitch-streaks',
    name: '28. Motion Streaks',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Sapuan garis gerak horizontal berkecepatan tinggi dengan ujung terdisintegrasi piksel.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const rowStreak = DomainMath.fbm2D(0.4, ny * 11, cfg.seed + 109, 3);
        const rowShift = DomainMath.hash2D(0, y, cfg.seed + 7) * 0.24;
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const horizontal = Math.exp(-Math.pow((nx - 0.35 - rowShift) * 2.1, 2));
          const raw = rowStreak * horizontal * 1.15;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 29. Binary Stream Matrix (Baris data mikro horizontal)
  {
    id: 'binary-stream-matrix',
    name: '29. Binary Stream',
    category: 'Generative & Glitch',
    shape: 'bar',
    description: 'Aliran fragmen data biner horizontal dengan irama blok padat & renggang.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const rowActive = DomainMath.hash2D(0, y, cfg.seed + 303) > 0.14 ? 1 : 0.3;
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const word = DomainMath.hash2D(Math.floor(x / 3), y, cfg.seed + 41);
          const bit = DomainMath.hash2D(x, y, cfg.seed + 83);
          const wave = DomainMath.fbm2D(nx * 3.5, ny * 2.5, cfg.seed, 2);
          const raw = (word * 0.45 + bit * 0.3 + wave * 0.35) * rowActive;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = (x & 1) ? 0.42 : 0.58;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 30. Stepped Horizon Fog (Pita kabut atmosfer bertingkat dari bawah)
  {
    id: 'stepped-horizon-fog',
    name: '30. Stepped Horizon',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Tingkatan kabut horizontal yang mengkristal ke dalam anak tangga dither rapi.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const bands = 9;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const steppedY = Math.floor(ny * bands) / (bands - 1);
        const smoothMix = steppedY * 0.65 + ny * 0.35;
        for (let x = 0; x < w; x++) {
          const s = DomainMath.shapeSignal(Math.pow(smoothMix, 1.3), cfg.density, cfg.contrast, cfg.invert);
          const bayer = DomainMath.BAYER_8X8[y & 7][x & 7] / 64;
          const rnd = DomainMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, bayer * 0.78 + rnd * 0.22);
        }
      }
      return out;
    },
  },

  // 31. Perspective Fade Grid (Kisi gelap memudar menuju sudut terang)
  {
    id: 'perspective-fade-grid',
    name: '31. Fade Micro Grid',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Jaring mikro presisi yang memudar dramatis dari satu sudut menuju ruang gelap.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const cell = 5;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const isLine = x % cell === 0 || y % cell === 0;
          const cornerGlow = Math.pow(nx * 0.55 + ny * 0.65, 1.6);
          const raw = isLine ? cornerGlow * 1.15 : cornerGlow * 0.28;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 32. Micro Airbrush Grain (Stipple kabut halus super organik)
  {
    id: 'micro-airbrush-grain',
    name: '32. Airbrush Stipple',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Tekstur stipple semprotan udara super halus dengan gradasi diagonal bersih.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(nx * 0.58 + ny * 0.58, 1.25);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 33. Isometric Glow Cube (Cahaya kotak geometris di tengah/sudut)
  {
    id: 'isometric-glow-cube',
    name: '33. Geometric Prism',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Bidang prisma cahaya geometris dengan jatuh bayangan dither halus ke ruang gelap.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const dx = Math.abs(nx - 0.5);
          const dy = Math.abs(ny - 0.5);
          const boxDist = Math.max(dx * 1.4, dy * 1.4);
          const inside = boxDist < 0.36 ? 1 - boxDist * 1.4 : Math.exp(-(boxDist - 0.36) * 7) * 0.5;
          const directional = (nx * 0.6 + (1 - ny) * 0.5) * 0.85;
          const raw = inside * (0.45 + directional * 0.75);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.interleavedGradientNoise(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 34. Kinetic Twist Ribbon (Lengkungan pita cahaya S-curve)
  {
    id: 'kinetic-twist-ribbon',
    name: '34. Kinetic Ribbon',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Pita cahaya melengkung bergaya fotografi long-exposure yang diterjemahkan ke dither.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const spineY = 0.52 + Math.sin(nx * 5.2 - 0.6) * 0.22 * (0.4 + nx * 0.8);
          const thickness = 0.08 + 0.08 * Math.sin(nx * Math.PI);
          const d = Math.abs(ny - spineY);
          const glow = Math.exp(-Math.pow(d / thickness, 1.7));
          const halo = Math.exp(-d * 3.8) * 0.28;
          const raw = glow * 0.92 + halo;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.r2Noise(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 35. Jarvis-Judice-Ninke Error Diffusion (12-neighbor /48)
  {
    id: 'jarvis-judice-ninke',
    name: '35. Jarvis-Judice-Ninke',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi error 12-tetangga (pembagi 48) dengan ketajaman transisi kualitas cetak tinggi.',
    generate(w, h, cfg) {
      const kernel = [
        [1, 0, 7], [2, 0, 5],
        [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3],
        [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1],
      ];
      return runErrorDiffusion(
        w,
        h,
        (nx, ny) => Math.pow(ny, 1.45) * 0.72 + Math.pow(nx, 1.35) * 0.28,
        kernel,
        48,
        cfg
      );
    },
  },

  // 36. Burkes Error Diffusion (7-neighbor /32)
  {
    id: 'burkes-diffusion',
    name: '36. Burkes Diffusion',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Algoritma Burkes (pembagi 32) cepat dengan efek gelombang lembut pada bidang gradien.',
    generate(w, h, cfg) {
      const kernel = [
        [1, 0, 8], [2, 0, 4],
        [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2],
      ];
      return runErrorDiffusion(
        w,
        h,
        (nx, ny) => {
          const wave = (Math.sin(nx * 6.0 + ny * 3.0) + 1) * 0.22;
          return ny * 0.68 + wave;
        },
        kernel,
        32,
        cfg
      );
    },
  },

  // 37. Sierra Lite Error Diffusion (3-neighbor /4)
  {
    id: 'sierra-lite-diffusion',
    name: '37. Sierra Lite CRT',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi error Sierra-2-4A ultra-ringan (pembagi 4) bertekstur krispi ala monitor CRT.',
    generate(w, h, cfg) {
      const kernel = [
        [1, 0, 2],
        [-1, 1, 1],
        [0, 1, 1],
      ];
      return runErrorDiffusion(
        w,
        h,
        (nx, ny) => {
          const dist = Math.hypot((nx - 0.5) * 1.2, ny - 1.0);
          return Math.max(0, 1 - dist * 0.95);
        },
        kernel,
        4,
        cfg
      );
    },
  },

  // 38. Interleaved Gradient Noise (Modern GPU Dither)
  {
    id: 'interleaved-gradient-noise',
    name: '38. Interleaved IGN',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Algoritma Interleaved Gradient Noise (standar shader modern) bebas pola banding.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(ny, 1.35) * 0.8 + Math.sin(nx * Math.PI) * 0.22;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.interleavedGradientNoise(x, y, cfg.seed);
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 39. Checkerboard Fade (Papan catur piksel bergradasi)
  {
    id: 'checkerboard-fade',
    name: '39. Checkerboard Fade',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Pola papan catur 1-piksel klasik yang menipis halus dari dasar layar ke atas.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const check = (x + y) & 1;
          const raw = Math.pow(ny, 1.45);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = check === 0 ? 0.28 : 0.72;
          const jitter = (DomainMath.BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * 0.35;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, DomainMath.clamp01(threshold + jitter));
        }
      }
      return out;
    },
  },

  // 40. Vertical Scan Equalizer (Kolom vertikal seperti audio spektrum)
  {
    id: 'vertical-scan-equalizer',
    name: '40. Telemetry Bars',
    category: 'Generative & Glitch',
    shape: 'bar',
    description: 'Batang vertikal mirip spektrum audio/telemetry dengan puncak yang memudar ke piksel.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) {
        const nx = x / Math.max(1, w - 1);
        const colPeak = 0.25 + DomainMath.fbm2D(nx * 9.5, 0.5, cfg.seed + 61, 3) * 0.72;
        const microGap = x % 2 === 0 ? 1 : 0.55;
        for (let y = 0; y < h; y++) {
          const ny = y / Math.max(1, h - 1);
          const heightFromBottom = 1 - ny;
          const raw = heightFromBottom < colPeak
            ? (1 - heightFromBottom / Math.max(0.05, colPeak)) * microGap * 1.15
            : 0;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 41. Voronoi Cellular Mesh (Jaringan sel Voronoi)
  {
    id: 'voronoi-cellular-mesh',
    name: '41. Voronoi Cells',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Struktur seluler Voronoi prosedural dengan punggung batas sel yang ter-dither.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const v = DomainMath.voronoi2D(nx * 5.2, ny * 3.8, cfg.seed + 19);
          const ridge = Math.exp(-v.edge * 6.5);
          const raw = ridge * 0.82 + ny * 0.22;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 42. Topographic Isolines (Garis kontur peta elevasi)
  {
    id: 'topographic-isolines',
    name: '42. Topo Isolines',
    category: 'Generative & Glitch',
    shape: 'dot',
    description: 'Cincin elevasi topografi berbasis FBM noise yang diterjemahkan ke kontur piksel.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const elev = DomainMath.fbm2D(nx * 3.8, ny * 3.0, cfg.seed + 222, 3);
          const bands = Math.abs(Math.sin(elev * Math.PI * 10));
          const contour = bands > 0.84 ? 0.92 : elev * 0.42;
          const s = DomainMath.shapeSignal(contour, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 43. Concentric Moire (Interferensi lingkaran konsentris)
  {
    id: 'concentric-moire',
    name: '43. Concentric Moiré',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Dua pusat cincin konsentris yang saling bertabrakan menghasilkan ilusi optik moiré.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const d1 = Math.hypot((nx - 0.36) * 1.4, ny - 0.55);
          const d2 = Math.hypot((nx - 0.64) * 1.4, ny - 0.45);
          const r1 = (Math.sin(d1 * 42) + 1) * 0.5;
          const r2 = (Math.sin(d2 * 42) + 1) * 0.5;
          const raw = r1 * r2 * 1.15;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.HALFTONE_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 44. Spiral Vortex Dots (Pusaran spiral logaritmik)
  {
    id: 'spiral-vortex-dots',
    name: '44. Spiral Vortex',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Lengan spiral logaritmik halus berputar dari pusat layar dalam pola halftone.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const arms = 5;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const dx = (nx - 0.5) * 1.4;
          const dy = ny - 0.5;
          const r = Math.hypot(dx, dy);
          const angle = Math.atan2(dy, dx);
          const spiral = (Math.sin(angle * arms + r * 14) + 1) * 0.5;
          const falloff = Math.exp(-r * 1.1);
          const raw = spiral * 0.65 + falloff * 0.35;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 45. Matrix Data Waterfall (Air terjun kolom data berkilau)
  {
    id: 'matrix-data-waterfall',
    name: '45. Data Waterfall',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Kolom aliran vertikal dengan kepala piksel terang dan ekor jejak memudar.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) {
        const dropHead = DomainMath.hash2D(x, 1, cfg.seed + 111);
        const dropLen = 0.22 + DomainMath.hash2D(x, 2, cfg.seed + 222) * 0.45;
        const speedBias = DomainMath.hash2D(x, 3, cfg.seed + 333) > 0.25 ? 1 : 0.2;
        for (let y = 0; y < h; y++) {
          const ny = y / Math.max(1, h - 1);
          let dist = dropHead - ny;
          if (dist < 0) dist += 1;
          const trail = dist < dropLen ? Math.pow(1 - dist / dropLen, 1.8) * speedBias : 0;
          const s = DomainMath.shapeSignal(trail, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.hash2D(x, y, cfg.seed) * 0.65 + 0.12;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 46. Glitch Scan Tearing (Irisan pergeseran horizontal glitch)
  {
    id: 'glitch-scan-tearing',
    name: '46. Glitch Tearing',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Irisan horizontal terputus-putus dengan offset acak ala interferensi sinyal digital.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const sliceH = 5;
      for (let y = 0; y < h; y++) {
        const sliceId = Math.floor(y / sliceH);
        const shiftX = Math.floor((DomainMath.hash2D(sliceId, 0, cfg.seed + 707) - 0.5) * 18);
        const sliceBoost = DomainMath.hash2D(sliceId, 1, cfg.seed + 808) > 0.7 ? 0.3 : 0;
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const sx = x + shiftX;
          const n = DomainMath.valueNoise2D((sx / Math.max(1, w)) * 8, ny * 6, cfg.seed);
          const raw = ny * 0.55 + n * 0.4 + sliceBoost;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][Math.abs(sx) & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 47. Isometric Brick Weave (Anyaman bata piksel staggered)
  {
    id: 'isometric-brick-weave',
    name: '47. Pixel Weave',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Anyaman bata piksel berselang-seling yang menciptakan ritme tekstil mikro.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const rowShift = ((y >> 1) & 1) * 2;
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const brickX = (x + rowShift) & 3;
          const brickY = y & 1;
          const mortar = brickX === 0 || brickY === 0 ? 0.18 : 0.78;
          const raw = (ny * 0.72 + (1 - Math.abs(nx - 0.5)) * 0.28) * mortar + ny * 0.25;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_4X4[y & 3][x & 3] / 16;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 48. Swiss Editorial Split (Blok grid asimetris Swiss)
  {
    id: 'swiss-editorial-split',
    name: '48. Swiss Grid Split',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Pembagian bidang modular gaya tipografi Swiss dengan orientasi gradien berlawanan.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const qy = ny > 0.55 ? 1 : 0;
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const qx = nx > 0.38 ? (nx > 0.74 ? 2 : 1) : 0;
          const quadSeed = DomainMath.hash2D(qx, qy, cfg.seed + 15);
          const raw = (qx + qy) % 2 === 0
            ? ny * 0.75 + quadSeed * 0.3
            : (1 - nx) * 0.65 + quadSeed * 0.35;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_8X8[y & 7][x & 7] / 64;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 49. Dual Edge Curtains (Tirai simetris kiri-kanan)
  {
    id: 'dual-edge-curtains',
    name: '49. Edge Curtains',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Tirai piksel simetris membingkai sisi kiri dan kanan sambil menjaga tengah bersih total.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const edge = Math.abs(nx - 0.5) * 2;
          const raw = Math.pow(edge, 2.0) * (0.75 + ny * 0.35);
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.BAYER_8X8[y & 7][x & 7] / 64 * 0.45 + DomainMath.hash2D(x, y, cfg.seed) * 0.55;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },

  // 50. Polar Starburst (Sinar radial memancar dari horizon bawah)
  {
    id: 'polar-starburst',
    name: '50. Polar Starburst',
    category: 'Optical & Glass',
    shape: 'diamond',
    description: 'Berkas sinar radial yang memancar keluar dari pusat bawah melalui matriks diamond.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const rays = 16;
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const dx = nx - 0.5;
          const dy = ny - 1.05;
          const angle = Math.atan2(dy, dx);
          const dist = Math.hypot(dx * 1.2, dy);
          const ray = Math.pow((Math.cos(angle * rays) + 1) * 0.5, 1.4);
          const raw = ray * Math.max(0, 1 - dist * 0.72) + Math.exp(-dist * 2.5) * 0.35;
          const s = DomainMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DomainMath.DIAMOND_6X6[y % 6][x % 6] / 36;
          out[y * w + x] = DomainMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },
];

/**
 * Domain Repository: Registry untuk mencari strategi tekstur
 */
const TextureStrategyRepository = {
  getAll() {
    return DITHER_TEXTURE_STRATEGIES;
  },
  getById(id) {
    return DITHER_TEXTURE_STRATEGIES.find((t) => t.id === id) || DITHER_TEXTURE_STRATEGIES[0];
  },
  getCategories() {
    return [
      'All',
      'Gradient & Fade',
      'Ordered & Halftone',
      'Optical & Glass',
      'Error Diffusion',
      'Generative & Glitch',
    ];
  },
};

// ============================================================================
// LAYER 3: INFRASTRUCTURE LAYER (Adapters: OKLCH Color Engine, Canvas2D, Export)
// ============================================================================

/**
 * Infrastructure Adapter: OKLCH Color Converter (Rumus Björn Ottosson)
 * Mengonversi nilai OKLCH murni ke CSS oklch() string DAN ke sRGB 8-bit akurat
 * agar rendering di Canvas2D 100% konsisten di seluruh browser.
 */
const OklchColorAdapter = {
  toCss({ l, c, h }, alpha = 1) {
    const lStr = l.toFixed(3);
    const cStr = c.toFixed(3);
    const hStr = h.toFixed(1);
    return alpha < 1
      ? `oklch(${lStr} ${cStr} ${hStr} / ${(alpha * 100).toFixed(0)}%)`
      : `oklch(${lStr} ${cStr} ${hStr})`;
  },

  toRgb({ l, c, h }) {
    const hRad = (h * Math.PI) / 180;
    const a = c * Math.cos(hRad);
    const b = c * Math.sin(hRad);

    const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

    const l3 = l_ * l_ * l_;
    const m3 = m_ * m_ * m_;
    const s3 = s_ * s_ * s_;

    const rLin = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

    const gamma = (x) => {
      const clamped = x < 0 ? 0 : x > 1 ? 1 : x;
      return clamped <= 0.0031308
        ? 12.92 * clamped
        : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    };

    return {
      r: Math.round(gamma(rLin) * 255),
      g: Math.round(gamma(gLin) * 255),
      b: Math.round(gamma(bLin) * 255),
    };
  },

  toRgbaString(oklch, alpha = 1) {
    const { r, g, b } = this.toRgb(oklch);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  },
};

/**
 * Infrastructure Adapter: Canvas 2D High-DPI Renderer
 * Mengimplementasikan ITextureRendererPort untuk menggambar matrix hasil Domain
 * dengan dukungan pixelSize, gap, shape, opacity, dan animasi subtle shimmer.
 */
const Canvas2DTextureRenderer = {
  render(canvas, textureField, config, shimmerPhase = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const { width, height, cols, rows, matrix, shape } = textureField;
    const paletteGroup = VERCEL_OKLCH_PALETTES[config.paletteId] || VERCEL_OKLCH_PALETTES.neutral;
    const themeTokens = paletteGroup[config.themeMode] || paletteGroup.dark;

    // Bersihkan background dengan warna OKLCH Canvas Vercel
    ctx.fillStyle = OklchColorAdapter.toRgbaString(themeTokens.bg, 1);
    ctx.fillRect(0, 0, width, height);

    const step = config.pixelSize;
    const gap = Math.min(config.gap, Math.max(0, step - 1));
    const drawSize = Math.max(1, step - gap);
    const activeShape = config.shapeOverride === 'auto' ? shape : config.shapeOverride;

    // Precompute warna sRGB dari 3 level intensitas OKLCH
    const colors = [
      null,
      OklchColorAdapter.toRgbaString(themeTokens.inkLow, config.opacity * 0.72),
      OklchColorAdapter.toRgbaString(themeTokens.inkMid, config.opacity * 0.88),
      OklchColorAdapter.toRgbaString(themeTokens.inkHigh, config.opacity),
    ];

    // Batch drawing per level (1, 2, 3) untuk meminimalkan perubahan ctx.fillStyle (ultra cepat!)
    for (let level = 1; level <= 3; level++) {
      ctx.fillStyle = colors[level];

      if (activeShape === 'square') {
        for (let r = 0; r < rows; r++) {
          const py = r * step;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            let cellVal = matrix[rowOffset + c];
            if (cellVal === 0) continue;

            // Optional shimmer animation: sedikit modulasi level pada piksel terpilih
            if (shimmerPhase > 0 && ((c * 17 + r * 31) & 15) === 0) {
              const pulse = Math.sin(shimmerPhase + c * 0.4 + r * 0.3);
              if (pulse > 0.65 && cellVal < 3) cellVal += 1;
            }
            if (cellVal !== level) continue;
            ctx.fillRect(c * step, py, drawSize, drawSize);
          }
        }
      } else if (activeShape === 'dot') {
        ctx.beginPath();
        const half = step * 0.5;
        const radiusBase = (drawSize * 0.5) * (level === 1 ? 0.68 : level === 2 ? 0.86 : 1.0);
        for (let r = 0; r < rows; r++) {
          const cy = r * step + half;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            if (matrix[rowOffset + c] !== level) continue;
            const cx = c * step + half;
            ctx.moveTo(cx + radiusBase, cy);
            ctx.arc(cx, cy, Math.max(0.6, radiusBase), 0, Math.PI * 2);
          }
        }
        ctx.fill();
      } else if (activeShape === 'diamond') {
        ctx.beginPath();
        const half = step * 0.5;
        const rSize = drawSize * 0.52;
        for (let r = 0; r < rows; r++) {
          const cy = r * step + half;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            if (matrix[rowOffset + c] !== level) continue;
            const cx = c * step + half;
            ctx.moveTo(cx, cy - rSize);
            ctx.lineTo(cx + rSize, cy);
            ctx.lineTo(cx, cy + rSize);
            ctx.lineTo(cx - rSize, cy);
            ctx.closePath();
          }
        }
        ctx.fill();
      } else if (activeShape === 'cross') {
        const thickness = Math.max(1, Math.floor(drawSize / 3));
        const offset = Math.floor((drawSize - thickness) / 2);
        for (let r = 0; r < rows; r++) {
          const py = r * step;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            if (matrix[rowOffset + c] !== level) continue;
            const px = c * step;
            ctx.fillRect(px + offset, py, thickness, drawSize);
            ctx.fillRect(px, py + offset, drawSize, thickness);
          }
        }
      } else if (activeShape === 'bar') {
        const barH = Math.max(1, Math.floor(drawSize * 0.45));
        const offsetY = Math.floor((drawSize - barH) / 2);
        for (let r = 0; r < rows; r++) {
          const py = r * step + offsetY;
          const rowOffset = r * cols;
          for (let c = 0; c < cols; c++) {
            if (matrix[rowOffset + c] !== level) continue;
            ctx.fillRect(c * step, py, drawSize, barH);
          }
        }
      }
    }
  },
};

/**
 * Infrastructure Adapter: Clipboard & File Export (Sandbox Safe - Tanpa alert())
 */
const ExportAdapter = {
  copyText(text) {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch (err) {
      return false;
    }
  },

  downloadCanvasPng(canvas, filename) {
    try {
      if (!canvas) return false;
      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } catch (err) {
      return false;
    }
  },
};

// ============================================================================
// LAYER 2: APPLICATION LAYER (Use Cases & Orchestration)
// ============================================================================

/**
 * Use Case 1: GenerateTextureMatrixUseCase
 * Menjembatani konfigurasi UI ke Domain Strategy, menerapkan batas tinggi
 * dithering (ditherHeight + heightAnchor) dengan feathering piksel alami,
 * dan menghitung metrik performa.
 */
function executeGenerateTextureMatrix(width, height, config) {
  const t0 = performance.now();
  const strategy = TextureStrategyRepository.getById(config.textureId);
  const step = Math.max(2, config.pixelSize);
  const cols = Math.max(4, Math.ceil(width / step));
  const rows = Math.max(4, Math.ceil(height / step));

  const heightRatio = DomainMath.clamp01(config.ditherHeight ?? 1);
  const anchor = config.heightAnchor || 'bottom';

  let matrix;
  if (heightRatio >= 0.995) {
    matrix = strategy.generate(cols, rows, config);
  } else {
    matrix = new Uint8Array(cols * rows);
    const activeRows = Math.max(4, Math.round(rows * heightRatio));
    const subMatrix = strategy.generate(cols, activeRows, config);
    const featherRows = Math.max(2, Math.min(14, Math.round(activeRows * 0.22)));

    const applyRow = (srcRow, dstRow, fadeFactor) => {
      const srcOff = srcRow * cols;
      const dstOff = dstRow * cols;
      if (fadeFactor >= 0.999) {
        for (let c = 0; c < cols; c++) {
          matrix[dstOff + c] = subMatrix[srcOff + c];
        }
      } else {
        for (let c = 0; c < cols; c++) {
          const val = subMatrix[srcOff + c];
          if (val === 0) continue;
          const edgeThreshold =
            (DomainMath.BAYER_4X4[dstRow & 3][c & 3] / 16) * 0.6 +
            DomainMath.hash2D(c, dstRow, config.seed) * 0.4;
          matrix[dstOff + c] = fadeFactor > edgeThreshold ? val : 0;
        }
      }
    };

    if (anchor === 'bottom') {
      const startRow = rows - activeRows;
      for (let r = 0; r < activeRows; r++) {
        const fade = r < featherRows ? (r + 1) / (featherRows + 1) : 1;
        applyRow(r, startRow + r, fade);
      }
    } else if (anchor === 'top') {
      for (let r = 0; r < activeRows; r++) {
        const distFromEnd = activeRows - 1 - r;
        const fade = distFromEnd < featherRows ? (distFromEnd + 1) / (featherRows + 1) : 1;
        applyRow(r, r, fade);
      }
    } else if (anchor === 'center') {
      const startRow = Math.floor((rows - activeRows) / 2);
      for (let r = 0; r < activeRows; r++) {
        const dTop = r;
        const dBot = activeRows - 1 - r;
        const dMin = Math.min(dTop, dBot);
        const fade = dMin < featherRows ? (dMin + 1) / (featherRows + 1) : 1;
        applyRow(r, startRow + r, fade);
      }
    } else if (anchor === 'edges') {
      const topBand = Math.max(2, Math.floor(activeRows / 2));
      const botBand = Math.max(2, activeRows - topBand);
      const edgeFeather = Math.max(2, Math.min(10, Math.round(topBand * 0.3)));
      for (let r = 0; r < topBand; r++) {
        const distEnd = topBand - 1 - r;
        const fade = distEnd < edgeFeather ? (distEnd + 1) / (edgeFeather + 1) : 1;
        applyRow(r, r, fade);
      }
      const botStart = rows - botBand;
      const srcBotStart = activeRows - botBand;
      for (let r = 0; r < botBand; r++) {
        const fade = r < edgeFeather ? (r + 1) / (edgeFeather + 1) : 1;
        applyRow(srcBotStart + r, botStart + r, fade);
      }
    }
  }

  const computeMs = performance.now() - t0;

  return {
    strategy,
    width,
    height,
    cols,
    rows,
    matrix,
    shape: strategy.shape,
    computeMs,
    totalCells: cols * rows,
  };
}

/**
 * Use Case 2: ExportIntegrationSnippetUseCase
 * Menghasilkan potongan kode CSS OKLCH & konfigurasi komponen <DitherBackground />
 * siap tempel ke dashboard produksi user.
 */
function executeBuildIntegrationSnippet(config) {
  const palette = VERCEL_OKLCH_PALETTES[config.paletteId] || VERCEL_OKLCH_PALETTES.neutral;
  const tokens = palette[config.themeMode];
  const strategy = TextureStrategyRepository.getById(config.textureId);

  return `/* Vercel OKLCH Tokens — ${palette.name} (${config.themeMode.toUpperCase()}) */
:root {
  --dither-bg: ${OklchColorAdapter.toCss(tokens.bg)};
  --dither-surface: ${OklchColorAdapter.toCss(tokens.surface)};
  --dither-border: ${OklchColorAdapter.toCss(tokens.border)};
  --dither-ink-low: ${OklchColorAdapter.toCss(tokens.inkLow)};
  --dither-ink-mid: ${OklchColorAdapter.toCss(tokens.inkMid)};
  --dither-ink-high: ${OklchColorAdapter.toCss(tokens.inkHigh)};
}

/* ${strategy.name} */
<DitherBackground
  textureId="${config.textureId}"
  paletteId="${config.paletteId}"
  themeMode="${config.themeMode}"
  ditherHeight={${config.ditherHeight}}
  heightAnchor="${config.heightAnchor}"
  pixelSize={${config.pixelSize}}
  gap={${config.gap}}
  density={${config.density}}
  contrast={${config.contrast}}
  opacity={${config.opacity}}
  seed={${config.seed}}
  invert={${config.invert}}
  shapeOverride="${config.shapeOverride}"
  animated={${config.animated}}
/>`;
}

// ============================================================================
// LAYER 4: PRESENTATION LAYER (Reusable Component + Interactive Studio)
// ============================================================================

/**
 * REUSABLE COMPONENT: <DitherBackground />
 * Komponen utama yang bisa langsung dipasang sebagai background <body> dashboard.
 * Responsif otomatis menggunakan ResizeObserver & merender via Application/Infrastructure layer.
 */
const DitherBackground = React.forwardRef(({ config, className = '', onMetrics }, externalRef) => {
  const internalRef = useRef(null);
  const canvasRef = externalRef || internalRef;
  const containerRef = useRef(null);
  const fieldCacheRef = useRef(null);
  const [size, setSize] = useState({ width: 800, height: 600 });

  // Pantau ukuran container agar canvas selalu responsif tanpa distorsi
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(100, Math.floor(rect.height));
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Recompute matrix saat ukuran atau parameter algoritma berubah
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);

    const ctx = canvas.getContext('2d', { alpha: false });
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const field = executeGenerateTextureMatrix(size.width, size.height, config);
    fieldCacheRef.current = field;
    Canvas2DTextureRenderer.render(canvas, field, config, 0);

    if (onMetrics) {
      onMetrics({
        computeMs: field.computeMs,
        cols: field.cols,
        rows: field.rows,
        totalCells: field.totalCells,
        canvasHeight: size.height,
      });
    }
  }, [
    size.width,
    size.height,
    config.textureId,
    config.paletteId,
    config.themeMode,
    config.ditherHeight,
    config.heightAnchor,
    config.pixelSize,
    config.gap,
    config.density,
    config.contrast,
    config.opacity,
    config.seed,
    config.invert,
    config.shapeOverride,
    canvasRef,
    onMetrics,
  ]);

  // Loop animasi shimmer halus (opsional, hemat CPU ~18fps)
  useEffect(() => {
    if (!config.animated) return;
    let rafId;
    let lastTime = 0;
    let phase = 0;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastTime < 55) return;
      lastTime = now;
      phase += 0.22;
      if (canvasRef.current && fieldCacheRef.current) {
        Canvas2DTextureRenderer.render(canvasRef.current, fieldCacheRef.current, config, phase);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [config, canvasRef]);

  return (
    <div ref={containerRef} className={`w-full h-full overflow-hidden ${className}`}>
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
});

/**
 * Thumbnail Live Renderer untuk kartu di galeri 50 tekstur
 */
const TextureThumbnail = React.memo(({ strategy, paletteId, themeMode, seed, invert }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 136;
    const h = 76;
    canvas.width = w;
    canvas.height = h;

    const thumbConfig = {
      textureId: strategy.id,
      paletteId,
      themeMode,
      ditherHeight: 1,
      heightAnchor: 'bottom',
      pixelSize: 3,
      gap: 1,
      density: 0.56,
      contrast: 1.15,
      opacity: 0.95,
      seed,
      invert,
      shapeOverride: 'auto',
      animated: false,
    };

    const field = executeGenerateTextureMatrix(w, h, thumbConfig);
    Canvas2DTextureRenderer.render(canvas, field, thumbConfig, 0);
  }, [strategy.id, paletteId, themeMode, seed, invert]);

  return <canvas ref={canvasRef} className="block w-full h-full object-cover" />;
});

/**
 * Inline SVG Icons (Tanpa dependensi eksternal, selalu crisp)
 */
const Icons = {
  Sliders: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
      <line x1="2" y1="14" x2="6" y2="14" /><line x1="10" y1="8" x2="14" y2="8" /><line x1="18" y1="16" x2="22" y2="16" />
    </svg>
  ),
  Grid: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  Search: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Download: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  Sun: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  ),
  Moon: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  ),
  Layers: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" />
    </svg>
  ),
  Shuffle: () => (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 3 21 3 21 8" /><line x1="4" y1="20" x2="21" y2="3" />
      <polyline points="21 16 21 21 16 21" /><line x1="15" y1="15" x2="21" y2="21" />
      <line x1="4" y1="4" x2="9" y2="9" />
    </svg>
  ),
  Copy: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  Check: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  ChevronRight: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  ChevronLeft: () => (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  ),
};

/**
 * Komponen Slider Minimalis Bergaya Vercel
 */
function GeistSlider({ label, value, min, max, step, displayValue, onChange, isDark }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className={isDark ? 'text-neutral-400' : 'text-neutral-600'}>{label}</span>
        <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${isDark ? 'bg-neutral-900 text-neutral-200 border border-neutral-800' : 'bg-neutral-100 text-neutral-800 border border-neutral-200'}`}>
          {displayValue}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-current ${
          isDark ? 'bg-neutral-800 text-white' : 'bg-neutral-200 text-neutral-900'
        }`}
      />
    </div>
  );
}

/**
 * MAIN APPLICATION: Vercel OKLCH Dither Texture Studio
 */
export default function App() {
  // State Konfigurasi Utama (Domain Value Object)
  const [config, setConfig] = useState({
    textureId: 'bottom-cascade',
    paletteId: 'neutral',
    themeMode: 'dark',
    ditherHeight: 1.0,
    heightAnchor: 'bottom',
    pixelSize: 5,
    gap: 1,
    density: 0.54,
    contrast: 1.15,
    opacity: 0.92,
    seed: 1337,
    invert: false,
    shapeOverride: 'auto',
    animated: false,
  });

  // UI Studio States
  const [activeTab, setActiveTab] = useState('gallery'); // 'gallery' | 'controls'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [panelOpen, setPanelOpen] = useState(true);
  const [showDashboardGhost, setShowDashboardGhost] = useState(false);
  const [metrics, setMetrics] = useState({ computeMs: 0, cols: 0, rows: 0, totalCells: 0, canvasHeight: 0 });
  const [toast, setToast] = useState(null);

  const mainCanvasRef = useRef(null);
  const isDark = config.themeMode === 'dark';

  const currentPalette = VERCEL_OKLCH_PALETTES[config.paletteId] || VERCEL_OKLCH_PALETTES.neutral;
  const currentTokens = currentPalette[config.themeMode];
  const currentStrategy = useMemo(
    () => TextureStrategyRepository.getById(config.textureId),
    [config.textureId]
  );

  const filteredStrategies = useMemo(() => {
    const all = TextureStrategyRepository.getAll();
    const q = searchQuery.trim().toLowerCase();
    return all.filter((s) => {
      const matchCat = categoryFilter === 'All' || s.category === categoryFilter;
      const matchQ = !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [categoryFilter, searchQuery]);

  const integrationSnippet = useMemo(
    () => executeBuildIntegrationSnippet(config),
    [config]
  );

  const updateConfig = useCallback((patch) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const showToastMessage = useCallback((message) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const handleCopySnippet = () => {
    const ok = ExportAdapter.copyText(integrationSnippet);
    showToastMessage(ok ? 'Snippet OKLCH & React berhasil disalin!' : 'Gagal menyalin ke clipboard.');
  };

  const handleDownloadPng = () => {
    const filename = `vercel-dither-${config.textureId}-${config.paletteId}-${config.themeMode}.png`;
    const ok = ExportAdapter.downloadCanvasPng(mainCanvasRef.current, filename);
    showToastMessage(ok ? `Mengunduh ${filename}` : 'Gagal mengekspor PNG.');
  };

  const handleMetrics = useCallback((m) => {
    setMetrics(m);
  }, []);

  // Inline CSS Variables OKLCH untuk seluruh tampilan studio agar selaras 100% dengan palet aktif
  const studioThemeStyle = {
    '--geist-bg': OklchColorAdapter.toCss(currentTokens.bg),
    '--geist-surface': OklchColorAdapter.toCss(currentTokens.surface),
    '--geist-border': OklchColorAdapter.toCss(currentTokens.border),
    '--geist-accent': OklchColorAdapter.toCss(currentTokens.accent),
    backgroundColor: OklchColorAdapter.toCss(currentTokens.bg),
  };

  return (
    <div
      style={studioThemeStyle}
      className={`relative w-screen h-screen overflow-hidden select-none font-sans transition-colors duration-300 ${
        isDark ? 'text-neutral-100' : 'text-neutral-900'
      }`}
    >
      {/* ====================================================================
          FULL-VIEWPORT BODY TEXTURE LAYER (Live Preview)
         ==================================================================== */}
      <div className="absolute inset-0 z-0">
        <DitherBackground ref={mainCanvasRef} config={config} onMetrics={handleMetrics} />
      </div>

      {/* ====================================================================
          OPSIONAL: SUBTLE DASHBOARD MOCKUP OVERLAY (Untuk menguji kontras body)
         ==================================================================== */}
      {showDashboardGhost && (
        <div
          className={`absolute inset-0 z-10 pointer-events-none flex items-center justify-center p-6 sm:p-10 transition-all duration-300 ${
            panelOpen ? 'lg:pr-[420px]' : ''
          }`}
        >
          <div className="w-full max-w-3xl space-y-4">
            {/* Ghost Header */}
            <div className="flex items-center justify-between px-1">
              <div>
                <div className={`text-xs font-mono uppercase tracking-wider ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                  Body Background Contrast Test
                </div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Dashboard Surface Preview
                </h2>
              </div>
              <span
                style={{ borderColor: 'var(--geist-border)', backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.8) }}
                className="text-[11px] font-mono px-2.5 py-1 rounded-full border backdrop-blur-md"
              >
                {currentStrategy.name}
              </span>
            </div>

            {/* Ghost Main Card */}
            <div
              style={{
                backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.78),
                borderColor: 'var(--geist-border)',
              }}
              className="rounded-xl border p-5 backdrop-blur-md shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-sm font-medium">Active Storage & Telemetry Node</div>
                  <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                    Mockup transparan ini hanya untuk menguji bagaimana tekstur dither bernapas di belakang kartu dashboard.
                  </div>
                </div>
                <div
                  style={{ backgroundColor: 'var(--geist-accent)' }}
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Texture Cells', val: metrics.totalCells.toLocaleString() },
                  { label: 'Grid Matrix', val: `${metrics.cols} × ${metrics.rows}` },
                  { label: 'Compute Time', val: `${metrics.computeMs.toFixed(2)} ms` },
                ].map((item) => (
                  <div
                    key={item.label}
                    style={{
                      backgroundColor: OklchColorAdapter.toCss(currentTokens.bg, 0.65),
                      borderColor: 'var(--geist-border)',
                    }}
                    className="rounded-lg border p-3"
                  >
                    <div className={`text-[11px] ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>{item.label}</div>
                    <div className="text-base font-semibold font-mono mt-1">{item.val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TOP-LEFT FLOATING BADGE & QUICK ACTIONS
         ==================================================================== */}
      <div className="absolute top-4 left-4 right-4 sm:right-auto z-20 flex flex-wrap items-center gap-2 pointer-events-auto">
        <div
          style={{
            backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.85),
            borderColor: 'var(--geist-border)',
          }}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl border backdrop-blur-md shadow-lg"
        >
          {/* Vercel Triangle Mark */}
          <span
            style={{ backgroundColor: 'var(--geist-accent)' }}
            className="w-2.5 h-2.5 rounded-sm shrink-0"
          />
          <div className="leading-tight">
            <div className="text-xs font-semibold tracking-tight flex items-center gap-1.5">
              <span>{currentStrategy.name}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-neutral-200 text-neutral-700'}`}>
                {currentPalette.name}
              </span>
            </div>
            <div className={`text-[10px] font-mono ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              {metrics.cols}×{metrics.rows} • H {Math.round(config.ditherHeight * 100)}% • {metrics.computeMs.toFixed(1)}ms
            </div>
          </div>
        </div>

        {/* Toggle Ghost Dashboard Overlay */}
        <button
          onClick={() => setShowDashboardGhost((v) => !v)}
          style={{
            backgroundColor: showDashboardGhost
              ? OklchColorAdapter.toCss(currentTokens.accent, 0.18)
              : OklchColorAdapter.toCss(currentTokens.surface, 0.85),
            borderColor: showDashboardGhost ? 'var(--geist-accent)' : 'var(--geist-border)',
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border backdrop-blur-md text-xs font-medium transition-all hover:opacity-90 cursor-pointer shadow-lg"
          title="Uji kontras dengan mockup kartu dashboard"
        >
          <Icons.Layers />
          <span className="hidden sm:inline">{showDashboardGhost ? 'Hide Mockup' : 'Test on Card'}</span>
        </button>

        {/* Toggle Dark / Light Mode */}
        <button
          onClick={() => updateConfig({ themeMode: isDark ? 'light' : 'dark' })}
          style={{
            backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.85),
            borderColor: 'var(--geist-border)',
          }}
          className="p-2 rounded-xl border backdrop-blur-md transition-all hover:opacity-90 cursor-pointer shadow-lg"
          title={isDark ? 'Ganti ke Light Mode (OKLCH)' : 'Ganti ke Dark Mode (OKLCH)'}
        >
          {isDark ? <Icons.Sun /> : <Icons.Moon />}
        </button>

        {/* Button Buka Panel saat Panel Ditutup */}
        {!panelOpen && (
          <button
            onClick={() => setPanelOpen(true)}
            style={{
              backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.9),
              borderColor: 'var(--geist-border)',
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border backdrop-blur-md text-xs font-medium cursor-pointer shadow-lg"
          >
            <Icons.ChevronLeft />
            <span>Textures (50)</span>
          </button>
        )}
      </div>

      {/* ====================================================================
          RIGHT DOCKABLE STUDIO PANEL (50 Textures + OKLCH & Height Controls)
         ==================================================================== */}
      <aside
        style={{
          backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.88),
          borderColor: 'var(--geist-border)',
        }}
        className={`fixed top-3 bottom-3 right-3 z-30 w-[calc(100vw-24px)] sm:w-[390px] rounded-2xl border backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          panelOpen ? 'translate-x-0' : 'translate-x-[calc(100%+24px)]'
        }`}
      >
        {/* Header Panel */}
        <div
          style={{ borderColor: 'var(--geist-border)' }}
          className="px-4 py-3 border-b flex items-center justify-between shrink-0"
        >
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold tracking-tight">Dither Textures</h1>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full border ${isDark ? 'border-neutral-700 text-neutral-300' : 'border-neutral-300 text-neutral-700'}`}>
              {DITHER_TEXTURE_STRATEGIES.length}
            </span>
          </div>

          <button
            onClick={() => setPanelOpen(false)}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              isDark ? 'border-neutral-800 hover:bg-neutral-800 text-neutral-300' : 'border-neutral-200 hover:bg-neutral-200 text-neutral-700'
            }`}
            title="Sembunyikan panel untuk melihat 100% tekstur"
          >
            <Icons.ChevronRight />
          </button>
        </div>

        {/* Navigation Tabs (Hanya Gallery & Controls — bersih tanpa bloat) */}
        <div
          style={{ borderColor: 'var(--geist-border)' }}
          className="px-3 py-2 border-b grid grid-cols-2 gap-1.5 shrink-0"
        >
          {[
            { id: 'gallery', label: '50 Patterns', icon: Icons.Grid },
            { id: 'controls', label: 'Height & OKLCH', icon: Icons.Sliders },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-neutral-100 text-neutral-950 shadow-sm'
                      : 'bg-neutral-900 text-white shadow-sm'
                    : isDark
                    ? 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/60'
                }`}
              >
                <Icon />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          {/* ---------------- TAB 1: GALERI 50 TEKSTUR ---------------- */}
          {activeTab === 'gallery' && (
            <>
              {/* Quick Search */}
              <div
                style={{
                  backgroundColor: OklchColorAdapter.toCss(currentTokens.bg, 0.72),
                  borderColor: 'var(--geist-border)',
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border"
              >
                <span className={isDark ? 'text-neutral-500' : 'text-neutral-400'}>
                  <Icons.Search />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari 50 pola (bayer, glass, halftone, voronoi...)"
                  className="w-full bg-transparent text-xs outline-none placeholder:text-neutral-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="text-[10px] text-neutral-400 hover:text-neutral-200 cursor-pointer px-1"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Filter Kategori */}
              <div className="flex flex-wrap gap-1.5">
                {TextureStrategyRepository.getCategories().map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`text-[11px] px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                        active
                          ? isDark
                            ? 'bg-neutral-100 text-neutral-950 border-neutral-100 font-medium'
                            : 'bg-neutral-900 text-white border-neutral-900 font-medium'
                          : isDark
                          ? 'border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200'
                          : 'border-neutral-300 text-neutral-600 hover:border-neutral-400 hover:text-neutral-900'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Grid 2 Kolom Live Thumbnail */}
              <div className="grid grid-cols-2 gap-2.5">
                {filteredStrategies.map((strategy) => {
                  const selected = config.textureId === strategy.id;
                  return (
                    <button
                      key={strategy.id}
                      onClick={() => updateConfig({ textureId: strategy.id })}
                      style={{
                        borderColor: selected ? 'var(--geist-accent)' : 'var(--geist-border)',
                      }}
                      className={`group text-left rounded-xl border overflow-hidden transition-all cursor-pointer focus:outline-none ${
                        selected ? 'ring-1 ring-offset-0 shadow-md scale-[1.01]' : 'hover:opacity-95'
                      }`}
                    >
                      <div className="h-[72px] w-full relative overflow-hidden">
                        <TextureThumbnail
                          strategy={strategy}
                          paletteId={config.paletteId}
                          themeMode={config.themeMode}
                          seed={config.seed}
                          invert={config.invert}
                        />
                        {selected && (
                          <div
                            style={{ backgroundColor: 'var(--geist-accent)' }}
                            className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center ${
                              isDark && config.paletteId === 'neutral' ? 'text-neutral-950' : 'text-white'
                            }`}
                          >
                            <Icons.Check />
                          </div>
                        )}
                      </div>
                      <div
                        style={{ backgroundColor: OklchColorAdapter.toCss(currentTokens.bg, 0.92) }}
                        className="px-2.5 py-1.5"
                      >
                        <div className="text-[11px] font-semibold truncate">{strategy.name}</div>
                        <div className={`text-[10px] truncate ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                          {strategy.category}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredStrategies.length === 0 && (
                <div className="py-8 text-center text-xs text-neutral-500">
                  Tidak ada pola yang cocok dengan "{searchQuery}".
                </div>
              )}
            </>
          )}

          {/* ---------------- TAB 2: HEIGHT, OKLCH PALETTE & FINE-TUNING ---------------- */}
          {activeTab === 'controls' && (
            <>
              {/* Deskripsi Algoritma Aktif */}
              <div
                style={{
                  backgroundColor: OklchColorAdapter.toCss(currentTokens.bg, 0.7),
                  borderColor: 'var(--geist-border)',
                }}
                className="rounded-xl border p-3 space-y-1"
              >
                <div className="text-xs font-semibold">{currentStrategy.name}</div>
                <p className={`text-[11px] leading-relaxed ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
                  {currentStrategy.description}
                </p>
              </div>

              {/* Dither Height & Vertical Anchor */}
              <div
                style={{
                  backgroundColor: OklchColorAdapter.toCss(currentTokens.bg, 0.55),
                  borderColor: 'var(--geist-border)',
                }}
                className="rounded-xl border p-3 space-y-3"
              >
                <GeistSlider
                  label="Dither Height"
                  value={config.ditherHeight}
                  min={0.1}
                  max={1.0}
                  step={0.01}
                  displayValue={
                    metrics.canvasHeight
                      ? `${Math.round(config.ditherHeight * 100)}% · ${Math.round(metrics.canvasHeight * config.ditherHeight)}px`
                      : `${Math.round(config.ditherHeight * 100)}%`
                  }
                  onChange={(v) => updateConfig({ ditherHeight: v })}
                  isDark={isDark}
                />

                <div className="space-y-1.5">
                  <span className={`text-[11px] ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
                    Height Anchor
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { id: 'bottom', label: 'Bottom' },
                      { id: 'top', label: 'Top' },
                      { id: 'center', label: 'Center' },
                      { id: 'edges', label: 'Edges' },
                    ].map((anc) => {
                      const active = config.heightAnchor === anc.id;
                      return (
                        <button
                          key={anc.id}
                          onClick={() => updateConfig({ heightAnchor: anc.id })}
                          className={`py-1 rounded-lg border text-[11px] transition-all cursor-pointer ${
                            active
                              ? isDark
                                ? 'bg-neutral-100 text-neutral-950 border-neutral-100 font-medium'
                                : 'bg-neutral-900 text-white border-neutral-900 font-medium'
                              : isDark
                              ? 'border-neutral-800 text-neutral-400 hover:border-neutral-700'
                              : 'border-neutral-300 text-neutral-600 hover:border-neutral-400'
                          }`}
                        >
                          {anc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Vercel OKLCH Palette Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Vercel OKLCH Palette</span>
                  <span className={`text-[10px] font-mono ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                    {OklchColorAdapter.toCss(currentTokens.accent)}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {Object.values(VERCEL_OKLCH_PALETTES).map((pal) => {
                    const active = config.paletteId === pal.id;
                    const t = pal[config.themeMode];
                    return (
                      <button
                        key={pal.id}
                        onClick={() => updateConfig({ paletteId: pal.id })}
                        style={{
                          borderColor: active ? OklchColorAdapter.toCss(t.accent) : 'var(--geist-border)',
                          backgroundColor: OklchColorAdapter.toCss(t.bg, 0.8),
                        }}
                        className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all cursor-pointer ${
                          active ? 'scale-[1.03] shadow-sm' : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center -space-x-1">
                          <span
                            style={{ backgroundColor: OklchColorAdapter.toCss(t.inkLow) }}
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                          />
                          <span
                            style={{ backgroundColor: OklchColorAdapter.toCss(t.inkMid) }}
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                          />
                          <span
                            style={{ backgroundColor: OklchColorAdapter.toCss(t.inkHigh) }}
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                          />
                        </div>
                        <span className="text-[10px] font-medium truncate w-full text-center">
                          {pal.name.replace('Geist ', '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Parameter Sliders */}
              <div className="space-y-3.5 pt-1">
                <GeistSlider
                  label="Pixel Size"
                  value={config.pixelSize}
                  min={2}
                  max={14}
                  step={1}
                  displayValue={`${config.pixelSize}px`}
                  onChange={(v) => updateConfig({ pixelSize: v })}
                  isDark={isDark}
                />
                <GeistSlider
                  label="Cell Gap"
                  value={config.gap}
                  min={0}
                  max={4}
                  step={1}
                  displayValue={`${config.gap}px`}
                  onChange={(v) => updateConfig({ gap: v })}
                  isDark={isDark}
                />
                <GeistSlider
                  label="Density / Coverage"
                  value={config.density}
                  min={0.1}
                  max={0.95}
                  step={0.01}
                  displayValue={`${Math.round(config.density * 100)}%`}
                  onChange={(v) => updateConfig({ density: v })}
                  isDark={isDark}
                />
                <GeistSlider
                  label="Contrast Curve"
                  value={config.contrast}
                  min={0.3}
                  max={2.4}
                  step={0.05}
                  displayValue={`${config.contrast.toFixed(2)}×`}
                  onChange={(v) => updateConfig({ contrast: v })}
                  isDark={isDark}
                />
                <GeistSlider
                  label="Texture Opacity"
                  value={config.opacity}
                  min={0.15}
                  max={1.0}
                  step={0.01}
                  displayValue={`${Math.round(config.opacity * 100)}%`}
                  onChange={(v) => updateConfig({ opacity: v })}
                  isDark={isDark}
                />
              </div>

              {/* Bentuk Sel Piksel */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-medium">Pixel Geometry</span>
                <div className="grid grid-cols-6 gap-1">
                  {['auto', 'square', 'dot', 'diamond', 'cross', 'bar'].map((sh) => {
                    const active = config.shapeOverride === sh;
                    return (
                      <button
                        key={sh}
                        onClick={() => updateConfig({ shapeOverride: sh })}
                        className={`py-1.5 rounded-lg border text-[10px] capitalize transition-all cursor-pointer ${
                          active
                            ? isDark
                              ? 'bg-neutral-100 text-neutral-950 border-neutral-100 font-medium'
                              : 'bg-neutral-900 text-white border-neutral-900 font-medium'
                            : isDark
                            ? 'border-neutral-800 text-neutral-400 hover:border-neutral-700'
                            : 'border-neutral-300 text-neutral-600 hover:border-neutral-400'
                        }`}
                      >
                        {sh}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggles & Seed */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  onClick={() => updateConfig({ invert: !config.invert })}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    config.invert
                      ? isDark
                        ? 'bg-neutral-100 text-neutral-950 border-neutral-100'
                        : 'bg-neutral-900 text-white border-neutral-900'
                      : isDark
                      ? 'border-neutral-800 text-neutral-300 hover:bg-neutral-800/70'
                      : 'border-neutral-300 text-neutral-700 hover:bg-neutral-200/70'
                  }`}
                >
                  {config.invert ? 'Inverted' : 'Invert'}
                </button>

                <button
                  onClick={() => updateConfig({ animated: !config.animated })}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    config.animated
                      ? isDark
                        ? 'bg-neutral-100 text-neutral-950 border-neutral-100'
                        : 'bg-neutral-900 text-white border-neutral-900'
                      : isDark
                      ? 'border-neutral-800 text-neutral-300 hover:bg-neutral-800/70'
                      : 'border-neutral-300 text-neutral-700 hover:bg-neutral-200/70'
                  }`}
                >
                  {config.animated ? 'Shimmer On' : 'Static'}
                </button>

                <button
                  onClick={() => updateConfig({ seed: Math.floor(Math.random() * 99999) })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                    isDark
                      ? 'border-neutral-800 text-neutral-300 hover:bg-neutral-800/70'
                      : 'border-neutral-300 text-neutral-700 hover:bg-neutral-200/70'
                  }`}
                >
                  <Icons.Shuffle />
                  <span>Seed</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{ borderColor: 'var(--geist-border)' }}
          className="p-3 border-t flex items-center gap-2 shrink-0"
        >
          <button
            onClick={handleCopySnippet}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              isDark
                ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                : 'bg-neutral-900 text-white hover:bg-neutral-800'
            }`}
          >
            <Icons.Copy />
            <span>Copy Config</span>
          </button>
          <button
            onClick={handleDownloadPng}
            style={{ borderColor: 'var(--geist-border)' }}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
              isDark ? 'hover:bg-neutral-800 text-neutral-200' : 'hover:bg-neutral-200 text-neutral-800'
            }`}
            title="Unduh tekstur saat ini sebagai gambar PNG"
          >
            <Icons.Download />
            <span>PNG</span>
          </button>
        </div>
      </aside>

      {/* ====================================================================
          TOAST NOTIFICATION (Pengganti alert())
         ==================================================================== */}
      {toast && (
        <div
          style={{
            backgroundColor: OklchColorAdapter.toCss(currentTokens.surface, 0.96),
            borderColor: 'var(--geist-accent)',
          }}
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border shadow-2xl text-xs font-medium flex items-center gap-2 backdrop-blur-md"
        >
          <Icons.Check />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}