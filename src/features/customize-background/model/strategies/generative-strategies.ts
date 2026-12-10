import { DitherMath } from '../dither-math';
import type { DitherTextureStrategy } from '../types';
import { runThresholdDither } from './strategy-helpers';

const PLASMA_BLOBS = [
  { x: 0.24, y: 0.35, r: 0.24 },
  { x: 0.68, y: 0.28, r: 0.26 },
  { x: 0.48, y: 0.72, r: 0.28 },
  { x: 0.84, y: 0.78, r: 0.22 },
  { x: 0.16, y: 0.82, r: 0.2 },
] as const;

export const GENERATIVE_DITHER_STRATEGIES: readonly DitherTextureStrategy[] = [
  {
    id: 'starlight-clusters',
    name: '09. Starlight Clusters',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Gugus blok campuran dan piksel bintang cerah tersemai menanjak dari tepi bawah.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      const blockSize = 8;
      const hDenom = Math.max(1, h - 1);
      for (let y = 0; y < h; y++) {
        const ny = y / hDenom;
        const by = Math.floor(y / blockSize);
        for (let x = 0; x < w; x++) {
          const bx = Math.floor(x / blockSize);
          const blockEnergy = DitherMath.hash2D(bx, by, cfg.seed + 77);
          const mode = Math.floor(DitherMath.hash2D(bx + 11, by - 5, cfg.seed) * 3);
          const s = DitherMath.shapeSignal(
            ny * 0.68 + blockEnergy * 0.45 - 0.12,
            cfg.density,
            cfg.contrast,
            cfg.invert,
          );
          const threshold =
            mode === 0
              ? DitherMath.bayer4(x, y) / 16
              : mode === 1
                ? ((x + y) & 1) * 0.45 + 0.2
                : DitherMath.hash2D(x, y, cfg.seed);
          const star = DitherMath.hash2D(x, y, cfg.seed + 999) > 0.992 ? 2 : 0;
          out[y * w + x] = Math.max(star, DitherMath.quantizeMultiLevel(s, threshold));
        }
      }
      return out;
    },
  },
  {
    id: 'fbm-cloud-dither',
    name: '14. FBM Nebula Cloud',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Gerakan fraktal Brownian bertumpuk menghasilkan tekstur kabut nebula klasik.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => DitherMath.fbm2D(nx * 4.5, ny * 3.5, cfg.seed, 3),
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'cross-hatch-tech',
    name: '15. Technical Crosses',
    category: 'Generative & Glitch',
    shape: 'cross',
    description: 'Glif silang presisi seperti raster cetakan arsitektur dan CAD teknis.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => DitherMath.valueNoise2D(nx * 6, ny * 4, cfg.seed + 31) * 0.72 + ny * 0.35,
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'mosaic-block-glitch',
    name: '16. Mosaic Blocks',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Kompresi blok persegi panjang bergradasi vertikal ala modulasi video glitch.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (_nx, ny, x, y) => DitherMath.hash2D(Math.floor(x / 12), Math.floor(y / 18), cfg.seed + 404) * 0.75 + ny * 0.25,
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'wave-interference',
    name: '18. Wave Interference',
    category: 'Generative & Glitch',
    shape: 'dot',
    description: 'Dua sumber titik yang memicu interferensi konstruktif dan destruktif.',
    generate: (w, h, cfg) => {
      const phase = (cfg.seed % 100) * 0.06;
      return runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const w1 = Math.sin(Math.hypot(nx - 0.25, ny - 0.75) * 24 + phase);
          const w2 = Math.cos(Math.hypot(nx - 0.8, ny - 0.3) * 20 - phase);
          return (w1 + w2) * 0.25 + 0.5;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      );
    },
  },
  {
    id: 'plasma-ink-blobs',
    name: '24. Plasma Blobs',
    category: 'Generative & Glitch',
    shape: 'dot',
    description: 'Gumpalan metaball tinta halus dengan tepian yang melunak menuju kisi halftone.',
    generate: (w, h, cfg) => {
      const jx = (DitherMath.hash2D(1, 2, cfg.seed) - 0.5) * 0.16;
      const jy = (DitherMath.hash2D(3, 4, cfg.seed) - 0.5) * 0.16;
      return runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          let field = 0;
          for (let i = 0; i < PLASMA_BLOBS.length; i++) {
            const b = PLASMA_BLOBS[i]!;
            const dx = nx - (b.x + (i % 2 === 0 ? jx : -jx));
            const dy = ny - (b.y + (i % 2 === 0 ? jy : -jy));
            field += (b.r * b.r) / (dx * dx + dy * dy + 0.018);
          }
          return DitherMath.clamp01((field - 0.85) * 0.42);
        },
        (_nx, _ny, x, y) => DitherMath.halftone4(x, y) / 16,
      );
    },
  },
  {
    id: 'motion-glitch-streaks',
    name: '28. Motion Streaks',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Jejak gerak horizontal cepat yang terfragmentasi menjadi dither stokastik halus.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny, _x, y) => {
          const rowStreak = DitherMath.fbm2D(0.4, ny * 11, cfg.seed + 109, 3);
          const rowShift = DitherMath.hash2D(0, y, cfg.seed + 7) * 0.24;
          return rowStreak * Math.exp(-Math.pow((nx - 0.35 - rowShift) * 2.1, 2)) * 1.15;
        },
        (_nx, _ny, x, y) => DitherMath.hash2D(x, y, cfg.seed),
      ),
  },
  {
    id: 'binary-stream-matrix',
    name: '29. Binary Stream',
    category: 'Generative & Glitch',
    shape: 'bar',
    description: 'Aliran bit tipis dan padat seperti data mentah serial atau kaset telemetry.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny, x, y) => {
          const rowActive = DitherMath.hash2D(0, y, cfg.seed + 303) > 0.14 ? 1 : 0.3;
          return (
            (DitherMath.hash2D(Math.floor(x / 3), y, cfg.seed + 41) * 0.45 +
              DitherMath.hash2D(x, y, cfg.seed + 83) * 0.3 +
              DitherMath.fbm2D(nx * 3.5, ny * 2.5, cfg.seed, 2) * 0.35) *
            rowActive
          );
        },
        (_nx, _ny, x) => (x & 1 ? 0.42 : 0.58),
      ),
  },
  {
    id: 'vertical-scan-equalizer',
    name: '40. Telemetry Bars',
    category: 'Generative & Glitch',
    shape: 'bar',
    description: 'Batang data spektrum vertikal yang muncul rapat di tepi bawah kanvas.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny, x) => {
          const colPeak = 0.25 + DitherMath.fbm2D(nx * 9.5, 0.5, cfg.seed + 61, 3) * 0.72;
          const microGap = x % 2 === 0 ? 1 : 0.55;
          const hBot = 1 - ny;
          return hBot < colPeak ? (1 - hBot / Math.max(0.05, colPeak)) * microGap * 1.15 : 0;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'voronoi-cellular-mesh',
    name: '41. Voronoi Cells',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Membran seluler kristalin dengan batas Voronoi yang berpendar di sepanjang tepian.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const v = DitherMath.voronoi2D(nx * 5.2, ny * 3.8, cfg.seed + 19);
          return Math.exp(-v.edge * 6.5) * 0.82 + ny * 0.22;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'topographic-isolines',
    name: '42. Topo Isolines',
    category: 'Generative & Glitch',
    shape: 'dot',
    description: 'Garis kontur ketinggian topografi yang di-dither menyerupai peta elevasi.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (nx, ny) => {
          const elev = DitherMath.fbm2D(nx * 3.8, ny * 3.0, cfg.seed + 222, 3);
          const bands = Math.abs(Math.sin(elev * Math.PI * 10));
          return bands > 0.84 ? 0.92 : elev * 0.42;
        },
        (_nx, _ny, x, y) => DitherMath.bayer4(x, y) / 16,
      ),
  },
  {
    id: 'matrix-data-waterfall',
    name: '45. Data Waterfall',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Jejak kode menurun vertikal dengan peluruhan fosfor piksel per kolom.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (_nx, ny, x) => {
          const head = DitherMath.hash2D(x, 1, cfg.seed + 111);
          const len = 0.22 + DitherMath.hash2D(x, 2, cfg.seed + 222) * 0.45;
          const bias = DitherMath.hash2D(x, 3, cfg.seed + 333) > 0.25 ? 1 : 0.2;
          let dist = head - ny;
          if (dist < 0) dist += 1;
          return dist < len ? Math.pow(1 - dist / len, 1.8) * bias : 0;
        },
        (_nx, _ny, x, y) => DitherMath.hash2D(x, y, cfg.seed) * 0.65 + 0.12,
      ),
  },
  {
    id: 'glitch-scan-tearing',
    name: '46. Glitch Tearing',
    category: 'Generative & Glitch',
    shape: 'square',
    description: 'Garis pindai terpotong-potong bergeser horizontal seperti pergeseran memori piksel.',
    generate: (w, h, cfg) =>
      runThresholdDither(
        w,
        h,
        cfg,
        (_nx, ny, x, y) => {
          const sliceId = Math.floor(y / 5);
          const shiftX = Math.floor((DitherMath.hash2D(sliceId, 0, cfg.seed + 707) - 0.5) * 18);
          const boost = DitherMath.hash2D(sliceId, 1, cfg.seed + 808) > 0.7 ? 0.3 : 0;
          const sx = x + shiftX;
          return ny * 0.55 + DitherMath.valueNoise2D((sx / Math.max(1, w)) * 8, ny * 6, cfg.seed) * 0.4 + boost;
        },
        (_nx, _ny, x, y) => {
          const sliceId = Math.floor(y / 5);
          const shiftX = Math.floor((DitherMath.hash2D(sliceId, 0, cfg.seed + 707) - 0.5) * 18);
          return DitherMath.bayer4(Math.abs(x + shiftX), y) / 16;
        },
      ),
  },
];
