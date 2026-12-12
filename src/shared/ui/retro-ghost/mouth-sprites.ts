import { BAYER_2X2, GRID_SIZE } from './constants';
import type { GhostPalette, RgbColor } from './palette';
import type { GhostEmotion, MouthVisemeKey } from './viseme';

export const MOUTH_SPRITES: Record<MouthVisemeKey, readonly string[]> = {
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

interface DarkMouthSpec {
  rx: number;
  ry: number;
  topDip: number;
  smileCurve: number;
  skew: number;
  waveAmp: number;
  waveFreq: number;
}

const DARK_MOUTH_SPECS: Partial<Record<MouthVisemeKey, DarkMouthSpec>> = {
  DARK_IDLE: { rx: 9.4, ry: 4.2, topDip: 0.36, smileCurve: 0.24, skew: 0.18, waveAmp: 0.11, waveFreq: 3.0 },
  A: { rx: 10.2, ry: 5.2, topDip: 0.28, smileCurve: 0.18, skew: 0.16, waveAmp: 0.13, waveFreq: 3.0 },
  E: { rx: 10.8, ry: 3.9, topDip: 0.38, smileCurve: 0.32, skew: 0.2, waveAmp: 0.14, waveFreq: 4.0 },
  I: { rx: 11.0, ry: 2.9, topDip: 0.42, smileCurve: 0.36, skew: 0.22, waveAmp: 0.15, waveFreq: 5.0 },
  O: { rx: 7.8, ry: 4.9, topDip: 0.22, smileCurve: 0.12, skew: 0.16, waveAmp: 0.12, waveFreq: 3.0 },
  U: { rx: 6.2, ry: 3.7, topDip: 0.2, smileCurve: 0.1, skew: 0.18, waveAmp: 0.12, waveFreq: 3.0 },
  HALF_OPEN: { rx: 9.0, ry: 2.7, topDip: 0.34, smileCurve: 0.28, skew: 0.18, waveAmp: 0.13, waveFreq: 4.0 },
  CLOSED: { rx: 8.8, ry: 2.1, topDip: 0.34, smileCurve: 0.28, skew: 0.18, waveAmp: 0.13, waveFreq: 4.0 },
};

export interface RenderMouthOptions {
  data: Uint8ClampedArray;
  t: number;
  emotion: GhostEmotion;
  mouthKey: MouthVisemeKey;
  faceCenterX: number;
  faceCenterY: number;
  palette: GhostPalette;
  blendFacePixel: (x: number, y: number, rgb: RgbColor, alpha?: number) => void;
}

export function renderGhostMouth({
  data,
  t,
  emotion,
  mouthKey,
  faceCenterX,
  faceCenterY,
  palette,
  blendFacePixel,
}: RenderMouthOptions): void {
  if (emotion === 'dark') {
    const spec = DARK_MOUTH_SPECS[mouthKey] ?? DARK_MOUTH_SPECS.DARK_IDLE!;
    const mcx = faceCenterX + 0.35;
    const mcy = faceCenterY + 10.2;

    const minMX = Math.max(0, Math.floor(mcx - spec.rx * 1.45 - 2));
    const maxMX = Math.min(GRID_SIZE - 1, Math.ceil(mcx + spec.rx * 1.45 + 2));
    const minMY = Math.max(0, Math.floor(mcy - spec.ry * 1.65 - 2));
    const maxMY = Math.min(GRID_SIZE - 1, Math.ceil(mcy + spec.ry * 1.65 + 2));

    for (let y = minMY; y <= maxMY; y++) {
      const bayerRow = BAYER_2X2[y & 1]!;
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
        } else if (dist <= 1.18 && (bayerRow[x & 1] ?? 0) < 0.5) {
          blendFacePixel(x, y, palette.darkShadow, 110);
        }
      }
    }
    return;
  }

  const spriteRows = MOUTH_SPRITES[mouthKey] ?? MOUTH_SPRITES.CLOSED;
  const spriteH = spriteRows.length;
  const spriteW = spriteRows[0]?.length ?? 0;
  const mouthOriginX = Math.round(faceCenterX - spriteW * 0.5);
  const mouthOriginY = Math.round(faceCenterY + 6.4);

  const mouthColorMap: Partial<Record<string, RgbColor>> = {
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
    if (!row || py < 0 || py >= GRID_SIZE) continue;
    for (let sx = 0; sx < spriteW; sx++) {
      const code = row[sx];
      if (!code || code === '.') continue;
      const col = mouthColorMap[code];
      if (!col) continue;
      const px = mouthOriginX + sx;
      if (px < 0 || px >= GRID_SIZE) continue;
      blendFacePixel(px, py, col, 255);
    }
  }
}
