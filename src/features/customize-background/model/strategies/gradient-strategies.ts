import { DitherMath } from '../dither-math';
import type { DitherTextureStrategy } from '../types';

export const GRADIENT_DITHER_STRATEGIES: readonly DitherTextureStrategy[] = [
  {
    id: 'bottom-cascade',
    name: '01. Bottom Cascade',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Dispersi piksel naik dari dasar layar, ideal untuk body dashboard.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        const baseGrad = Math.pow(ny, 1.75);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const edgeBoost = Math.pow(Math.abs(nx - 0.5) * 2, 2.2) * 0.18;
          const s = DitherMath.shapeSignal(baseGrad + edgeBoost, cfg.density, cfg.contrast, cfg.invert);
          const rnd = DitherMath.hash2D(x, y, cfg.seed);
          const bayer = DitherMath.bayer4(x, y) / 16;
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, rnd * 0.72 + bayer * 0.28);
        }
      }
      return out;
    },
  },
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
          const sideDist = Math.abs(nx - 0.5) * 2;
          const bottomDist = Math.pow(ny, 1.85);
          const raw = Math.max(Math.pow(sideDist, 2.3) * 0.92, bottomDist * 0.95);
          const s = DitherMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const rnd = DitherMath.hash2D(x, y, cfg.seed);
          const bayer = DitherMath.bayer4(x, y) / 16;
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, rnd * 0.65 + bayer * 0.35);
        }
      }
      return out;
    },
  },
  {
    id: 'top-pixel-rain',
    name: '03. Top-Down Rain',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Hujan piksel yang memudar dari header ke bawah dengan sedikit korelasi kolom.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) {
        const colJitter = DitherMath.hash2D(x, 0, cfg.seed + 19) * 0.22;
        for (let y = 0; y < h; y++) {
          const ny = y / Math.max(1, h - 1);
          const raw = Math.pow(1 - ny, 1.65) + colJitter * (1 - ny);
          const s = DitherMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const rnd = DitherMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, rnd);
        }
      }
      return out;
    },
  },
  {
    id: 'blue-noise-dust',
    name: '11. Blue-Noise Dust',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Distribusi R2 quasirandom tanpa pola kotak yang repetitif.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(ny, 1.3) * 0.85 + Math.pow(nx, 1.8) * 0.2;
          const s = DitherMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DitherMath.r2Noise(x, y, cfg.seed);
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },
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
          const s = DitherMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const bayer = DitherMath.bayer8(x, y) / 64;
          const rnd = DitherMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, bayer * 0.55 + rnd * 0.45);
        }
      }
      return out;
    },
  },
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
          const s = DitherMath.shapeSignal(Math.pow(smoothMix, 1.3), cfg.density, cfg.contrast, cfg.invert);
          const bayer = DitherMath.bayer8(x, y) / 64;
          const rnd = DitherMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, bayer * 0.78 + rnd * 0.22);
        }
      }
      return out;
    },
  },
  {
    id: 'micro-airbrush-grain',
    name: '32. Airbrush Stipple',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Tekstur stipple semprotan udara halus dengan gradasi diagonal bersih.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const raw = Math.pow(nx * 0.58 + ny * 0.58, 1.25);
          const s = DitherMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = DitherMath.hash2D(x, y, cfg.seed);
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },
  {
    id: 'dual-edge-curtains',
    name: '49. Edge Curtains',
    category: 'Gradient & Fade',
    shape: 'square',
    description: 'Tirai piksel simetris membingkai sisi kiri dan kanan sambil menjaga tengah bersih.',
    generate(w, h, cfg) {
      const out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const ny = y / Math.max(1, h - 1);
        for (let x = 0; x < w; x++) {
          const nx = x / Math.max(1, w - 1);
          const edge = Math.abs(nx - 0.5) * 2;
          const raw = Math.pow(edge, 2.0) * (0.75 + ny * 0.35);
          const s = DitherMath.shapeSignal(raw, cfg.density, cfg.contrast, cfg.invert);
          const threshold = (DitherMath.bayer8(x, y) / 64) * 0.45 + DitherMath.hash2D(x, y, cfg.seed) * 0.55;
          out[y * w + x] = DitherMath.quantizeMultiLevel(s, threshold);
        }
      }
      return out;
    },
  },
];
