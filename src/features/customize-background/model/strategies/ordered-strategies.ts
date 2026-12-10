import { DitherMath, runErrorDiffusion } from '../dither-math';
import type { DitherTextureStrategy } from '../types';
import { runThresholdDither } from './strategy-helpers';

const FLOYD_STEINBERG_KERNEL = [
  [1, 0, 7],
  [-1, 1, 3],
  [0, 1, 5],
  [1, 1, 1],
] as const;

const ATKINSON_KERNEL = [
  [1, 0, 1],
  [2, 0, 1],
  [-1, 1, 1],
  [0, 1, 1],
  [1, 1, 1],
  [0, 2, 1],
] as const;

const STUCKI_KERNEL = [
  [1, 0, 8],
  [2, 0, 4],
  [-2, 1, 2],
  [-1, 1, 4],
  [0, 1, 8],
  [1, 1, 4],
  [2, 1, 2],
  [-2, 2, 1],
  [-1, 2, 2],
  [0, 2, 4],
  [1, 2, 2],
  [2, 2, 1],
] as const;

const JJN_KERNEL = [
  [1, 0, 7],
  [2, 0, 5],
  [-2, 1, 3],
  [-1, 1, 5],
  [0, 1, 7],
  [1, 1, 5],
  [2, 1, 3],
  [-2, 2, 1],
  [-1, 2, 3],
  [0, 2, 5],
  [1, 2, 3],
  [2, 2, 1],
] as const;

const BURKES_KERNEL = [
  [1, 0, 8],
  [2, 0, 4],
  [-2, 1, 2],
  [-1, 1, 4],
  [0, 1, 8],
  [1, 1, 4],
  [2, 1, 2],
] as const;

const SIERRA_LITE_KERNEL = [
  [1, 0, 2],
  [-1, 1, 1],
  [0, 1, 1],
] as const;

export const ORDERED_DITHER_STRATEGIES: readonly DitherTextureStrategy[] = [
  {
    id: 'bayer-4x4-ordered',
    name: '04. Bayer 4×4 Matrix',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Matriks silang klasik 4×4 yang presisi dengan tampilan arsitektural rapi.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => ny * 0.72 + nx * 0.28,
        (_nx, _ny, x, y) => (DitherMath.bayer4(x, y) + 0.5) / 16,
      ),
  },
  {
    id: 'bayer-8x8-mesh',
    name: '05. Bayer 8×8 Deep',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Matriks terurut 64-tingkat halus yang menciptakan ramp tonal tanpa pola kasar.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => Math.pow(ny, 1.25) * 0.8 + Math.sin(nx * Math.PI) * 0.2,
        (_nx, _ny, x, y) => (DitherMath.bayer8(x, y) + 0.5) / 64,
      ),
  },
  {
    id: 'floyd-steinberg',
    name: '06. Floyd-Steinberg',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi galat serpentine bernuansa organik tanpa pengulangan matriks kotak.',
    generate: (w, h, cfg) =>
      runErrorDiffusion(
        w,
        h,
        (nx, ny, x, y) =>
          Math.pow(ny, 1.35) * 0.78 +
          (1 - Math.abs(nx - 0.5) * 2) * 0.14 +
          DitherMath.hash2D(x, y, cfg.seed) * 0.08,
        FLOYD_STEINBERG_KERNEL,
        16,
        cfg,
      ),
  },
  {
    id: 'atkinson-dither',
    name: '07. Atkinson Classic',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi Macintosh klasik yang mempertahankan sorotan kontras tinggi dan tepi bersih.',
    generate: (w, h, cfg) =>
      runErrorDiffusion(
        w,
        h,
        (nx, ny) => {
          const dx = nx - 0.5;
          const dy = ny - 0.95;
          return Math.pow(1 - Math.min(1, Math.sqrt(dx * dx * 1.2 + dy * dy * 1.1)), 1.2);
        },
        ATKINSON_KERNEL,
        8,
        cfg,
      ),
  },
  {
    id: 'stucki-smooth',
    name: '08. Stucki Smooth',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi kernel lebar 12-tap di atas medan noise FBM untuk gradasi halus.',
    generate: (w, h, cfg) =>
      runErrorDiffusion(
        w,
        h,
        (nx, ny) => ny * 0.65 + DitherMath.fbm2D(nx * 3.2, ny * 3.2, cfg.seed, 3) * 0.45,
        STUCKI_KERNEL,
        42,
        cfg,
      ),
  },
  {
    id: 'radial-horizon-vortex',
    name: '10. Radial Horizon',
    category: 'Ordered & Halftone',
    shape: 'dot',
    description: 'Cincin cahaya radial halftone lembut yang membengkok halus di tengah layar.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const dx = (nx - 0.5) * 1.45;
          const dy = (ny - 0.55) * 1.25;
          const dist = Math.hypot(dx, dy);
          const ring = Math.exp(-Math.pow((dist - 0.48) * 4.2, 2));
          const ambient = Math.max(0, 1 - dist * 1.1) * 0.35;
          return ring * 0.92 + ambient;
        },
        (_nx, _ny, x, y) => (DitherMath.halftone4(x, y) / 16) * 0.75 + 0.08,
      ),
  },
  {
    id: 'halftone-dots',
    name: '12. Halftone Dots',
    category: 'Ordered & Halftone',
    shape: 'dot',
    description: 'Titik cetak berkerumun dalam kisi halftone 45 derajat dengan gradien radial.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => Math.hypot(nx, ny) / 1.414,
        (_nx, _ny, x, y) => (DitherMath.halftone4(x, y) + 0.5) / 16,
      ),
  },
  {
    id: 'diagonal-scanlines',
    name: '17. Diagonal Scanline',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Pola garis pindai miring yang bergerak memotong kanvas dengan irama ritmik.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny, x, y) => {
          const wave = (Math.sin((x + y) * 0.55) + 1) * 0.5;
          return ny * 0.6 + wave * 0.3 + nx * 0.15;
        },
        (_nx, _ny, x, y) => ((x + y) & 3) / 4,
      ),
  },
  {
    id: 'diamond-screen',
    name: '19. Diamond Screen',
    category: 'Ordered & Halftone',
    shape: 'diamond',
    description: 'Matriks berlian terstruktur 6×6 yang memberi aksen geometri kristal rapi.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => Math.pow(ny, 1.3) * 0.7 + (1 - Math.abs(nx - 0.5) * 1.4) * 0.3,
        (_nx, _ny, x, y) => (DitherMath.diamond6(x, y) + 0.5) / 36,
      ),
  },
  {
    id: 'architectural-grid',
    name: '20. Geist Blueprint Grid',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Garis blueprint putus-putus dengan aksen titik plus pada persimpangan kisi.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const step = 8;
      const wDenom = Math.max(1, w - 1);
      const hDenom = Math.max(1, h - 1);
      for (let y = 0; y < h; y++) {
        const ny = y / hDenom;
        const onY = y % step === 0;
        for (let x = 0; x < w; x++) {
          const nx = x / wDenom;
          const onX = x % step === 0;
          let cell = 0;
          if (onX && onY) {
            const sNode = DitherMath.shapeSignal(
              DitherMath.fbm2D(nx * 3, ny * 3, cfg.seed, 2) + 0.25,
              cfg.density,
              cfg.contrast,
              cfg.invert,
            );
            cell = sNode > 0.35 ? 3 : 2;
          } else if (onX || onY) {
            const dash = ((x + y) & 1) === 0;
            const sLine = DitherMath.shapeSignal(ny * 0.65 + 0.15, cfg.density, cfg.contrast, cfg.invert);
            cell = dash && sLine > 0.32 ? 1 : 0;
          } else {
            const s = DitherMath.shapeSignal(Math.pow(ny, 2.2) * 0.65, cfg.density, cfg.contrast, cfg.invert);
            const rnd = DitherMath.hash2D(x, y, cfg.seed);
            cell = s > rnd + 0.25 ? 1 : 0;
          }
          out[y * w + x] = cell;
        }
      }
      return out;
    },
  },
  {
    id: 'perspective-fade-grid',
    name: '31. Fade Micro Grid',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Kisi wireframe mikro yang memudar lembut melewati ambang Bayer menuju sudut gelap.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny, x, y) => {
          const isLine = x % 5 === 0 || y % 5 === 0;
          const cornerGlow = Math.pow(nx * 0.55 + ny * 0.65, 1.6);
          return isLine ? cornerGlow * 1.15 : cornerGlow * 0.28;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'jarvis-judice-ninke',
    name: '35. Jarvis-Judice-Ninke',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi galat padat 12-tetangga menghasilkan gradasi sudut ke sudut paling lembut.',
    generate: (w, h, cfg) =>
      runErrorDiffusion(
        w,
        h,
        (nx, ny) => Math.pow(ny, 1.45) * 0.72 + Math.pow(nx, 1.35) * 0.28,
        JJN_KERNEL,
        48,
        cfg,
      ),
  },
  {
    id: 'burkes-diffusion',
    name: '36. Burkes Diffusion',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi dua-baris efisien yang menjaga struktur gelombang miring tetap tajam.',
    generate: (w, h, cfg) =>
      runErrorDiffusion(
        w,
        h,
        (nx, ny) => ny * 0.68 + (Math.sin(nx * 6 + ny * 3) + 1) * 0.22,
        BURKES_KERNEL,
        32,
        cfg,
      ),
  },
  {
    id: 'sierra-lite-diffusion',
    name: '37. Sierra Lite CRT',
    category: 'Error Diffusion',
    shape: 'square',
    description: 'Difusi cepat tiga-titik yang memberi karakter retro monitor CRT bernuansa hangat.',
    generate: (w, h, cfg) =>
      runErrorDiffusion(
        w,
        h,
        (nx, ny) => Math.max(0, 1 - Math.hypot((nx - 0.5) * 1.2, ny - 1) * 0.95),
        SIERRA_LITE_KERNEL,
        4,
        cfg,
      ),
  },
  {
    id: 'interleaved-gradient-noise',
    name: '38. Interleaved IGN',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Ambang Interleaved Gradient Noise standar GPU agar transisi bebas pola garis.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => Math.pow(ny, 1.35) * 0.8 + Math.sin(nx * Math.PI) * 0.22,
        (_nx, _ny, x, y) => DitherMath.interleavedGradientNoise(x, y, cfg.seed),
      ),
  },
  {
    id: 'checkerboard-fade',
    name: '39. Checkerboard Fade',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Papan catur mikro bergantian yang larut mulus melewati ambang Bayer.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (_nx, ny) => Math.pow(ny, 1.45),
        (_nx, _ny, x, y) => {
          const check = (x + y) & 1;
          return DitherMath.clamp01((check === 0 ? 0.28 : 0.72) + (DitherMath.bayer4(x, y) / 16 - 0.5) * 0.35);
        },
      ),
  },
  {
    id: 'isometric-brick-weave',
    name: '47. Pixel Weave',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Anyaman bata piksel bergeser di tiap baris yang melembut menuju bagian atas.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny, x, y) => {
          const rowShift = ((y >> 1) & 1) * 2;
          const brickX = (x + rowShift) & 3;
          const brickY = y & 1;
          const mortar = brickX === 0 || brickY === 0 ? 0.18 : 0.78;
          return (ny * 0.72 + (1 - Math.abs(nx - 0.5)) * 0.28) * mortar + ny * 0.25;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'swiss-editorial-split',
    name: '48. Swiss Grid Split',
    category: 'Ordered & Halftone',
    shape: 'square',
    description: 'Komposisi kisi asimetris ala poster tipografi Swiss dengan kuadran bernada ganda.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const qy = ny > 0.55 ? 1 : 0;
          const qx = nx > 0.38 ? (nx > 0.74 ? 2 : 1) : 0;
          const qSeed = DitherMath.hash2D(qx, qy, cfg.seed + 15);
          return (qx + qy) % 2 === 0 ? ny * 0.75 + qSeed * 0.3 : (1 - nx) * 0.65 + qSeed * 0.35;
        },
        (_nx, _ny, x, y) => DitherMath.bayer8(x, y) / 64,
      ),
  },
];
