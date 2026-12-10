import { DitherMath } from '../dither-math';
import type { DitherTextureStrategy } from '../types';
import { runThresholdDither } from './strategy-helpers';

export const OPTICAL_DITHER_STRATEGIES: readonly DitherTextureStrategy[] = [
  {
    id: 'fluted-halftone-columns',
    name: '21. Fluted Halftone',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Kolom prisma kaca beralur dengan kisi titik 45° dalam pita vertikal halus.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const colSteps = 7;
          const band = Math.floor(nx * colSteps);
          const localX = (nx * colSteps) % 1;
          const bandOffset = DitherMath.hash2D(band, 1, cfg.seed + 13) * 0.28;
          return (1 - nx * 0.65) * 0.72 + (1 - localX) * 0.26 + ny * 0.14 - bandOffset;
        },
        (_nx, _ny, x, y) => ((x + y) & 1) * 0.5 + (DitherMath.halftone4(x, y) / 16) * 0.5,
      ),
  },
  {
    id: 'ribbed-glass-ripples',
    name: '22. Ribbed Glass',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Gelombang lensa bergaris yang membiaskan kilau menyilang kolom kaca vertikal.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const flutes = 14;
          const rib = Math.pow((Math.sin(nx * Math.PI * flutes + ny * 1.2) + 1) * 0.5, 1.35);
          const sweep = Math.sin((nx * 0.7 + ny * 0.5) * Math.PI) * 0.38;
          return rib * 0.62 + sweep;
        },
        (_nx, _ny, x, y) => DitherMath.bayer8(x, y) / 64,
      ),
  },
  {
    id: 'brushed-anisotropic',
    name: '23. Brushed Metal',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Guratan logam tersapu halus dengan pantulan spekular diagonal.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const u = nx * 0.8 + ny * 0.6;
          const v = -nx * 0.6 + ny * 0.8;
          const streak = DitherMath.valueNoise2D(u * 26, v * 2.5, cfg.seed + 88);
          const sheen = Math.pow(Math.sin((nx * 1.15 - ny * 0.35) * Math.PI), 2) * 0.55;
          return streak * 0.5 + sheen;
        },
        (_nx, _ny, x, y) => DitherMath.interleavedGradientNoise(x, y, cfg.seed),
      ),
  },
  {
    id: 'stained-pixel-tiles',
    name: '25. Stained Pixel Tiles',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Ubin piksel kaca patri bersarang dengan tingkat kecerahan blok yang terkuantisasi.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (_nx, _ny, x, y) =>
          DitherMath.hash2D(x >> 3, y >> 3, cfg.seed + 21) * 0.45 +
          DitherMath.hash2D(x >> 2, y >> 2, cfg.seed + 55) * 0.35 +
          DitherMath.hash2D(x >> 1, y >> 1, cfg.seed + 91) * 0.2,
        (_nx, _ny, x, y) => (DitherMath.bayer4(x, y) / 16) * 0.55 + 0.15,
      ),
  },
  {
    id: 'aurora-soft-matrix',
    name: '26. Aurora Matrix',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Pita cahaya aurora mengalir mulus dengan distribusi titik berbutir halus.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const warp = DitherMath.fbm2D(nx * 2.2, ny * 1.8, cfg.seed + 17, 3);
          const b1 = Math.exp(-Math.pow((nx - 0.62 + (warp - 0.5) * 0.45) * 3.1, 2));
          const b2 = Math.exp(-Math.pow((nx - 0.25 - (warp - 0.5) * 0.35) * 3.8, 2)) * 0.65;
          return (b1 + b2) * Math.sin(ny * Math.PI * 0.92 + 0.12);
        },
        (_nx, _ny, x, y) => DitherMath.bayer8(x, y) / 64,
      ),
  },
  {
    id: 'silk-contour-wave',
    name: '27. Silk Contour',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Pita gelombang sutra harmonis dengan gradasi kedalaman halus ber-anti-aliasing.',
    generate: (w, h, cfg) => {
      const shift = (cfg.seed % 60) * 0.1;
      return runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const curve = 0.5 + 0.28 * Math.sin(nx * 4.2 + shift) * Math.cos(ny * 2.4 - shift * 0.5);
          const dist = Math.abs(ny - curve);
          return Math.exp(-dist * 7.5) * 0.88 + (Math.sin(dist * 38) + 1) * 0.16 * Math.exp(-dist * 2.2);
        },
        (_nx, _ny, x, y) => DitherMath.interleavedGradientNoise(x, y, cfg.seed),
      );
    },
  },
  {
    id: 'isometric-glow-cube',
    name: '33. Geometric Prism',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Bidang prisma berpendar yang merambatkan kabut cahaya dither ke ruang sekitar.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const boxDist = Math.max(Math.abs(nx - 0.5) * 1.4, Math.abs(ny - 0.5) * 1.4);
          const inside = boxDist < 0.36 ? 1 - boxDist * 1.4 : Math.exp(-(boxDist - 0.36) * 7) * 0.5;
          return inside * (0.45 + (nx * 0.6 + (1 - ny) * 0.5) * 0.85 * 0.75);
        },
        (_nx, _ny, x, y) => DitherMath.interleavedGradientNoise(x, y, cfg.seed),
      ),
  },
  {
    id: 'kinetic-twist-ribbon',
    name: '34. Kinetic Ribbon',
    category: 'Optical & Glass',
    shape: 'square',
    description: 'Pita berpijar yang menyapu horizontal dengan peluruhan eksponensial lembut.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const spineY = 0.52 + Math.sin(nx * 5.2 - 0.6) * 0.22 * (0.4 + nx * 0.8);
          const thickness = 0.08 + 0.08 * Math.sin(nx * Math.PI);
          const d = Math.abs(ny - spineY);
          return Math.exp(-Math.pow(d / thickness, 1.7)) * 0.92 + Math.exp(-d * 3.8) * 0.28;
        },
        (_nx, _ny, x, y) => DitherMath.r2Noise(x, y, cfg.seed),
      ),
  },
  {
    id: 'concentric-moire',
    name: '43. Concentric Moiré',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Dua medan gelombang konsentris berpotongan menciptakan pola optik moiré.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const d1 = Math.hypot((nx - 0.36) * 1.4, ny - 0.55);
          const d2 = Math.hypot((nx - 0.64) * 1.4, ny - 0.45);
          return (Math.sin(d1 * 42) + 1) * 0.5 * ((Math.sin(d2 * 42) + 1) * 0.5) * 1.15;
        },
        (_nx, _ny, x, y) => DitherMath.halftone4(x, y) / 16,
      ),
  },
  {
    id: 'spiral-vortex-dots',
    name: '44. Spiral Vortex',
    category: 'Optical & Glass',
    shape: 'dot',
    description: 'Pusaran Archimedes berputar menuju tepi layar melalui kisi kuadran terurut.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const dx = (nx - 0.5) * 1.4;
          const dy = ny - 0.5;
          const r = Math.hypot(dx, dy);
          const a = Math.atan2(dy, dx);
          return ((Math.sin(a * 5 + r * 14) + 1) * 0.5) * 0.65 + Math.exp(-r * 1.1) * 0.35;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'polar-starburst',
    name: '50. Polar Starburst',
    category: 'Optical & Glass',
    shape: 'diamond',
    description: 'Sinar radial memancar naik dari jangkar bawah lewat screening berlian klasik.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const dx = nx - 0.5;
          const dy = ny - 1.05;
          const a = Math.atan2(dy, dx);
          const dist = Math.hypot(dx * 1.2, dy);
          const ray = Math.pow((Math.cos(a * 16) + 1) * 0.5, 1.4);
          return ray * Math.max(0, 1 - dist * 0.72) + Math.exp(-dist * 2.5) * 0.35;
        },
        (_nx, _ny, x, y) => DitherMath.diamond6(x, y) / 36,
      ),
  },
];
