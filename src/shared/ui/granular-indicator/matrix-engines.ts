import {
  angleDiff,
  CELL_COUNT,
  clamp01,
  GRID_SIZE,
  lerp,
  smoothstep,
  stepConwayToroidal,
} from './math-paint';
import type { GranularVariantId, MatrixShape } from './types';

export interface MatrixEngine {
  reset: () => void;
  sample: (tSec: number, dtSec: number) => Float32Array;
}

type MatrixEngineFactory = (matrixShape: MatrixShape) => MatrixEngine;

function createOrbitalBreathEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const cycle = 0.5 - 0.5 * Math.cos(t * 2.15);
      const ringR = lerp(0.55, 2.58, cycle);
      const thickness = lerp(0.82, 0.54, cycle);
      const coreStrength = Math.pow(1 - cycle, 1.8) * 0.96;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const d = Math.hypot(c - 3, r - 3);
          const ring = Math.exp(-Math.pow(d - ringR, 2) / (2 * thickness * thickness));
          const core = Math.exp(-(d * d) / (2 * 0.65 * 0.65)) * coreStrength;
          out[r * GRID_SIZE + c] = clamp01(Math.max(ring * 1.02, core));
        }
      }
      return out;
    },
  };
}

function createEqualizerPulseEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  const colPhases = [0.4, 1.35, 2.2, 0.0, 2.55, 1.65, 0.75];
  const colFreqs = [2.3, 2.9, 3.3, 2.6, 3.1, 2.7, 2.2];
  return {
    reset() {},
    sample(t) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const centerBias = 1 - Math.abs(c - 3) * 0.14;
        const wave =
          0.5 +
          0.34 * Math.sin(t * (colFreqs[c] ?? 2.5) + (colPhases[c] ?? 0)) +
          0.16 * Math.cos(t * 4.4 - c * 0.85);
        const height = clamp01(wave * centerBias) * 5.6 + 0.8;
        const topY = 6.2 - height;
        const peakY = Math.max(0.2, topY - 0.55 - 0.25 * Math.abs(Math.sin(t * 2.1 + c)));
        for (let r = 0; r < GRID_SIZE; r++) {
          const fill = smoothstep(topY - 0.65, topY + 0.55, r);
          const crestBoost = Math.exp(-Math.pow(r - topY, 2) / (2 * 0.65 * 0.65)) * 0.42;
          const peakCap = Math.exp(-Math.pow(r - peakY, 2) / (2 * 0.36 * 0.36)) * 0.96;
          const barVal = fill * (0.48 + (1 - r / 6) * 0.42) + crestBoost;
          out[r * GRID_SIZE + c] = clamp01(Math.max(barVal, peakCap));
        }
      }
      return out;
    },
  };
}

function createSonarRippleEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const period = 2.05;
      const u = (t % period) / period;
      const spark = Math.exp(-Math.pow((u - 0.12) / 0.11, 2));
      const waveU = clamp01((u - 0.1) / 0.85);
      const waveR = Math.pow(waveU, 0.85) * 3.55;
      const waveFade = Math.sin(waveU * Math.PI);
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const d = Math.hypot(c - 3, r - 3);
          const centerSpark = Math.exp(-(d * d) / (2 * 0.48 * 0.48)) * spark * 1.08;
          const ripple = Math.exp(-Math.pow(d - waveR, 2) / (2 * 0.56 * 0.56)) * waveFade * 1.02;
          out[r * GRID_SIZE + c] = clamp01(Math.max(centerSpark, ripple));
        }
      }
      return out;
    },
  };
}

function createQuantumRadarEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const sweep = (t * 2.6) % (Math.PI * 2);
      const pingR = ((t * 1.45) % 1) * 3.9;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const dx = c - 3;
          const dy = r - 3;
          const d = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          let lag = (sweep - ang) % (Math.PI * 2);
          if (lag < 0) lag += Math.PI * 2;
          const edge = Math.exp(-(lag * lag) / (2 * 0.24 * 0.24));
          const wake = Math.exp(-lag * 1.38) * 0.72;
          const beam = Math.max(edge, wake) * smoothstep(0.15, 0.9, d);
          const ping =
            Math.exp(-Math.pow(d - pingR, 2) / (2 * 0.45 * 0.45)) * (1 - pingR / 3.9) * 0.42;
          const hub = Math.exp(-(d * d) / (2 * 0.55 * 0.55)) * 0.92;
          out[r * GRID_SIZE + c] = clamp01(Math.max(beam * 1.04, hub, ping));
        }
      }
      return out;
    },
  };
}

function createEmeraldAuroraEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const p1 = t * 2.1;
      const p2 = t * 1.55;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const nx = (c - 3) / 3;
          const ny = (r - 3) / 3;
          const ribbon = 0.5 + 0.5 * Math.sin(nx * 2.4 + Math.sin(ny * 2.1 + p2) * 1.15 - p1);
          const curtain = 0.5 + 0.5 * Math.cos(ny * 2.6 - nx * 1.4 + p2 * 1.3);
          const radial = smoothstep(1.38, 0.15, Math.hypot(nx, ny));
          const val = Math.pow(ribbon * 0.65 + curtain * 0.35, 1.55) * (0.45 + 0.65 * radial);
          out[r * GRID_SIZE + c] = clamp01(val * 1.06);
        }
      }
      return out;
    },
  };
}

function createLunarEclipseEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const period = 3.8;
      const phase = (t / period) * Math.PI * 2;
      const umbraX = 3 + Math.sin(phase) * 3.2;
      const umbraY = 3 + Math.cos(phase) * 0.65;
      const totality = Math.exp(-Math.pow(umbraX - 3, 2) / 1.8);
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const dCenter = Math.hypot(c - 3, r - 3);
          const dUmbra = Math.hypot(c - umbraX, r - umbraY);
          const moon = smoothstep(3.1, 1.9, dCenter) * 0.88;
          const shadowMask = smoothstep(1.35, 2.35, dUmbra);
          const corona =
            Math.exp(-Math.pow(dCenter - 2.48, 2) / (2 * 0.44 * 0.44)) *
            (0.32 + totality * 0.78);
          const glint =
            Math.exp(-(Math.pow(c - 4.7, 2) + Math.pow(r - 1.3, 2)) / 0.85) * totality * 1.05;
          out[r * GRID_SIZE + c] = clamp01(Math.max(moon * shadowMask, corona, glint));
        }
      }
      return out;
    },
  };
}

function createCrystalLatticeEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const phase = t * 2.4;
      const breath = 1.6 + 1.15 * Math.sin(t * 1.9);
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const dx = Math.abs(c - 3);
          const dy = Math.abs(r - 3);
          const manhattan = dx + dy;
          const chebyshev = Math.max(dx, dy);
          const diamond = Math.exp(-Math.pow(manhattan - breath * 1.45, 2) / (2 * 0.62 * 0.62));
          const shimmer =
            Math.pow(0.5 + 0.5 * Math.cos(manhattan * 1.45 - phase), 2.6) *
            smoothstep(3.8, 0.4, chebyshev) *
            0.55;
          const coreSpark =
            Math.exp(-((dx * dx + dy * dy) / (2 * 0.55 * 0.55))) *
            (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.cos(phase), 2));
          out[r * GRID_SIZE + c] = clamp01(Math.max(diamond * 1.02, shimmer, coreSpark));
        }
      }
      return out;
    },
  };
}

function createInfinityRibbonEngine(matrixShape: MatrixShape): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  const radius = matrixShape === 'round' ? 2.52 : 2.75;
  return {
    reset() {},
    sample(t) {
      out.fill(0);
      const samples = 24;
      const trailSpan = 2.1;
      for (let s = 0; s <= samples; s++) {
        const frac = s / samples;
        const a = t * 2.35 - frac * trailSpan;
        const sinA = Math.sin(a);
        const denom = 1 + sinA * sinA;
        const px = 3 + (radius * Math.cos(a)) / denom;
        const py = 3 + (radius * Math.cos(a) * sinA * 1.42) / denom;
        const amp =
          frac < 0.14
            ? lerp(1.06, 0.9, frac / 0.14)
            : Math.pow(1 - (frac - 0.14) / 0.86, 1.7) * 0.88;
        const sigma = lerp(0.75, 0.52, frac);
        const twoSigSq = 2 * sigma * sigma;
        for (let r = 0; r < GRID_SIZE; r++) {
          const dy = r - py;
          if (dy * dy > 5.0) continue;
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - px;
            const d2 = dx * dx + dy * dy;
            if (d2 > 5.0) continue;
            const contrib = Math.exp(-d2 / twoSigSq) * amp;
            const idx = r * GRID_SIZE + c;
            if (contrib > (out[idx] ?? 0)) out[idx] = contrib;
          }
        }
      }
      for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i] ?? 0);
      return out;
    },
  };
}

function createEmberLifeEngine(): MatrixEngine {
  let alive: Uint8Array = new Uint8Array(CELL_COUNT);
  const heat = new Float32Array(CELL_COUNT);
  const out = new Float32Array(CELL_COUNT);
  const history: string[] = [];
  let lastStepTime = -1;
  let seedCursor = 0;
  const sparkPatterns: Array<readonly [number, number][]> = [
    [[0, 0], [0, 1], [1, 1], [2, 0], [1, 2]],
    [[0, 1], [1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [0, 2]],
  ];

  const init = () => {
    alive.fill(0);
    heat.fill(0);
    history.length = 0;
    lastStepTime = -1;
    seedCursor = 0;
    const seeds: Array<readonly [number, number]> = [
      [1, 3], [1, 4], [2, 2], [2, 3], [3, 3],
      [4, 4], [4, 5], [5, 1], [3, 5], [2, 5],
    ];
    for (const [r, c] of seeds) {
      alive[r * GRID_SIZE + c] = 1;
      heat[r * GRID_SIZE + c] = 0.92;
    }
  };
  init();

  return {
    reset: init,
    sample(t, dt) {
      if (lastStepTime < 0) {
        lastStepTime = t;
      } else if (t - lastStepTime >= 0.24) {
        lastStepTime = t;
        alive = stepConwayToroidal(alive);
        let pop = 0;
        let sig = '';
        for (let i = 0; i < CELL_COUNT; i++) {
          const cell = alive[i] ?? 0;
          pop += cell;
          sig += String(cell);
        }
        const isStagnant = history.includes(sig);
        history.push(sig);
        if (history.length > 8) history.shift();
        if (pop < 6 || pop > 24 || isStagnant) {
          const pat = sparkPatterns[seedCursor % sparkPatterns.length] ?? [];
          const ox = (seedCursor * 2 + 1) % GRID_SIZE;
          const oy = (seedCursor * 3 + 2) % GRID_SIZE;
          for (const [dr, dc] of pat) {
            alive[((ox + dr) % GRID_SIZE) * GRID_SIZE + ((oy + dc) % GRID_SIZE)] = 1;
          }
          seedCursor++;
        }
      }
      const rise = 1 - Math.exp(-dt * 14);
      const decay = 1 - Math.exp(-dt * 4.4);
      for (let i = 0; i < CELL_COUNT; i++) {
        const isAlive = (alive[i] ?? 0) === 1;
        const target = isAlive ? 1 : 0;
        heat[i] = (heat[i] ?? 0) + (target - (heat[i] ?? 0)) * (isAlive ? rise : decay);
      }
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const idx = r * GRID_SIZE + c;
          let bleed = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr;
              const nc = c + dc;
              if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
                bleed += heat[nr * GRID_SIZE + nc] ?? 0;
              }
            }
          }
          out[idx] = clamp01(Math.max(heat[idx] ?? 0, (bleed / 8) * 0.42));
        }
      }
      return out;
    },
  };
}

function createHarmonicArcsEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  return {
    reset() {},
    sample(t) {
      const phase = t * 1.75;
      const wSmile = Math.pow(0.5 + 0.5 * Math.cos(phase), 2.4);
      const wSplit = Math.pow(0.5 + 0.5 * Math.cos(phase - (2 * Math.PI) / 3), 2.4);
      const wArch = Math.pow(0.5 + 0.5 * Math.cos(phase - (4 * Math.PI) / 3), 2.4);
      const norm = 1 / Math.max(0.001, wSmile + wSplit + wArch);
      const ringR = 2.28 + 0.14 * Math.sin(phase * 1.5);
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const dx = c - 3;
          const dy = r - 3;
          const d = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const radial = Math.exp(-Math.pow(d - ringR, 2) / (2 * 0.62 * 0.62));
          const dSmile = angleDiff(ang, Math.PI / 2);
          const smileVal = radial * Math.exp(-(dSmile * dSmile) / (2 * 0.72 * 0.72));
          const dArch = angleDiff(ang, -Math.PI / 2);
          const archVal = radial * Math.exp(-(dArch * dArch) / (2 * 0.72 * 0.72));
          const leftOrb = Math.exp(-((c - 1.15) ** 2 + (r - 3) ** 2) / (2 * 0.72 * 0.72));
          const rightOrb = Math.exp(-((c - 4.85) ** 2 + (r - 3) ** 2) / (2 * 0.72 * 0.72));
          const dLeft = angleDiff(ang, Math.PI);
          const dRight = angleDiff(ang, 0);
          const sideArcs =
            radial *
            Math.max(
              Math.exp(-(dLeft * dLeft) / (2 * 0.52 * 0.52)),
              Math.exp(-(dRight * dRight) / (2 * 0.52 * 0.52)),
            );
          const splitVal = Math.max(leftOrb, rightOrb, sideArcs * 0.85);
          const combined = smileVal * (wSmile * norm) + splitVal * (wSplit * norm) + archVal * (wArch * norm);
          const coreGlow =
            Math.exp(-(d * d) / (2 * 0.85 * 0.85)) * (0.14 + 0.12 * Math.sin(phase * 3));
          out[r * GRID_SIZE + c] = clamp01(Math.max(combined * 1.12, coreGlow));
        }
      }
      return out;
    },
  };
}

function createRaindropCausticsEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  const drops = [
    { x: 2.0, y: 2.1, offset: 0.0, period: 2.35 },
    { x: 4.35, y: 2.55, offset: 0.65, period: 2.65 },
    { x: 2.55, y: 4.45, offset: 1.32, period: 2.5 },
    { x: 4.15, y: 4.1, offset: 1.98, period: 2.85 },
  ];
  return {
    reset() {},
    sample(t) {
      out.fill(0);
      for (const dr of drops) {
        const u = ((t + dr.offset) % dr.period) / dr.period;
        const ringR = u * 4.35;
        const ringFade = Math.sin(u * Math.PI) * (1 - u * 0.35);
        const splashEnv = Math.exp(-Math.pow((u - 0.07) / 0.06, 2));
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dist = Math.hypot(c - dr.x, r - dr.y);
            const ripple =
              Math.exp(-Math.pow(dist - ringR, 2) / (2 * 0.44 * 0.44)) * ringFade * 0.86;
            const splash = Math.exp(-(dist * dist) / (2 * 0.42 * 0.42)) * splashEnv * 1.05;
            const idx = r * GRID_SIZE + c;
            out[idx] = clamp01((out[idx] ?? 0) + ripple + splash);
          }
        }
      }
      return out;
    },
  };
}

function createCymaticsChladniEngine(): MatrixEngine {
  const out = new Float32Array(CELL_COUNT);
  const modes: Array<readonly [number, number, number]> = [
    [1, 2, -1],
    [2, 3, -1],
    [1, 3, 1],
    [2, 2, 1],
  ];
  const evalMode = (nx: number, ny: number, mode: readonly [number, number, number]) => {
    const [n, m, sign] = mode;
    return (
      Math.cos(n * Math.PI * nx * 0.86) * Math.cos(m * Math.PI * ny * 0.86) +
      sign * Math.cos(m * Math.PI * nx * 0.86) * Math.cos(n * Math.PI * ny * 0.86)
    );
  };
  return {
    reset() {},
    sample(t) {
      const stagePos = (t * 0.42) % modes.length;
      const i0 = Math.floor(stagePos);
      const i1 = (i0 + 1) % modes.length;
      const blend = smoothstep(0.28, 0.86, stagePos - i0);
      const jitterAmp = Math.sin(blend * Math.PI) * 0.14;
      const cosR = Math.cos(t * 0.18);
      const sinR = Math.sin(t * 0.18);
      const modeA = modes[i0] ?? modes[0]!;
      const modeB = modes[i1] ?? modes[0]!;
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const dx = (c - 3) / 3;
          const dy = (r - 3) / 3;
          const nx = dx * cosR - dy * sinR;
          const ny = dx * sinR + dy * cosR;
          const field = lerp(evalMode(nx, ny, modeA), evalMode(nx, ny, modeB), blend);
          const nodal = Math.exp(-(field * field) / (2 * 0.27 * 0.27));
          const grain =
            0.88 + 0.14 * Math.sin(t * 16.0 + c * 2.1 + r * 3.3) * (0.3 + jitterAmp * 5);
          const plateEnv = smoothstep(1.38, 0.25, Math.hypot(dx, dy));
          out[r * GRID_SIZE + c] = clamp01(nodal * grain * (0.55 + 0.55 * plateEnv));
        }
      }
      return out;
    },
  };
}

const MATRIX_ENGINE_FACTORIES: Record<GranularVariantId, MatrixEngineFactory> = {
  'orbital-breath': createOrbitalBreathEngine,
  'equalizer-pulse': createEqualizerPulseEngine,
  'sonar-ripple': createSonarRippleEngine,
  'quantum-radar': createQuantumRadarEngine,
  'emerald-aurora': createEmeraldAuroraEngine,
  'lunar-eclipse': createLunarEclipseEngine,
  'crystal-lattice': createCrystalLatticeEngine,
  'infinity-ribbon': createInfinityRibbonEngine,
  'ember-life': createEmberLifeEngine,
  'harmonic-arcs': createHarmonicArcsEngine,
  'raindrop-caustics': createRaindropCausticsEngine,
  'cymatics-chladni': createCymaticsChladniEngine,
};

export function createMatrixEngine(
  variantId: GranularVariantId,
  matrixShape: MatrixShape = 'round',
): MatrixEngine {
  return MATRIX_ENGINE_FACTORIES[variantId](matrixShape);
}
