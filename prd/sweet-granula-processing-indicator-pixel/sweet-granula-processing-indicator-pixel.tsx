import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  forwardRef,
} from 'react';
import {
  Play,
  Pause,
  X,
  Gauge,
  RotateCcw,
  Circle,
  Square,
} from 'lucide-react';

/**
 * ============================================================================
 * 1. DESIGN TOKENS & PALETTES (62 DISTINCT LED COLOR MODELS)
 * ============================================================================
 * Calibrated LED emission curves:
 * - offRgb:     Dark tinted physical LED housing when unlit
 * - midRgb:     Saturated primary diode emission
 * - brightRgb:  High-energy luminous halo tint
 * - coreRgb:    White-hot optical center at peak intensity
 * - textAccent: Matching luminance tint for synchronized "Thinking" shimmer
 */

const GRID_SIZE = 7;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;

const LED_PALETTES = {
  coral: {
    offRgb: [42, 19, 17],
    midRgb: [224, 58, 42],
    brightRgb: [255, 134, 112],
    coreRgb: [255, 250, 248],
    textAccent: [255, 168, 154],
    hex: '#EF4444',
  },
  skyBlue: {
    offRgb: [17, 26, 44],
    midRgb: [56, 132, 246],
    brightRgb: [138, 196, 255],
    coreRgb: [248, 252, 255],
    textAccent: [164, 212, 255],
    hex: '#3B82F6',
  },
  amber: {
    offRgb: [40, 24, 14],
    midRgb: [236, 112, 24],
    brightRgb: [255, 176, 86],
    coreRgb: [255, 252, 244],
    textAccent: [255, 206, 148],
    hex: '#F97316',
  },
  violet: {
    offRgb: [30, 19, 44],
    midRgb: [162, 80, 248],
    brightRgb: [216, 166, 255],
    coreRgb: [252, 248, 255],
    textAccent: [226, 194, 255],
    hex: '#A855F7',
  },
  royalBlue: {
    offRgb: [16, 24, 42],
    midRgb: [44, 112, 240],
    brightRgb: [128, 184, 255],
    coreRgb: [246, 251, 255],
    textAccent: [166, 208, 255],
    hex: '#2563EB',
  },
  goldAmber: {
    offRgb: [38, 23, 13],
    midRgb: [238, 118, 22],
    brightRgb: [255, 188, 96],
    coreRgb: [255, 253, 245],
    textAccent: [255, 216, 162],
    hex: '#F59E0B',
  },
  deepIndigo: {
    offRgb: [26, 18, 40],
    midRgb: [136, 72, 242],
    brightRgb: [202, 158, 255],
    coreRgb: [250, 246, 255],
    textAccent: [216, 186, 255],
    hex: '#8B5CF6',
  },
  crimson: {
    offRgb: [40, 19, 20],
    midRgb: [220, 56, 62],
    brightRgb: [255, 140, 144],
    coreRgb: [255, 250, 250],
    textAccent: [255, 168, 172],
    hex: '#E11D48',
  },
  // --- 3 NEW GREEN PALETTES ---
  emerald: {
    offRgb: [14, 36, 26],
    midRgb: [16, 196, 126],
    brightRgb: [110, 242, 188],
    coreRgb: [242, 255, 249],
    textAccent: [146, 246, 204],
    hex: '#10B981',
  },
  limeBio: {
    offRgb: [22, 36, 15],
    midRgb: [94, 214, 46],
    brightRgb: [176, 250, 124],
    coreRgb: [248, 255, 242],
    textAccent: [194, 252, 154],
    hex: '#4ADE80',
  },
  jadeTeal: {
    offRgb: [13, 34, 36],
    midRgb: [20, 192, 184],
    brightRgb: [116, 240, 234],
    coreRgb: [242, 255, 254],
    textAccent: [152, 244, 238],
    hex: '#14B8A6',
  },
  // --- 11 NEW SPECTRUM PALETTES ---
  cyanElectric: {
    offRgb: [12, 30, 42],
    midRgb: [6, 182, 212],
    brightRgb: [103, 232, 249],
    coreRgb: [240, 253, 255],
    textAccent: [134, 239, 252],
    hex: '#06B6D4',
  },
  magentaNeon: {
    offRgb: [40, 15, 32],
    midRgb: [236, 72, 153],
    brightRgb: [249, 168, 212],
    coreRgb: [255, 246, 251],
    textAccent: [251, 182, 218],
    hex: '#EC4899',
  },
  goldSolar: {
    offRgb: [40, 32, 11],
    midRgb: [234, 179, 8],
    brightRgb: [253, 224, 71],
    coreRgb: [255, 254, 240],
    textAccent: [254, 232, 114],
    hex: '#EAB308',
  },
  iceArctic: {
    offRgb: [18, 30, 40],
    midRgb: [96, 195, 242],
    brightRgb: [192, 234, 255],
    coreRgb: [248, 253, 255],
    textAccent: [204, 238, 255],
    hex: '#7DD3FC',
  },
  rosePeach: {
    offRgb: [42, 20, 24],
    midRgb: [251, 113, 133],
    brightRgb: [254, 186, 178],
    coreRgb: [255, 249, 248],
    textAccent: [254, 198, 194],
    hex: '#FB7185',
  },
  mintPhosphor: {
    offRgb: [13, 35, 28],
    midRgb: [52, 211, 153],
    brightRgb: [148, 247, 208],
    coreRgb: [244, 255, 250],
    textAccent: [167, 248, 218],
    hex: '#34D399',
  },
  cobaltElectric: {
    offRgb: [19, 21, 46],
    midRgb: [99, 102, 241],
    brightRgb: [165, 180, 252],
    coreRgb: [246, 247, 255],
    textAccent: [182, 194, 253],
    hex: '#6366F1',
  },
  copperRust: {
    offRgb: [40, 20, 12],
    midRgb: [234, 88, 12],
    brightRgb: [253, 162, 92],
    coreRgb: [255, 250, 242],
    textAccent: [253, 186, 126],
    hex: '#EA580C',
  },
  fuchsiaOrchid: {
    offRgb: [36, 15, 42],
    midRgb: [217, 70, 239],
    brightRgb: [240, 156, 254],
    coreRgb: [254, 247, 255],
    textAccent: [244, 178, 255],
    hex: '#D946EF',
  },
  chartreuseVolt: {
    offRgb: [26, 36, 11],
    midRgb: [163, 230, 53],
    brightRgb: [217, 249, 157],
    coreRgb: [251, 255, 242],
    textAccent: [224, 250, 172],
    hex: '#A3E635',
  },
  silverPearl: {
    offRgb: [28, 29, 34],
    midRgb: [186, 192, 206],
    brightRgb: [232, 236, 244],
    coreRgb: [255, 255, 255],
    textAccent: [236, 239, 246],
    hex: '#E4E4E7',
  },
  // --- BATCH 1: 10 NEW PALETTES (23-32) ---
  champagneGold: {
    offRgb: [38, 30, 18],
    midRgb: [234, 182, 118],
    brightRgb: [255, 224, 174],
    coreRgb: [255, 252, 240],
    textAccent: [255, 232, 192],
    hex: '#EAB676',
  },
  aquamarineCyber: {
    offRgb: [10, 36, 32],
    midRgb: [0, 223, 184],
    brightRgb: [122, 252, 228],
    coreRgb: [240, 255, 252],
    textAccent: [153, 255, 232],
    hex: '#00DFB8',
  },
  deepAmethyst: {
    offRgb: [24, 15, 44],
    midRgb: [124, 58, 237],
    brightRgb: [196, 165, 255],
    coreRgb: [248, 244, 255],
    textAccent: [221, 214, 254],
    hex: '#7C3AED',
  },
  laserScarlet: {
    offRgb: [42, 14, 22],
    midRgb: [255, 42, 95],
    brightRgb: [255, 138, 168],
    coreRgb: [255, 246, 249],
    textAccent: [255, 163, 186],
    hex: '#FF2A5F',
  },
  ceruleanAzure: {
    offRgb: [12, 28, 44],
    midRgb: [14, 165, 233],
    brightRgb: [125, 211, 252],
    coreRgb: [242, 251, 255],
    textAccent: [186, 230, 253],
    hex: '#0EA5E9',
  },
  periwinkleMist: {
    offRgb: [20, 22, 44],
    midRgb: [129, 140, 248],
    brightRgb: [199, 210, 254],
    coreRgb: [248, 250, 255],
    textAccent: [224, 231, 255],
    hex: '#818CF8',
  },
  warmApricot: {
    offRgb: [40, 24, 14],
    midRgb: [251, 146, 60],
    brightRgb: [254, 206, 152],
    coreRgb: [255, 251, 245],
    textAccent: [254, 215, 170],
    hex: '#FB923C',
  },
  flamingoNeon: {
    offRgb: [42, 17, 24],
    midRgb: [255, 94, 126],
    brightRgb: [255, 176, 194],
    coreRgb: [255, 248, 250],
    textAccent: [255, 194, 209],
    hex: '#FF5E7E',
  },
  fireflyGold: {
    offRgb: [30, 36, 14],
    midRgb: [196, 236, 84],
    brightRgb: [242, 252, 166],
    coreRgb: [254, 255, 240],
    textAccent: [254, 249, 195],
    hex: '#D9F99D',
  },
  frostedTitanium: {
    offRgb: [22, 28, 36],
    midRgb: [148, 163, 184],
    brightRgb: [212, 232, 248],
    coreRgb: [248, 253, 255],
    textAccent: [224, 242, 254],
    hex: '#94A3B8',
  },
  // --- BATCH 2: 10 NEW PALETTES (33-42) ---
  electricUltramarine: {
    offRgb: [17, 17, 46],
    midRgb: [79, 70, 229],
    brightRgb: [165, 172, 255],
    coreRgb: [245, 247, 255],
    textAccent: [199, 210, 254],
    hex: '#4F46E5',
  },
  plasmaTurquoise: {
    offRgb: [10, 34, 34],
    midRgb: [13, 148, 136],
    brightRgb: [110, 238, 224],
    coreRgb: [240, 255, 253],
    textAccent: [153, 246, 228],
    hex: '#0D9488',
  },
  moltenBrass: {
    offRgb: [40, 26, 10],
    midRgb: [217, 119, 6],
    brightRgb: [252, 204, 102],
    coreRgb: [255, 252, 238],
    textAccent: [253, 230, 138],
    hex: '#D97706',
  },
  tungstenHalogen: {
    offRgb: [32, 30, 26],
    midRgb: [214, 211, 209],
    brightRgb: [252, 244, 226],
    coreRgb: [255, 254, 248],
    textAccent: [255, 251, 235],
    hex: '#D6D3D1',
  },
  hyperRaspberry: {
    offRgb: [42, 13, 28],
    midRgb: [225, 29, 116],
    brightRgb: [251, 152, 202],
    coreRgb: [255, 245, 250],
    textAccent: [251, 207, 232],
    hex: '#E11D74',
  },
  solarTangerine: {
    offRgb: [44, 19, 11],
    midRgb: [255, 87, 34],
    brightRgb: [255, 172, 132],
    coreRgb: [255, 248, 244],
    textAccent: [255, 204, 188],
    hex: '#FF5722',
  },
  glacierMintCyan: {
    offRgb: [12, 34, 40],
    midRgb: [34, 211, 238],
    brightRgb: [158, 244, 242],
    coreRgb: [242, 255, 255],
    textAccent: [204, 251, 241],
    hex: '#22D3EE',
  },
  oceanicAzure: {
    offRgb: [10, 26, 42],
    midRgb: [2, 132, 199],
    brightRgb: [112, 206, 252],
    coreRgb: [242, 251, 255],
    textAccent: [186, 230, 253],
    hex: '#0284C7',
  },
  retroCrtLime: {
    offRgb: [22, 36, 12],
    midRgb: [132, 204, 22],
    brightRgb: [206, 248, 128],
    coreRgb: [250, 255, 240],
    textAccent: [236, 252, 203],
    hex: '#84CC16',
  },
  royalPlum: {
    offRgb: [34, 14, 40],
    midRgb: [192, 38, 211],
    brightRgb: [238, 158, 252],
    coreRgb: [254, 247, 255],
    textAccent: [245, 208, 254],
    hex: '#C026D3',
  },
  // --- BATCH 3: 10 ELEMENTAL, FLAME & FLUID PALETTES (43-52) ---
  infernoBlaze: {
    offRgb: [44, 14, 10],
    midRgb: [224, 48, 22],
    brightRgb: [255, 198, 52],
    coreRgb: [255, 252, 232],
    textAccent: [254, 215, 102],
    hex: '#F97316',
  },
  abyssalAqua: {
    offRgb: [10, 24, 42],
    midRgb: [2, 132, 199],
    brightRgb: [56, 224, 242],
    coreRgb: [236, 252, 255],
    textAccent: [125, 236, 250],
    hex: '#06B6D4',
  },
  teslaVolt: {
    offRgb: [16, 18, 46],
    midRgb: [79, 70, 229],
    brightRgb: [147, 197, 253],
    coreRgb: [248, 252, 255],
    textAccent: [191, 219, 254],
    hex: '#6366F1',
  },
  zephyrMist: {
    offRgb: [14, 34, 28],
    midRgb: [52, 211, 153],
    brightRgb: [167, 243, 208],
    coreRgb: [242, 255, 250],
    textAccent: [188, 248, 222],
    hex: '#34D399',
  },
  lagoonTeal: {
    offRgb: [10, 30, 38],
    midRgb: [8, 145, 178],
    brightRgb: [103, 232, 249],
    coreRgb: [236, 254, 255],
    textAccent: [165, 243, 252],
    hex: '#0891B2',
  },
  volcanicOchre: {
    offRgb: [40, 20, 10],
    midRgb: [194, 78, 14],
    brightRgb: [253, 186, 62],
    coreRgb: [255, 250, 220],
    textAccent: [254, 220, 128],
    hex: '#D97706',
  },
  glacialFrost: {
    offRgb: [14, 28, 42],
    midRgb: [56, 189, 248],
    brightRgb: [186, 230, 253],
    coreRgb: [248, 252, 255],
    textAccent: [212, 240, 254],
    hex: '#38BDF8',
  },
  bismuthChrome: {
    offRgb: [24, 16, 40],
    midRgb: [147, 51, 234],
    brightRgb: [165, 243, 252],
    coreRgb: [248, 253, 255],
    textAccent: [196, 230, 255],
    hex: '#9333EA',
  },
  nebulaRoseGold: {
    offRgb: [42, 14, 28],
    midRgb: [204, 34, 118],
    brightRgb: [252, 210, 148],
    coreRgb: [255, 250, 242],
    textAccent: [253, 212, 184],
    hex: '#EC4899',
  },
  voidChromatic: {
    offRgb: [24, 12, 42],
    midRgb: [147, 51, 234],
    brightRgb: [103, 232, 249],
    coreRgb: [255, 255, 255],
    textAccent: [192, 224, 255],
    hex: '#A855F7',
  },
  // --- BATCH 4: 10 UNIQUE PHENOMENA PALETTES (53-62) ---
  sandstoneResonance: {
    offRgb: [38, 28, 18],
    midRgb: [212, 163, 115],
    brightRgb: [254, 240, 138],
    coreRgb: [255, 253, 242],
    textAccent: [254, 236, 172],
    hex: '#D4A373',
  },
  abyssalBiolume: {
    offRgb: [15, 16, 44],
    midRgb: [67, 56, 202],
    brightRgb: [129, 140, 248],
    coreRgb: [224, 242, 254],
    textAccent: [176, 206, 255],
    hex: '#818CF8',
  },
  celadonIvory: {
    offRgb: [14, 34, 32],
    midRgb: [45, 212, 191],
    brightRgb: [254, 249, 195],
    coreRgb: [255, 255, 255],
    textAccent: [204, 248, 226],
    hex: '#2DD4BF',
  },
  sakuraCoral: {
    offRgb: [42, 16, 24],
    midRgb: [244, 63, 94],
    brightRgb: [253, 164, 175],
    coreRgb: [255, 241, 242],
    textAccent: [254, 192, 202],
    hex: '#F43F5E',
  },
  celestialBrass: {
    offRgb: [38, 24, 10],
    midRgb: [180, 83, 9],
    brightRgb: [252, 211, 77],
    coreRgb: [255, 251, 235],
    textAccent: [253, 224, 130],
    hex: '#F59E0B',
  },
  iridescentOpal: {
    offRgb: [18, 22, 42],
    midRgb: [14, 165, 233],
    brightRgb: [240, 171, 252],
    coreRgb: [255, 252, 255],
    textAccent: [224, 196, 255],
    hex: '#E879F9',
  },
  sunsetVermilion: {
    offRgb: [42, 12, 20],
    midRgb: [190, 18, 60],
    brightRgb: [251, 113, 133],
    coreRgb: [254, 240, 138],
    textAccent: [253, 178, 152],
    hex: '#FB7185',
  },
  spectralLaserMint: {
    offRgb: [10, 34, 24],
    midRgb: [5, 150, 105],
    brightRgb: [110, 231, 183],
    coreRgb: [242, 255, 250],
    textAccent: [148, 244, 208],
    hex: '#10B981',
  },
  swissRoseGold: {
    offRgb: [40, 20, 14],
    midRgb: [194, 65, 12],
    brightRgb: [253, 186, 116],
    coreRgb: [255, 247, 237],
    textAccent: [254, 208, 158],
    hex: '#FB923C',
  },
  bioluminescentMoss: {
    offRgb: [16, 34, 16],
    midRgb: [21, 128, 61],
    brightRgb: [190, 242, 100],
    coreRgb: [247, 254, 231],
    textAccent: [208, 246, 142],
    hex: '#84CC16',
  },
};

const THINKING_VARIANTS = [
  {
    id: 'ember-life',
    name: 'Neural Ember Life',
    subtitle: 'Toroidal Cellular Soup with Thermal Phosphor Decay',
    paletteKey: 'coral',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.12,
    messages: ['Igniting', 'Synthesizing', 'Simulating', 'Converging'],
    messageCycle: 4.1,
    messagePhaseOffset: 0.05,
  },
  {
    id: 'orbital-breath',
    name: 'Orbital Breath',
    subtitle: 'Harmonic Concentric Ring Expansion & Contraction',
    paletteKey: 'skyBlue',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.42,
    messages: ['Resonating', 'Calibrating', 'Expanding', 'Stabilizing'],
    messageCycle: 3.8,
    messagePhaseOffset: 0.37,
  },
  {
    id: 'sonar-ripple',
    name: 'Sonar Ripple',
    subtitle: 'Center Ignition Spark into Radial Shockwave',
    paletteKey: 'amber',
    shimmerPeriod: 2.1,
    shimmerPhaseOffset: 0.28,
    messages: ['Triangulating', 'Pinging', 'Mapping', 'Locating'],
    messageCycle: 4.4,
    messagePhaseOffset: 0.68,
  },
  {
    id: 'harmonic-arcs',
    name: 'Harmonic Split',
    subtitle: 'C∞ Continuous Polar Arcs — Smile, Split Focal, Arch',
    paletteKey: 'violet',
    shimmerPeriod: 3.2,
    shimmerPhaseOffset: 0.72,
    messages: ['Harmonizing', 'Splitting', 'Reconciling', 'Aligning'],
    messageCycle: 4.6,
    messagePhaseOffset: 0.19,
  },
  {
    id: 'perimeter-snake',
    name: 'Perimeter Chase',
    subtitle: 'Clockwise Border Comet with Optical Bleed',
    paletteKey: 'royalBlue',
    shimmerPeriod: 2.4,
    shimmerPhaseOffset: 0.56,
    messages: ['Tracing', 'Indexing', 'Traversing', 'Verifying'],
    messageCycle: 3.6,
    messagePhaseOffset: 0.82,
  },
  {
    id: 'crosshair-pulse',
    name: 'Axis Crosshair',
    subtitle: 'Smooth Orthogonal Beam Sweep & Phosphor Persistence',
    paletteKey: 'goldAmber',
    shimmerPeriod: 3.0,
    shimmerPhaseOffset: 0.85,
    messages: ['Focusing', 'Targeting', 'Intersecting', 'Locking'],
    messageCycle: 4.2,
    messagePhaseOffset: 0.49,
  },
  {
    id: 'billiard-comet',
    name: 'Diagonal Billiard',
    subtitle: 'Sub-Pixel 45° Wall-Bounce Chevron & Diagonal Trail',
    paletteKey: 'deepIndigo',
    shimmerPeriod: 2.7,
    shimmerPhaseOffset: 0.64,
    messages: ['Ricocheting', 'Routing', 'Vectoring', 'Refracting'],
    messageCycle: 3.9,
    messagePhaseOffset: 0.24,
  },
  {
    id: 'toroidal-glider',
    name: 'Toroidal Glider',
    subtitle: "Authentic 5-Cell Conway's Game of Life Glider",
    paletteKey: 'crimson',
    shimmerPeriod: 2.5,
    shimmerPhaseOffset: 0.34,
    messages: ['Propagating', 'Evolving', 'Iterating', 'Mutating'],
    messageCycle: 4.5,
    messagePhaseOffset: 0.73,
  },
  {
    id: 'emerald-aurora',
    name: 'Emerald Aurora',
    subtitle: 'Bioluminescent Harmonic Wave Interference Field',
    paletteKey: 'emerald',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.18,
    messages: ['Drifting', 'Modulating', 'Weaving', 'Distilling'],
    messageCycle: 4.3,
    messagePhaseOffset: 0.11,
  },
  {
    id: 'bio-helix',
    name: 'Bio DNA Helix',
    subtitle: 'Counter-Phased Dual Sine Strands & Crossover Nodes',
    paletteKey: 'limeBio',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.52,
    messages: ['Sequencing', 'Unwinding', 'Encoding', 'Pairing'],
    messageCycle: 3.7,
    messagePhaseOffset: 0.58,
  },
  {
    id: 'jade-vortex',
    name: 'Jade Vortex',
    subtitle: 'Continuous Dual-Arm Logarithmic Quantum Spiral',
    paletteKey: 'jadeTeal',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.78,
    messages: ['Spiraling', 'Condensing', 'Channeling', 'Extracting'],
    messageCycle: 4.0,
    messagePhaseOffset: 0.91,
  },
  // --- 11 NEW ANIMATION & COLOR MODELS ---
  {
    id: 'quantum-radar',
    name: 'Quantum Radar',
    subtitle: 'Continuous Rotating Sweep Beam & Phosphor Echo',
    paletteKey: 'cyanElectric',
    shimmerPeriod: 2.5,
    shimmerPhaseOffset: 0.15,
    messages: ['Scanning', 'Detecting', 'Sweeping', 'Acquiring'],
    messageCycle: 3.9,
    messagePhaseOffset: 0.44,
  },
  {
    id: 'lissajous-knot',
    name: 'Lissajous Knot',
    subtitle: 'Parametric 3:2 Harmonic Curve with Silk Comet Trail',
    paletteKey: 'magentaNeon',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.61,
    messages: ['Entangling', 'Braiding', 'Interlacing', 'Coupling'],
    messageCycle: 4.4,
    messagePhaseOffset: 0.09,
  },
  {
    id: 'solar-corona',
    name: 'Solar Corona',
    subtitle: 'Radiant Photosphere Core & Rotating Flare Plumes',
    paletteKey: 'goldSolar',
    shimmerPeriod: 2.7,
    shimmerPhaseOffset: 0.31,
    messages: ['Radiating', 'Fusing', 'Energizing', 'Illuminating'],
    messageCycle: 4.2,
    messagePhaseOffset: 0.77,
  },
  {
    id: 'crystal-lattice',
    name: 'Crystal Lattice',
    subtitle: '4-Fold Diamond Interference & Specular Shimmer',
    paletteKey: 'iceArctic',
    shimmerPeriod: 3.1,
    shimmerPhaseOffset: 0.84,
    messages: ['Crystallizing', 'Faceting', 'Structuring', 'Refining'],
    messageCycle: 4.7,
    messagePhaseOffset: 0.33,
  },
  {
    id: 'twin-orbitals',
    name: 'Twin Orbitals',
    subtitle: 'Binary Star Barycenter Rotation with Tidal Wake',
    paletteKey: 'rosePeach',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.22,
    messages: ['Orbiting', 'Balancing', 'Gravitating', 'Synchronizing'],
    messageCycle: 4.1,
    messagePhaseOffset: 0.63,
  },
  {
    id: 'equalizer-pulse',
    name: 'Equalizer Pulse',
    subtitle: '7-Band Harmonic Spectrum with Floating Peak Caps',
    paletteKey: 'mintPhosphor',
    shimmerPeriod: 2.3,
    shimmerPhaseOffset: 0.48,
    messages: ['Sampling', 'Filtering', 'Amplifying', 'Tuning'],
    messageCycle: 3.5,
    messagePhaseOffset: 0.16,
  },
  {
    id: 'infinity-ribbon',
    name: 'Infinity Ribbon',
    subtitle: 'Continuous Bernoulli Lemniscate Figure-8 Flow',
    paletteKey: 'cobaltElectric',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.74,
    messages: ['Looping', 'Recursing', 'Inferring', 'Reasoning'],
    messageCycle: 4.5,
    messagePhaseOffset: 0.88,
  },
  {
    id: 'magma-convection',
    name: 'Magma Convection',
    subtitle: 'Buoyant Thermal Updraft & Multi-Octave Turbulence',
    paletteKey: 'copperRust',
    shimmerPeriod: 3.0,
    shimmerPhaseOffset: 0.08,
    messages: ['Forging', 'Smelting', 'Tempering', 'Casting'],
    messageCycle: 4.3,
    messagePhaseOffset: 0.52,
  },
  {
    id: 'petal-bloom',
    name: 'Petal Bloom',
    subtitle: 'Rotating Polar Rose Geometry with Breathing Stamen',
    paletteKey: 'fuchsiaOrchid',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.39,
    messages: ['Unfolding', 'Blooming', 'Composing', 'Curating'],
    messageCycle: 4.0,
    messagePhaseOffset: 0.29,
  },
  {
    id: 'neural-synapse',
    name: 'Neural Synapse',
    subtitle: 'Radial Dendritic Action-Potential Pulses & Echo',
    paletteKey: 'chartreuseVolt',
    shimmerPeriod: 2.4,
    shimmerPhaseOffset: 0.67,
    messages: ['Firing', 'Connecting', 'Weighting', 'Activating'],
    messageCycle: 3.8,
    messagePhaseOffset: 0.71,
  },
  {
    id: 'lunar-eclipse',
    name: 'Lunar Eclipse',
    subtitle: 'Gliding Umbra Shadow & Diamond-Ring Rim Corona',
    paletteKey: 'silverPearl',
    shimmerPeriod: 3.3,
    shimmerPhaseOffset: 0.92,
    messages: ['Reflecting', 'Pondering', 'Evaluating', 'Clarifying'],
    messageCycle: 4.8,
    messagePhaseOffset: 0.41,
  },
  // --- BATCH 1: 10 NEW ANIMATION & COLOR MODELS (23-32) ---
  {
    id: 'kinetic-pendulum',
    name: 'Kinetic Pendulum',
    subtitle: 'Staggered Harmonic Pendulum Wave & S-Curve Phase',
    paletteKey: 'champagneGold',
    shimmerPeriod: 2.7,
    shimmerPhaseOffset: 0.14,
    messages: ['Oscillating', 'Timing', 'Synchronizing', 'Balancing'],
    messageCycle: 4.1,
    messagePhaseOffset: 0.22,
  },
  {
    id: 'digital-cascade',
    name: 'Digital Cascade',
    subtitle: 'Sub-Pixel Vertical Data Streams & Phosphor Trails',
    paletteKey: 'aquamarineCyber',
    shimmerPeriod: 2.3,
    shimmerPhaseOffset: 0.46,
    messages: ['Streaming', 'Parsing', 'Ingesting', 'Decoding'],
    messageCycle: 3.7,
    messagePhaseOffset: 0.61,
  },
  {
    id: 'gravity-well',
    name: 'Gravity Well',
    subtitle: 'Spiraling Accretion Infall into Singularity Core',
    paletteKey: 'deepAmethyst',
    shimmerPeriod: 3.0,
    shimmerPhaseOffset: 0.79,
    messages: ['Compressing', 'Absorbing', 'Condensing', 'Distilling'],
    messageCycle: 4.5,
    messagePhaseOffset: 0.08,
  },
  {
    id: 'heartbeat-ecg',
    name: 'Heartbeat ECG',
    subtitle: 'Biometric P-QRS-T Sweep with Phosphor Persistence',
    paletteKey: 'laserScarlet',
    shimmerPeriod: 2.2,
    shimmerPhaseOffset: 0.31,
    messages: ['Monitoring', 'Sensing', 'Measuring', 'Verifying'],
    messageCycle: 3.9,
    messagePhaseOffset: 0.54,
  },
  {
    id: 'gyroscope-3d',
    name: 'Gyroscope 3D',
    subtitle: 'Dual-Axis Tilted 3D Rings with Z-Depth Luminance',
    paletteKey: 'ceruleanAzure',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.63,
    messages: ['Orienting', 'Projecting', 'Modeling', 'Stabilizing'],
    messageCycle: 4.3,
    messagePhaseOffset: 0.87,
  },
  {
    id: 'acoustic-interference',
    name: 'Acoustic Interference',
    subtitle: 'Dual-Emitter Standing Wave Superposition Basin',
    paletteKey: 'periwinkleMist',
    shimmerPeriod: 3.1,
    shimmerPhaseOffset: 0.19,
    messages: ['Interfering', 'Blending', 'Resolving', 'Harmonizing'],
    messageCycle: 4.6,
    messagePhaseOffset: 0.35,
  },
  {
    id: 'flux-hourglass',
    name: 'Flux Hourglass',
    subtitle: 'Gravity Chamber Pour & Smooth 180° Auto-Flip',
    paletteKey: 'warmApricot',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.52,
    messages: ['Metering', 'Buffering', 'Queuing', 'Compiling'],
    messageCycle: 4.2,
    messagePhaseOffset: 0.72,
  },
  {
    id: 'prism-morph',
    name: 'Prism Morph',
    subtitle: 'Rotating SDF Polygon Morph — Triangle to Circle',
    paletteKey: 'flamingoNeon',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.84,
    messages: ['Morphing', 'Shaping', 'Adapting', 'Transforming'],
    messageCycle: 3.8,
    messagePhaseOffset: 0.17,
  },
  {
    id: 'firefly-swarm',
    name: 'Firefly Swarm',
    subtitle: '5 Autonomous Bioluminescent Drifting Fireflies',
    paletteKey: 'fireflyGold',
    shimmerPeriod: 3.2,
    shimmerPhaseOffset: 0.27,
    messages: ['Exploring', 'Clustering', 'Foraging', 'Discovering'],
    messageCycle: 4.7,
    messagePhaseOffset: 0.48,
  },
  {
    id: 'lidar-sweep',
    name: 'Lidar Sweep',
    subtitle: 'Rotating Laser Scan Line & Point-Cloud Echoes',
    paletteKey: 'frostedTitanium',
    shimmerPeriod: 2.5,
    shimmerPhaseOffset: 0.71,
    messages: ['Inspecting', 'Profiling', 'Auditing', 'Validating'],
    messageCycle: 4.0,
    messagePhaseOffset: 0.93,
  },
  // --- BATCH 2: 10 NEW ANIMATION & COLOR MODELS (33-42) ---
  {
    id: 'warp-tunnel',
    name: 'Warp Tunnel',
    subtitle: 'Perspective Hyperspace Rings with Parallax Sway',
    paletteKey: 'electricUltramarine',
    shimmerPeriod: 2.4,
    shimmerPhaseOffset: 0.11,
    messages: ['Warping', 'Transiting', 'Bridging', 'Accelerating'],
    messageCycle: 3.8,
    messagePhaseOffset: 0.28,
  },
  {
    id: 'magnetic-dipole',
    name: 'Magnetic Dipole',
    subtitle: 'Symmetric Polar Field Loops & Flux Streamlines',
    paletteKey: 'plasmaTurquoise',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.44,
    messages: ['Polarizing', 'Inducing', 'Attracting', 'Conducting'],
    messageCycle: 4.4,
    messagePhaseOffset: 0.66,
  },
  {
    id: 'newtons-cradle',
    name: "Newton's Cradle",
    subtitle: 'Elastic Pendulum Impact & Impulse Wave Transfer',
    paletteKey: 'moltenBrass',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.76,
    messages: ['Transferring', 'Impacting', 'Rebounding', 'Sequencing'],
    messageCycle: 4.1,
    messagePhaseOffset: 0.04,
  },
  {
    id: 'breathing-aperture',
    name: 'Breathing Aperture',
    subtitle: '6-Blade Optical Camera Iris & Shutter Resonance',
    paletteKey: 'tungstenHalogen',
    shimmerPeriod: 3.1,
    shimmerPhaseOffset: 0.23,
    messages: ['Framing', 'Exposing', 'Sharpening', 'Capturing'],
    messageCycle: 4.6,
    messagePhaseOffset: 0.51,
  },
  {
    id: 'liquid-metaballs',
    name: 'Liquid Metaballs',
    subtitle: '3-Body Iso-Surface Mercury Fusion & Division',
    paletteKey: 'hyperRaspberry',
    shimmerPeriod: 2.7,
    shimmerPhaseOffset: 0.59,
    messages: ['Coalescing', 'Merging', 'Fusing', 'Dissolving'],
    messageCycle: 4.2,
    messagePhaseOffset: 0.83,
  },
  {
    id: 'spirograph-gear',
    name: 'Spirograph Gear',
    subtitle: 'Precessing 5-Petal Hypotrochoid Phosphor Pen',
    paletteKey: 'solarTangerine',
    shimmerPeriod: 2.5,
    shimmerPhaseOffset: 0.88,
    messages: ['Plotting', 'Drafting', 'Computing', 'Solving'],
    messageCycle: 3.9,
    messagePhaseOffset: 0.39,
  },
  {
    id: 'quantum-barrier',
    name: 'Quantum Barrier',
    subtitle: 'Wave Packet Reflection & Barrier Tunneling Split',
    paletteKey: 'glacierMintCyan',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.16,
    messages: ['Tunneling', 'Superposing', 'Collapsing', 'Decohering'],
    messageCycle: 4.5,
    messagePhaseOffset: 0.75,
  },
  {
    id: 'liquid-horizon',
    name: 'Liquid Horizon',
    subtitle: 'Gyroscopic Tilting Fluid Basin & Surface Ripples',
    paletteKey: 'oceanicAzure',
    shimmerPeriod: 3.0,
    shimmerPhaseOffset: 0.49,
    messages: ['Leveling', 'Equilibrating', 'Flowing', 'Settling'],
    messageCycle: 4.3,
    messagePhaseOffset: 0.13,
  },
  {
    id: 'carrier-morse',
    name: 'Carrier Morse',
    subtitle: 'Continuous Dit-Dah Signal Stream & Optical Gate',
    paletteKey: 'retroCrtLime',
    shimmerPeriod: 2.3,
    shimmerPhaseOffset: 0.82,
    messages: ['Transmitting', 'Signaling', 'Dispatching', 'Relaying'],
    messageCycle: 3.6,
    messagePhaseOffset: 0.57,
  },
  {
    id: 'hex-wavefront',
    name: 'Hex Wavefront',
    subtitle: '60° Stepped Hexagonal Plane Wave Resonance',
    paletteKey: 'royalPlum',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.34,
    messages: ['Tessellating', 'Propagating', 'Shifting', 'Structuring'],
    messageCycle: 4.4,
    messagePhaseOffset: 0.91,
  },
  // --- BATCH 3: 10 ELEMENTAL, FLAME & FLUID MODELS (43-52) ---
  {
    id: 'elemental-flame',
    name: 'Elemental Flame',
    subtitle: 'Organic Rising Fire Plume & Detached Glowing Embers',
    paletteKey: 'infernoBlaze',
    shimmerPeriod: 2.4,
    shimmerPhaseOffset: 0.12,
    messages: ['Kindling', 'Blazing', 'Combusting', 'Flaring'],
    messageCycle: 3.9,
    messagePhaseOffset: 0.19,
  },
  {
    id: 'fluid-maelstrom',
    name: 'Fluid Maelstrom',
    subtitle: '3-Arm Abyssal Whirlpool & Water Caustic Shimmer',
    paletteKey: 'abyssalAqua',
    shimmerPeriod: 2.7,
    shimmerPhaseOffset: 0.45,
    messages: ['Churning', 'Swirling', 'Eddying', 'Surging'],
    messageCycle: 4.2,
    messagePhaseOffset: 0.62,
  },
  {
    id: 'plasma-arc',
    name: 'Plasma Arc',
    subtitle: 'High-Voltage Tesla Lightning Bolts & Ion Afterglow',
    paletteKey: 'teslaVolt',
    shimmerPeriod: 2.1,
    shimmerPhaseOffset: 0.78,
    messages: ['Arcing', 'Discharging', 'Sparking', 'Ionizing'],
    messageCycle: 3.6,
    messagePhaseOffset: 0.07,
  },
  {
    id: 'aero-cyclone',
    name: 'Aero Cyclone',
    subtitle: 'Curved Wind Streamlines Coiling into Air Vortex',
    paletteKey: 'zephyrMist',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.29,
    messages: ['Gusting', 'Sweeping', 'Flowing', 'Soaring'],
    messageCycle: 4.4,
    messagePhaseOffset: 0.43,
  },
  {
    id: 'raindrop-caustics',
    name: 'Raindrop Caustics',
    subtitle: 'Multi-Point Fluid Impacts & Interfering Ripples',
    paletteKey: 'lagoonTeal',
    shimmerPeriod: 3.0,
    shimmerPhaseOffset: 0.61,
    messages: ['Rippling', 'Dropping', 'Diffusing', 'Spreading'],
    messageCycle: 4.6,
    messagePhaseOffset: 0.84,
  },
  {
    id: 'tectonic-fissure',
    name: 'Tectonic Fissure',
    subtitle: 'Glowing Magma Fault Line & Lateral Seismic Pulses',
    paletteKey: 'volcanicOchre',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.17,
    messages: ['Rumbling', 'Fracturing', 'Grounding', 'Anchoring'],
    messageCycle: 4.3,
    messagePhaseOffset: 0.31,
  },
  {
    id: 'permafrost-bloom',
    name: 'Permafrost Bloom',
    subtitle: '6-Fold Dendritic Frost Crystallization & Sublimation',
    paletteKey: 'glacialFrost',
    shimmerPeriod: 3.1,
    shimmerPhaseOffset: 0.53,
    messages: ['Freezing', 'Nucleating', 'Frosting', 'Solidifying'],
    messageCycle: 4.7,
    messagePhaseOffset: 0.69,
  },
  {
    id: 'ferrofluid-spikes',
    name: 'Ferrofluid Spikes',
    subtitle: 'Rotating Magnetic Fluid Spikes & Chrome Ridges',
    paletteKey: 'bismuthChrome',
    shimmerPeriod: 2.5,
    shimmerPhaseOffset: 0.86,
    messages: ['Magnetizing', 'Spiking', 'Flexing', 'Molding'],
    messageCycle: 4.0,
    messagePhaseOffset: 0.15,
  },
  {
    id: 'nebula-fluid',
    name: 'Nebula Fluid',
    subtitle: 'Domain-Warped Curl-Flow Ink & Cosmic Gas Advection',
    paletteKey: 'nebulaRoseGold',
    shimmerPeriod: 3.2,
    shimmerPhaseOffset: 0.38,
    messages: ['Vaporizing', 'Infusing', 'Billowing', 'Sculpting'],
    messageCycle: 4.5,
    messagePhaseOffset: 0.54,
  },
  {
    id: 'aether-void',
    name: 'Aether Void',
    subtitle: 'Gravitational Event Horizon & Relativistic Photon Ring',
    paletteKey: 'voidChromatic',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.72,
    messages: ['Distorting', 'Bending', 'Lensing', 'Transcending'],
    messageCycle: 4.1,
    messagePhaseOffset: 0.92,
  },
  // --- BATCH 4: 10 UNIQUE PHENOMENA MODELS (53-62) ---
  {
    id: 'cymatics-chladni',
    name: 'Cymatics Chladni',
    subtitle: 'Acoustic Nodal Sand Plate & Harmonic Mode Morphing',
    paletteKey: 'sandstoneResonance',
    shimmerPeriod: 2.9,
    shimmerPhaseOffset: 0.14,
    messages: ['Resonating', 'Harmonic', 'Vibrating', 'Tuning'],
    messageCycle: 4.3,
    messagePhaseOffset: 0.12,
  },
  {
    id: 'deep-sea-jellyfish',
    name: 'Deep-Sea Jellyfish',
    subtitle: 'Bioluminescent Bell Propulsion & Sinuous Tentacle Wake',
    paletteKey: 'abyssalBiolume',
    shimmerPeriod: 3.1,
    shimmerPhaseOffset: 0.47,
    messages: ['Gliding', 'Pulsing', 'Drifting', 'Floating'],
    messageCycle: 4.6,
    messagePhaseOffset: 0.58,
  },
  {
    id: 'taiji-dual-flow',
    name: 'Taiji Dual Flow',
    subtitle: 'Rotating Complementary Yin-Yang Currents & Seed Orbs',
    paletteKey: 'celadonIvory',
    shimmerPeriod: 3.0,
    shimmerPhaseOffset: 0.81,
    messages: ['Balancing', 'Dualizing', 'Unifying', 'Centering'],
    messageCycle: 4.4,
    messagePhaseOffset: 0.27,
  },
  {
    id: 'origami-fold',
    name: 'Origami Fold',
    subtitle: 'Perspective Geometric Crease & Specular Fold Sheen',
    paletteKey: 'sakuraCoral',
    shimmerPeriod: 2.5,
    shimmerPhaseOffset: 0.23,
    messages: ['Folding', 'Creasing', 'Unfolding', 'Structuring'],
    messageCycle: 3.9,
    messagePhaseOffset: 0.74,
  },
  {
    id: 'astrolabe-orrery',
    name: 'Astrolabe Orrery',
    subtitle: '3-Body Keplerian Planetary Orbits & Syzygy Alignment',
    paletteKey: 'celestialBrass',
    shimmerPeriod: 2.8,
    shimmerPhaseOffset: 0.59,
    messages: ['Aligning', 'Charting', 'Revolving', 'Navigating'],
    messageCycle: 4.2,
    messagePhaseOffset: 0.06,
  },
  {
    id: 'kaleidoscope-opal',
    name: 'Kaleidoscope Opal',
    subtitle: '8-Fold Radial Mirror Symmetry & Prismatic Blooms',
    paletteKey: 'iridescentOpal',
    shimmerPeriod: 2.7,
    shimmerPhaseOffset: 0.91,
    messages: ['Refracting', 'Mirroring', 'Faceted', 'Multiplying'],
    messageCycle: 4.5,
    messagePhaseOffset: 0.41,
  },
  {
    id: 'lava-lamp',
    name: 'Lava Lamp',
    subtitle: 'Viscous Thermal Wax Buoyancy & Slow Surface Tension',
    paletteKey: 'sunsetVermilion',
    shimmerPeriod: 3.3,
    shimmerPhaseOffset: 0.32,
    messages: ['Warming', 'Buoying', 'Simmering', 'Settling'],
    messageCycle: 4.8,
    messagePhaseOffset: 0.85,
  },
  {
    id: 'laser-prism',
    name: 'Laser Prism',
    subtitle: 'Incident Optical Beam & Rotating Dual-Ray Refraction',
    paletteKey: 'spectralLaserMint',
    shimmerPeriod: 2.4,
    shimmerPhaseOffset: 0.66,
    messages: ['Splitting', 'Dispersing', 'Diffracting', 'Focusing'],
    messageCycle: 3.8,
    messagePhaseOffset: 0.19,
  },
  {
    id: 'chrono-escapement',
    name: 'Chrono Escapement',
    subtitle: 'Horological Micro-Tick Sweep & Balance Wheel Pulse',
    paletteKey: 'swissRoseGold',
    shimmerPeriod: 2.6,
    shimmerPhaseOffset: 0.08,
    messages: ['Ticking', 'Synchronizing', 'Calibrating', 'Indexing'],
    messageCycle: 4.0,
    messagePhaseOffset: 0.63,
  },
  {
    id: 'mycelium-network',
    name: 'Mycelium Network',
    subtitle: 'Organic Hyphae Branching & Outward Spore Nutrient Flow',
    paletteKey: 'bioluminescentMoss',
    shimmerPeriod: 3.2,
    shimmerPhaseOffset: 0.51,
    messages: ['Branching', 'Rooting', 'Spreading', 'Connecting'],
    messageCycle: 4.7,
    messagePhaseOffset: 0.34,
  },
];

/**
 * ============================================================================
 * 3. SILKY 60FPS PIXEL ANIMATION ENGINES (ALL 62 VARIANTS)
 * ============================================================================
 */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

// Shortest angular distance in [0, PI]
const angleDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
};

/**
 * Directly paints a single LedPixelAtom DOM node at native 60fps+ with
 * continuous 4-stage optical LED emission (off -> mid -> bright -> white-hot core)
 * and multi-layer phosphor bloom.
 */
function paintLedElement(el, intensity, palette, bloomScale = 1) {
  const v = clamp01(intensity);
  const { offRgb, midRgb, brightRgb, coreRgb } = palette;

  let r, g, b;
  if (v <= 0.005) {
    r = offRgb[0];
    g = offRgb[1];
    b = offRgb[2];
  } else if (v < 0.45) {
    const t = v / 0.45;
    r = lerp(offRgb[0], midRgb[0], t);
    g = lerp(offRgb[1], midRgb[1], t);
    b = lerp(offRgb[2], midRgb[2], t);
  } else if (v < 0.82) {
    const t = (v - 0.45) / 0.37;
    r = lerp(midRgb[0], brightRgb[0], t);
    g = lerp(midRgb[1], brightRgb[1], t);
    b = lerp(midRgb[2], brightRgb[2], t);
  } else {
    const t = (v - 0.82) / 0.18;
    r = lerp(brightRgb[0], coreRgb[0], t);
    g = lerp(brightRgb[1], coreRgb[1], t);
    b = lerp(brightRgb[2], coreRgb[2], t);
  }

  el.style.backgroundColor = `rgb(${r | 0},${g | 0},${b | 0})`;

  if (v > 0.14) {
    const bloom = (v - 0.14) / 0.86;
    const innerR = (3.4 + bloom * 5.2) * bloomScale;
    const outerR = (7.0 + bloom * 10.5) * bloomScale;
    const innerA = (bloom * 0.72).toFixed(3);
    const outerA = (bloom * 0.38).toFixed(3);
    el.style.boxShadow =
      `0 0 ${innerR.toFixed(1)}px rgba(${brightRgb[0]},${brightRgb[1]},${brightRgb[2]},${innerA}), ` +
      `0 0 ${outerR.toFixed(1)}px rgba(${midRgb[0]},${midRgb[1]},${midRgb[2]},${outerA})`;
  } else {
    el.style.boxShadow = 'none';
  }
}

/**
 * Directly paints a single ShimmerCharAtom DOM node at native 60fps+,
 * including staggered granular message reveal (opacity, vertical glide & blur).
 */
function paintCharElement(
  el,
  glow,
  accentRgb,
  reveal = 1,
  yOffset = 0,
  blurPx = 0
) {
  const rev = clamp01(reveal);
  el.style.opacity = rev.toFixed(3);
  el.style.transform =
    Math.abs(yOffset) > 0.04 ? `translate3d(0,${yOffset.toFixed(2)}px,0)` : 'none';
  el.style.filter = blurPx > 0.06 ? `blur(${blurPx.toFixed(2)}px)` : 'none';

  if (rev <= 0.01) {
    el.style.textShadow = 'none';
    return;
  }

  const g = clamp01(glow);
  const base = 136;
  const targetR = accentRgb[0] * 0.45 + 255 * 0.55;
  const targetG = accentRgb[1] * 0.45 + 255 * 0.55;
  const targetB = accentRgb[2] * 0.45 + 255 * 0.55;

  const r = (base + (targetR - base) * g) | 0;
  const gr = (base + (targetG - base) * g) | 0;
  const b = (base + 4 + (targetB - (base + 4)) * g) | 0;

  el.style.color = `rgb(${r},${gr},${b})`;
  if (g > 0.08) {
    el.style.textShadow = `0 0 ${(8.5 * g).toFixed(1)}px rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${(g * 0.52 * rev).toFixed(3)})`;
  } else {
    el.style.textShadow = 'none';
  }
}

/**
 * ============================================================================
 * 3. SILKY 60FPS PIXEL ANIMATION ENGINES (ALL 42 VARIANTS)
 * ============================================================================
 * All procedural curves are C-infinity / sub-pixel continuous so LED diodes
 * glide organically with zero integer snapping or phase jumps.
 */

// 37-LED Circular Matrix Mask ([3, 5, 7, 7, 7, 5, 3] rows) for Round Wrapper
const ROUND_MASK = (() => {
  const mask = new Uint8Array(CELL_COUNT);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      mask[r * GRID_SIZE + c] = Math.hypot(c - 3, r - 3) <= 3.25 ? 1 : 0;
    }
  }
  return mask;
})();

const SQUARE_PERIMETER_PATH = (() => {
  const path = [];
  for (let c = 0; c < 7; c++) path.push([0, c]);
  for (let r = 1; r < 7; r++) path.push([r, 6]);
  for (let c = 5; c >= 0; c--) path.push([6, c]);
  for (let r = 5; r >= 1; r--) path.push([r, 0]);
  return path;
})();

// 16-Node Clockwise Circular Rim Path matching the 37-LED Round Matrix
const ROUND_PERIMETER_PATH = [
  [0, 2], [0, 3], [0, 4],
  [1, 5],
  [2, 6], [3, 6], [4, 6],
  [5, 5],
  [6, 4], [6, 3], [6, 2],
  [5, 1],
  [4, 0], [3, 0], [2, 0],
  [1, 1],
];

// Continuous closed waypoint polylines for Diagonal Billiard (sub-pixel sampled)
const SQUARE_BILLIARD_WAYPOINTS = [
  [0, 3],
  [3, 6], // crisp right-wall '>' bounce apex
  [6, 3],
  [3, 0], // smooth left-wall reflection
  [0, 0], // top-left corner pivot
  [6, 6], // full main diagonal sweep
  [3, 6], // smooth rebound into chevron
];

const ROUND_BILLIARD_WAYPOINTS = [
  [0, 3],
  [3, 6], // right rim bounce
  [6, 3],
  [3, 0], // left rim reflection
  [1, 1], // upper-left circular rim bounce
  [5, 5], // full circular diagonal sweep
  [3, 6], // smooth rebound into chevron
];

function buildPolyline(waypoints) {
  const segments = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length; i++) {
    const a = waypoints[i];
    const b = waypoints[(i + 1) % waypoints.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segments.push({ a, b, start: totalLen, len });
    totalLen += len;
  }
  return { segments, totalLen };
}

const SQUARE_BILLIARD_POLYLINE = buildPolyline(SQUARE_BILLIARD_WAYPOINTS);
const ROUND_BILLIARD_POLYLINE = buildPolyline(ROUND_BILLIARD_WAYPOINTS);

function samplePolylinePoint(polyline, dist) {
  const { segments, totalLen } = polyline;
  const wrapped = ((dist % totalLen) + totalLen) % totalLen;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (wrapped <= seg.start + seg.len || i === segments.length - 1) {
      const u = seg.len > 0 ? (wrapped - seg.start) / seg.len : 0;
      return [lerp(seg.a[0], seg.b[0], u), lerp(seg.a[1], seg.b[1], u)];
    }
  }
  return [0, 3];
}

function stepConwayToroidal(grid) {
  const next = new Uint8Array(CELL_COUNT);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      let neighbors = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = (r + dr + GRID_SIZE) % GRID_SIZE;
          const nc = (c + dc + GRID_SIZE) % GRID_SIZE;
          neighbors += grid[nr * GRID_SIZE + nc];
        }
      }
      const idx = r * GRID_SIZE + c;
      const alive = grid[idx] === 1;
      next[idx] = alive
        ? neighbors === 2 || neighbors === 3
          ? 1
          : 0
        : neighbors === 3
        ? 1
        : 0;
    }
  }
  return next;
}
function createMatrixEngine(variantId, matrixShape = 'round') {
  const isRound = matrixShape === 'round';
  // --- 1. Neural Ember Life (Coral) ---
  if (variantId === 'ember-life') {
    let alive = new Uint8Array(CELL_COUNT);
    const heat = new Float32Array(CELL_COUNT);
    const out = new Float32Array(CELL_COUNT);
    const history = [];
    let lastStepTime = -1;
    let seedCursor = 0;

    const sparkPatterns = [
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
      const initialSeeds = [
        [1, 3], [1, 4], [2, 2], [2, 3], [3, 3],
        [4, 4], [4, 5], [5, 1], [3, 5], [2, 5],
      ];
      initialSeeds.forEach(([r, c]) => {
        alive[r * GRID_SIZE + c] = 1;
        heat[r * GRID_SIZE + c] = 0.92;
      });
    };
    init();

    return {
      reset: init,
      sample(t, dt) {
        const stepInterval = 0.24;
        if (lastStepTime < 0) {
          lastStepTime = t;
        } else if (t - lastStepTime >= stepInterval) {
          lastStepTime = t;
          alive = stepConwayToroidal(alive);

          let pop = 0;
          let sig = '';
          for (let i = 0; i < CELL_COUNT; i++) {
            pop += alive[i];
            sig += alive[i];
          }
          const isStagnant = history.includes(sig);
          history.push(sig);
          if (history.length > 8) history.shift();

          if (pop < 6 || pop > 24 || isStagnant) {
            const pat = sparkPatterns[seedCursor % sparkPatterns.length];
            const ox = (seedCursor * 2 + 1) % GRID_SIZE;
            const oy = (seedCursor * 3 + 2) % GRID_SIZE;
            pat.forEach(([dr, dc]) => {
              alive[((ox + dr) % GRID_SIZE) * GRID_SIZE + ((oy + dc) % GRID_SIZE)] = 1;
            });
            seedCursor++;
          }
        }

        const rise = 1 - Math.exp(-dt * 14);
        const decay = 1 - Math.exp(-dt * 4.4);
        for (let i = 0; i < CELL_COUNT; i++) {
          const target = alive[i] ? 1 : 0;
          heat[i] += (target - heat[i]) * (alive[i] ? rise : decay);
        }

        // Subtle neighboring thermal phosphor bleed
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
                  bleed += heat[nr * GRID_SIZE + nc];
                }
              }
            }
            out[idx] = clamp01(Math.max(heat[idx], (bleed / 8) * 0.42));
          }
        }
        return out;
      },
    };
  }

  // --- 2. Orbital Breath (Sky Blue — Concentric Harmonic Expansion & Contraction) ---
  if (variantId === 'orbital-breath') {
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

  // --- 3. Sonar Ripple (Amber — Center Ignition Spark into Radial Shockwave) ---
  if (variantId === 'sonar-ripple') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const period = 2.05;
        const u = (t % period) / period;
        // Center spark peaks at u = 0.14, then expands outward smoothly
        const spark = Math.exp(-Math.pow((u - 0.12) / 0.11, 2));
        const waveU = clamp01((u - 0.1) / 0.85);
        const waveR = Math.pow(waveU, 0.85) * 3.55;
        const waveFade = Math.sin(waveU * Math.PI);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const d = Math.hypot(c - 3, r - 3);
            const centerSpark =
              Math.exp(-(d * d) / (2 * 0.48 * 0.48)) * spark * 1.08;
            const ripple =
              Math.exp(-Math.pow(d - waveR, 2) / (2 * 0.56 * 0.56)) *
              waveFade *
              1.02;
            out[r * GRID_SIZE + c] = clamp01(Math.max(centerSpark, ripple));
          }
        }
        return out;
      },
    };
  }

  // --- 4. Harmonic Split (Violet — C∞ Smooth Smile / Split Focal / Arch) ---
  if (variantId === 'harmonic-arcs') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const phase = t * 1.75;
        // C∞ raised-cosine basis weights cycling smoothly with zero discontinuities
        const wSmile = Math.pow(0.5 + 0.5 * Math.cos(phase), 2.4);
        const wSplit = Math.pow(0.5 + 0.5 * Math.cos(phase - (2 * Math.PI) / 3), 2.4);
        const wArch = Math.pow(0.5 + 0.5 * Math.cos(phase - (4 * Math.PI) / 3), 2.4);
        const norm = 1 / Math.max(0.001, wSmile + wSplit + wArch);

        const sW = wSmile * norm;
        const pW = wSplit * norm;
        const aW = wArch * norm;
        const ringR = 2.28 + 0.14 * Math.sin(phase * 1.5);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            const radial = Math.exp(-Math.pow(d - ringR, 2) / (2 * 0.62 * 0.62));

            // Lower smile arc (centered at +PI/2)
            const dSmile = angleDiff(ang, Math.PI / 2);
            const smileVal = radial * Math.exp(-(dSmile * dSmile) / (2 * 0.72 * 0.72));

            // Upper arch arc (centered at -PI/2)
            const dArch = angleDiff(ang, -Math.PI / 2);
            const archVal = radial * Math.exp(-(dArch * dArch) / (2 * 0.72 * 0.72));

            // Split left/right focal orbs & parentheses arcs
            const leftOrb = Math.exp(-((c - 1.15) ** 2 + (r - 3) ** 2) / (2 * 0.72 * 0.72));
            const rightOrb = Math.exp(-((c - 4.85) ** 2 + (r - 3) ** 2) / (2 * 0.72 * 0.72));
            const dLeft = angleDiff(ang, Math.PI);
            const dRight = angleDiff(ang, 0);
            const sideArcs =
              radial *
              Math.max(
                Math.exp(-(dLeft * dLeft) / (2 * 0.52 * 0.52)),
                Math.exp(-(dRight * dRight) / (2 * 0.52 * 0.52))
              );
            const splitVal = Math.max(leftOrb, rightOrb, sideArcs * 0.85);

            const combined = smileVal * sW + splitVal * pW + archVal * aW;
            // Subtle center resonance shimmer
            const coreGlow =
              Math.exp(-(d * d) / (2 * 0.85 * 0.85)) *
              (0.14 + 0.12 * Math.sin(phase * 3));

            out[r * GRID_SIZE + c] = clamp01(Math.max(combined * 1.12, coreGlow));
          }
        }
        return out;
      },
    };
  }

  // --- 5. Perimeter Chase (Royal Blue — Sub-Pixel Border Comet) ---
  if (variantId === 'perimeter-snake') {
    const out = new Float32Array(CELL_COUNT);
    const path = isRound ? ROUND_PERIMETER_PATH : SQUARE_PERIMETER_PATH;
    const len = path.length;

    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const speed = isRound ? 7.4 : 10.6;
        const headPos = (t * speed) % len;
        const tailLen = isRound ? 7.2 : 10.5;
        const samples = 24;

        for (let s = 0; s <= samples; s++) {
          const frac = s / samples;
          const p = ((headPos - frac * tailLen) % len + len) % len;
          const i0 = Math.floor(p);
          const i1 = (i0 + 1) % len;
          const u = p - i0;

          const pr = lerp(path[i0][0], path[i1][0], u);
          const pc = lerp(path[i0][1], path[i1][1], u);

          const amp =
            frac < 0.14
              ? lerp(1.06, 0.9, frac / 0.14)
              : Math.pow(1 - (frac - 0.14) / 0.86, 1.75) * 0.86;
          const sigma = lerp(0.72, 0.48, frac);
          const twoSigSq = 2 * sigma * sigma;

          for (let r = 0; r < GRID_SIZE; r++) {
            const dy = r - pr;
            if (dy * dy > 4.5) continue;
            for (let c = 0; c < GRID_SIZE; c++) {
              const dx = c - pc;
              const d2 = dx * dx + dy * dy;
              if (d2 > 4.5) continue;
              const contrib = Math.exp(-d2 / twoSigSq) * amp;
              const idx = r * GRID_SIZE + c;
              if (contrib > out[idx]) out[idx] = contrib;
            }
          }
        }

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 6. Axis Crosshair (Gold Amber — Smooth Orthogonal Beam Sweep) ---
  if (variantId === 'crosshair-pulse') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const cx = 3 + Math.sin(t * 1.85) * 2.15;
        const cy = 3 + Math.cos(t * 1.45) * 2.15;
        const pulse = 0.86 + 0.16 * Math.sin(t * 3.6);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - cx;
            const dy = r - cy;

            const vBeam = Math.exp(-(dx * dx) / (2 * 0.56 * 0.56)) * 0.72;
            const hBeam = Math.exp(-(dy * dy) / (2 * 0.56 * 0.56)) * 0.72;
            const node =
              Math.exp(-((dx * dx + dy * dy) / (2 * 0.85 * 0.85))) * 1.08 * pulse;

            out[r * GRID_SIZE + c] = clamp01(Math.max(vBeam, hBeam, node));
          }
        }
        return out;
      },
    };
  }

  // --- 7. Diagonal Billiard (Deep Indigo — Sub-Pixel 45° Wall-Bounce Comet) ---
  if (variantId === 'billiard-comet') {
    const out = new Float32Array(CELL_COUNT);
    const polyline = isRound ? ROUND_BILLIARD_POLYLINE : SQUARE_BILLIARD_POLYLINE;

    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const speed = 7.4;
        const headDist = t * speed;
        const trailLen = 7.6;
        const samples = 24;

        for (let s = 0; s <= samples; s++) {
          const frac = s / samples;
          const [pr, pc] = samplePolylinePoint(polyline, headDist - frac * trailLen);

          const amp =
            frac < 0.14
              ? lerp(1.06, 0.9, frac / 0.14)
              : Math.pow(1 - (frac - 0.14) / 0.86, 1.7) * 0.88;
          const sigma = lerp(0.75, 0.5, frac);
          const twoSigSq = 2 * sigma * sigma;

          for (let r = 0; r < GRID_SIZE; r++) {
            const dy = r - pr;
            if (dy * dy > 5.0) continue;
            for (let c = 0; c < GRID_SIZE; c++) {
              const dx = c - pc;
              const d2 = dx * dx + dy * dy;
              if (d2 > 5.0) continue;
              const contrib = Math.exp(-d2 / twoSigSq) * amp;
              const idx = r * GRID_SIZE + c;
              if (contrib > out[idx]) out[idx] = contrib;
            }
          }
        }

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 8. Toroidal Glider (Crimson — Authentic 5-Cell Conway Glider) ---
  if (variantId === 'toroidal-glider') {
    let alive = new Uint8Array(CELL_COUNT);
    const heat = new Float32Array(CELL_COUNT);
    const out = new Float32Array(CELL_COUNT);
    let lastStepTime = -1;

    const init = () => {
      alive.fill(0);
      heat.fill(0);
      lastStepTime = -1;
      const gliderCells = [
        [1, 2],
        [2, 3],
        [3, 1],
        [3, 2],
        [3, 3],
      ];
      gliderCells.forEach(([r, c]) => {
        alive[r * GRID_SIZE + c] = 1;
        heat[r * GRID_SIZE + c] = 0.95;
      });
    };
    init();

    return {
      reset: init,
      sample(t, dt) {
        const stepInterval = 0.19;
        if (lastStepTime < 0) {
          lastStepTime = t;
        } else if (t - lastStepTime >= stepInterval) {
          lastStepTime = t;
          alive = stepConwayToroidal(alive);
        }

        const rise = 1 - Math.exp(-dt * 18);
        const decay = 1 - Math.exp(-dt * 5.2);
        for (let i = 0; i < CELL_COUNT; i++) {
          const target = alive[i] ? 1 : 0;
          heat[i] += (target - heat[i]) * (alive[i] ? rise : decay);
          out[i] = clamp01(heat[i]);
        }
        return out;
      },
    };
  }

  // --- 9. Emerald Aurora (Emerald Green — Bioluminescent Wave Interference) ---
  if (variantId === 'emerald-aurora') {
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
            const ribbon =
              0.5 +
              0.5 *
                Math.sin(nx * 2.4 + Math.sin(ny * 2.1 + p2) * 1.15 - p1);
            const curtain =
              0.5 + 0.5 * Math.cos(ny * 2.6 - nx * 1.4 + p2 * 1.3);
            const radial = smoothstep(1.38, 0.15, Math.hypot(nx, ny));
            const val = Math.pow(ribbon * 0.65 + curtain * 0.35, 1.55) * (0.45 + 0.65 * radial);
            out[r * GRID_SIZE + c] = clamp01(val * 1.06);
          }
        }
        return out;
      },
    };
  }

  // --- 10. Bio DNA Helix (Lime Bio — Dual Counter-Phased Sine Strands) ---
  if (variantId === 'bio-helix') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const phase = t * 2.8;
        for (let r = 0; r < GRID_SIZE; r++) {
          const yNorm = (r - 3) * 0.72;
          const xA = 3 + Math.sin(yNorm - phase) * 2.15;
          const xB = 3 + Math.sin(yNorm - phase + Math.PI) * 2.15;
          const depthA = 0.72 + 0.32 * Math.cos(yNorm - phase);
          const depthB = 0.72 + 0.32 * Math.cos(yNorm - phase + Math.PI);

          const minX = Math.min(xA, xB);
          const maxX = Math.max(xA, xB);

          for (let c = 0; c < GRID_SIZE; c++) {
            const sA = Math.exp(-Math.pow(c - xA, 2) / (2 * 0.58 * 0.58)) * depthA;
            const sB = Math.exp(-Math.pow(c - xB, 2) / (2 * 0.58 * 0.58)) * depthB;

            // Soft base-pair rungs connecting the two strands on alternating rows
            let rung = 0;
            if (c >= minX - 0.25 && c <= maxX + 0.25 && Math.abs(maxX - minX) > 0.75) {
              rung = (0.22 + 0.14 * Math.cos(r * Math.PI)) * smoothstep(0.6, 2.2, maxX - minX);
            }

            out[r * GRID_SIZE + c] = clamp01(Math.max(sA, sB, rung));
          }
        }
        return out;
      },
    };
  }

  // --- 11. Jade Vortex (Jade/Teal Green — Dual-Arm Logarithmic Spiral) ---
  if (variantId === 'jade-vortex') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const spin = t * 3.1;
        const breathe = 0.88 + 0.14 * Math.sin(t * 2.2);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const dist = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            // Smooth 2-arm galaxy spiral wave
            const spiral = 0.5 + 0.5 * Math.cos(2 * ang - dist * 1.48 - spin);
            const arm = Math.pow(spiral, 2.35) * smoothstep(3.95, 0.6, dist);

            // Luminous pulsing jade-white core
            const core = Math.exp(-(dist * dist) / (2 * 0.72 * 0.72)) * breathe;

            out[r * GRID_SIZE + c] = clamp01(Math.max(arm * 1.05, core));
          }
        }
        return out;
      },
    };
  }

  // --- 12. Quantum Radar (Electric Cyan — Rotating Sweep Beam + Range Ping) ---
  if (variantId === 'quantum-radar') {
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

            // Clockwise angular lag behind the leading radar arm
            let lag = (sweep - ang) % (Math.PI * 2);
            if (lag < 0) lag += Math.PI * 2;

            // Razor-bright leading edge fading into cyan phosphor persistence
            const edge = Math.exp(-(lag * lag) / (2 * 0.24 * 0.24));
            const wake = Math.exp(-lag * 1.38) * 0.72;
            const beam = Math.max(edge, wake) * smoothstep(0.15, 0.9, d);

            // Subtle radar target ping
            const ping =
              Math.exp(-Math.pow(d - pingR, 2) / (2 * 0.45 * 0.45)) *
              (1 - pingR / 3.9) *
              0.42;

            const hub = Math.exp(-(d * d) / (2 * 0.55 * 0.55)) * 0.92;
            out[r * GRID_SIZE + c] = clamp01(Math.max(beam * 1.04, hub, ping));
          }
        }
        return out;
      },
    };
  }

  // --- 13. Lissajous Knot (Neon Magenta — 3:2 Parametric Ribbon) ---
  if (variantId === 'lissajous-knot') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const speed = 1.65;
        const samples = 24;
        const trailSpan = 1.35;
        const ampScale = isRound ? 2.25 : 2.55;

        for (let s = 0; s <= samples; s++) {
          const frac = s / samples;
          const u = t * speed - frac * trailSpan;
          const px = 3 + Math.sin(2 * u) * ampScale;
          const py = 3 + Math.sin(3 * u + Math.PI / 2) * ampScale;

          const amp =
            frac < 0.14
              ? lerp(1.06, 0.9, frac / 0.14)
              : Math.pow(1 - (frac - 0.14) / 0.86, 1.65) * 0.88;
          const sigma = lerp(0.74, 0.54, frac);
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
              if (contrib > out[idx]) out[idx] = contrib;
            }
          }
        }

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 14. Solar Corona (Solar Gold — Pulsating Sunburst & Rotating Flares) ---
  if (variantId === 'solar-corona') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const rot = t * 1.35;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            const coreRadius = 1.05 + pulse * 0.35;
            const core = Math.exp(-(d * d) / (2 * coreRadius * coreRadius)) * 1.06;

            // 5 rotating solar flare plumes reaching outward
            const rayWave = 0.5 + 0.5 * Math.cos(5 * ang - rot + d * 0.35);
            const rayReach = 2.25 + pulse * 0.85;
            const flares =
              Math.pow(rayWave, 2.2) *
              smoothstep(rayReach + 1.1, 0.8, d) *
              smoothstep(0.3, 1.4, d) *
              0.92;

            out[r * GRID_SIZE + c] = clamp01(Math.max(core, flares));
          }
        }
        return out;
      },
    };
  }

  // --- 15. Crystal Lattice (Arctic Ice — 4-Fold Diamond Interference) ---
  if (variantId === 'crystal-lattice') {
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

            // Expanding diamond crystal shell
            const diamond = Math.exp(
              -Math.pow(manhattan - breath * 1.45, 2) / (2 * 0.62 * 0.62)
            );
            // Secondary cross-faceted crystalline sparkle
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

  // --- 16. Twin Orbitals (Rose Peach — Binary Star Barycenter System) ---
  if (variantId === 'twin-orbitals') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const omega = 2.45;
        const samples = 14;
        const arcTrail = 1.35;

        for (let body = 0; body < 2; body++) {
          const offset = body * Math.PI;
          for (let s = 0; s <= samples; s++) {
            const frac = s / samples;
            const a = t * omega + offset - frac * arcTrail;
            const orbitR = 1.85 + 0.42 * Math.sin(t * 1.7 + frac * 0.6);
            const px = 3 + Math.cos(a) * orbitR;
            const py = 3 + Math.sin(a) * orbitR;

            const amp =
              frac < 0.16
                ? lerp(1.06, 0.88, frac / 0.16)
                : Math.pow(1 - (frac - 0.16) / 0.84, 1.85) * 0.82;
            const sigma = lerp(0.76, 0.5, frac);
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
                if (contrib > out[idx]) out[idx] = contrib;
              }
            }
          }
        }

        // Warm tidal barycenter glow
        const centerGlow = 0.25 + 0.22 * (0.5 + 0.5 * Math.sin(t * 3.4));
        for (let r = 2; r <= 4; r++) {
          for (let c = 2; c <= 4; c++) {
            const d2 = (c - 3) * (c - 3) + (r - 3) * (r - 3);
            const idx = r * GRID_SIZE + c;
            out[idx] = clamp01(Math.max(out[idx], Math.exp(-d2 / 0.9) * centerGlow));
          }
        }
        return out;
      },
    };
  }

  // --- 17. Equalizer Pulse (Phosphor Mint — 7-Band Harmonic Audio Spectrum) ---
  if (variantId === 'equalizer-pulse') {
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
            0.34 * Math.sin(t * colFreqs[c] + colPhases[c]) +
            0.16 * Math.cos(t * 4.4 - c * 0.85);
          const height = clamp01(wave * centerBias) * 5.6 + 0.8;
          const topY = 6.2 - height;
          const peakY = Math.max(0.2, topY - 0.55 - 0.25 * Math.abs(Math.sin(t * 2.1 + c)));

          for (let r = 0; r < GRID_SIZE; r++) {
            // Smooth column fill from bottom upward
            const fill = smoothstep(topY - 0.65, topY + 0.55, r);
            // Luminous gradient brighter near the bar crest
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

  // --- 18. Infinity Ribbon (Electric Cobalt — Continuous Figure-8 Lemniscate) ---
  if (variantId === 'infinity-ribbon') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const speed = 2.35;
        const samples = 24;
        const trailSpan = 2.1;
        const radius = isRound ? 2.52 : 2.75;

        for (let s = 0; s <= samples; s++) {
          const frac = s / samples;
          const a = t * speed - frac * trailSpan;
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
              if (contrib > out[idx]) out[idx] = contrib;
            }
          }
        }

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 19. Magma Convection (Molten Copper — Rising Thermal Plumes) ---
  if (variantId === 'magma-convection') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const rise = t * 2.55;
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const nx = (c - 3) / 3;
            const ny = (r - 3) / 3;
            const sway = Math.sin(ny * 2.4 + rise * 0.85) * 0.45;
            const plume1 = Math.sin((nx + sway) * 3.1) * Math.cos(ny * 2.8 + rise);
            const plume2 = Math.cos(nx * 2.2 - ny * 2.1 - rise * 1.35);
            const heatBed = smoothstep(-0.9, 1.0, ny) * 0.45;
            const energy = clamp01((plume1 * 0.55 + plume2 * 0.45 + 0.65) * 0.62 + heatBed);
            out[r * GRID_SIZE + c] = clamp01(Math.pow(energy, 1.35) * 1.08);
          }
        }
        return out;
      },
    };
  }

  // --- 20. Petal Bloom (Electric Orchid — Rotating 4-Petal Polar Rose) ---
  if (variantId === 'petal-bloom') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const rot = t * 0.95;
        const bloom = 0.72 + 0.28 * Math.sin(t * 2.2);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            const targetR = Math.abs(Math.cos(2 * (ang - rot))) * (2.95 * bloom);
            const petalRim = Math.exp(-Math.pow(d - targetR, 2) / (2 * 0.56 * 0.56));
            const petalFill = smoothstep(targetR + 0.4, 0.2, d) * 0.48;
            const stamen = Math.exp(-(d * d) / (2 * 0.58 * 0.58)) * (0.85 + 0.2 * bloom);

            out[r * GRID_SIZE + c] = clamp01(Math.max(petalRim * 0.98, petalFill, stamen));
          }
        }
        return out;
      },
    };
  }

  // --- 21. Neural Synapse (Acid Volt — Dendritic Radial Firing & Echo) ---
  if (variantId === 'neural-synapse') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const cycle = (t * 0.92) % 1;
        // Outward firing impulse followed by softer inward echo
        const pulseR =
          cycle < 0.62
            ? (cycle / 0.62) * 3.45
            : (1 - (cycle - 0.62) / 0.38) * 3.45;
        const isOutward = cycle < 0.62;
        const rot = t * 0.42;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            // 6 dendritic pathways radiating from central soma
            const dendrite = Math.pow(0.5 + 0.5 * Math.cos(6 * (ang - rot)), 2.8);
            const impulse = Math.exp(-Math.pow(d - pulseR, 2) / (2 * 0.58 * 0.58));
            const branchVal = dendrite * impulse * (isOutward ? 1.08 : 0.72);

            // Soma brightens right at ignition & reception
            const somaPulse = Math.exp(-Math.pow(pulseR, 2) / 1.4);
            const soma =
              Math.exp(-(d * d) / (2 * 0.62 * 0.62)) * (0.42 + somaPulse * 0.68);

            out[r * GRID_SIZE + c] = clamp01(Math.max(branchVal, soma));
          }
        }
        return out;
      },
    };
  }

  // --- 22. Lunar Eclipse (Lunar Pearl — Gliding Umbra & Diamond Corona) ---
  if (variantId === 'lunar-eclipse') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const period = 3.8;
        const phase = (t / period) * Math.PI * 2;
        // Shadow umbra glides smoothly across the glowing pearl disc
        const umbraX = 3 + Math.sin(phase) * 3.2;
        const umbraY = 3 + Math.cos(phase) * 0.65;
        const totality = Math.exp(-Math.pow(umbraX - 3, 2) / 1.8);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dCenter = Math.hypot(c - 3, r - 3);
            const dUmbra = Math.hypot(c - umbraX, r - umbraY);

            // Radiant lunar disc
            const moon = smoothstep(3.1, 1.9, dCenter) * 0.88;
            // Occluding umbra shadow
            const shadowMask = smoothstep(1.35, 2.35, dUmbra);
            // Crisp silver corona ring flaring around the rim during totality
            const corona =
              Math.exp(-Math.pow(dCenter - 2.48, 2) / (2 * 0.44 * 0.44)) *
              (0.32 + totality * 0.78);
            // Diamond-ring glint on upper-right rim at peak eclipse
            const glint =
              Math.exp(-(Math.pow(c - 4.7, 2) + Math.pow(r - 1.3, 2)) / 0.85) *
              totality *
              1.05;

            out[r * GRID_SIZE + c] = clamp01(Math.max(moon * shadowMask, corona, glint));
          }
        }
        return out;
      },
    };
  }

  // --- 23. Kinetic Pendulum (Champagne Gold — Staggered Pendulum Wave) ---
  if (variantId === 'kinetic-pendulum') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        for (let r = 0; r < GRID_SIZE; r++) {
          const dy = r - 3;
          const maxAmp = isRound
            ? Math.max(0.95, Math.sqrt(Math.max(0.4, 3.05 * 3.05 - dy * dy)) - 0.25)
            : 2.55;
          const freq = 1.65 + r * 0.23;
          const px = 3 + Math.sin(t * freq) * maxAmp;
          const vel = Math.cos(t * freq) * maxAmp * 0.22;

          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - px;
            const head = Math.exp(-(dx * dx) / (2 * 0.56 * 0.56)) * 1.06;
            const trailDx = c - (px - vel * 1.6);
            const trail = Math.exp(-(trailDx * trailDx) / (2 * 0.82 * 0.82)) * 0.46;
            out[r * GRID_SIZE + c] = clamp01(Math.max(head, trail));
          }
        }
        return out;
      },
    };
  }

  // --- 24. Digital Cascade (Aquamarine Cyber — Sub-Pixel Data Streams) ---
  if (variantId === 'digital-cascade') {
    const out = new Float32Array(CELL_COUNT);
    const colSpeeds = [3.2, 4.3, 3.7, 4.9, 3.5, 4.5, 3.1];
    const colOffsets = [0.2, 4.1, 7.6, 1.8, 5.9, 9.2, 3.3];
    const span = 11.0;

    return {
      reset() {},
      sample(t) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const headY = ((t * colSpeeds[c] + colOffsets[c]) % span) - 1.5;
          for (let r = 0; r < GRID_SIZE; r++) {
            const headGlow = Math.exp(-Math.pow(r - headY, 2) / (2 * 0.48 * 0.48)) * 1.08;
            const behind = headY - r;
            const tail =
              behind > 0 && behind < 6.5
                ? Math.exp(-behind * 0.56) * 0.86
                : 0;
            const secondaryHead = ((headY + span * 0.5 + 1.5) % span) - 1.5;
            const behind2 = secondaryHead - r;
            const tail2 =
              behind2 > 0 && behind2 < 4.5
                ? Math.exp(-behind2 * 0.72) * 0.48
                : 0;
            out[r * GRID_SIZE + c] = clamp01(Math.max(headGlow, tail, tail2));
          }
        }
        return out;
      },
    };
  }

  // --- 25. Gravity Well (Deep Amethyst — Spiraling Accretion Infall) ---
  if (variantId === 'gravity-well') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const particles = 4;
        const samples = 8;
        let coreFlare = 0;

        for (let p = 0; p < particles; p++) {
          const baseU = (t * 0.62 + p / particles) % 1;
          coreFlare = Math.max(coreFlare, Math.exp(-Math.pow(1 - baseU, 2) / 0.025));

          for (let s = 0; s < samples; s++) {
            const frac = s / (samples - 1);
            const u = baseU - frac * 0.14;
            if (u < 0 || u > 1) continue;

            const rad = 3.25 * (1 - u * u);
            const ang = p * ((Math.PI * 2) / particles) + u * 4.8 + t * 0.75;
            const px = 3 + Math.cos(ang) * rad;
            const py = 3 + Math.sin(ang) * rad;

            const amp =
              smoothstep(0, 0.14, u) *
              (1 - frac * 0.72) *
              (0.75 + 0.35 * u);
            const sigma = lerp(0.68, 0.46, frac);
            const twoSigSq = 2 * sigma * sigma;

            for (let r = 0; r < GRID_SIZE; r++) {
              const dy = r - py;
              if (dy * dy > 4.5) continue;
              for (let c = 0; c < GRID_SIZE; c++) {
                const dx = c - px;
                const d2 = dx * dx + dy * dy;
                if (d2 > 4.5) continue;
                const val = Math.exp(-d2 / twoSigSq) * amp;
                const idx = r * GRID_SIZE + c;
                if (val > out[idx]) out[idx] = val;
              }
            }
          }
        }

        // Dense pulsing singularity core at center
        const coreEnergy = 0.62 + 0.44 * coreFlare;
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const d2 = (c - 3) * (c - 3) + (r - 3) * (r - 3);
            const core = Math.exp(-d2 / (2 * 0.66 * 0.66)) * coreEnergy;
            const idx = r * GRID_SIZE + c;
            out[idx] = clamp01(Math.max(out[idx], core));
          }
        }
        return out;
      },
    };
  }

  // --- 26. Heartbeat ECG (Laser Scarlet — Biometric P-QRS-T Sweep) ---
  if (variantId === 'heartbeat-ecg') {
    const out = new Float32Array(CELL_COUNT);
    const ecgY = (x) => {
      const pWave = -0.55 * Math.exp(-Math.pow((x - 1.35) / 0.42, 2));
      const qDip = 0.75 * Math.exp(-Math.pow((x - 2.45) / 0.22, 2));
      const rPeak = -2.85 * Math.exp(-Math.pow((x - 3.0) / 0.24, 2));
      const sDip = 1.65 * Math.exp(-Math.pow((x - 3.55) / 0.26, 2));
      const tWave = -0.85 * Math.exp(-Math.pow((x - 4.85) / 0.58, 2));
      return 3.55 + pWave + qDip + rPeak + sDip + tWave;
    };

    return {
      reset() {},
      sample(t) {
        const span = 8.4;
        const headX = ((t * 4.4) % span) - 0.7;

        for (let c = 0; c < GRID_SIZE; c++) {
          let lag = (headX - c) % span;
          if (lag < 0) lag += span;
          const persistence = lag < 6.4 ? Math.exp(-lag * 0.42) : 0;
          const headBoost = Math.exp(-Math.pow(c - headX, 2) / (2 * 0.48 * 0.48));

          const targetY = ecgY(c);
          for (let r = 0; r < GRID_SIZE; r++) {
            const dy = r - targetY;
            const trace = Math.exp(-(dy * dy) / (2 * 0.58 * 0.58));
            const val = trace * (persistence * 0.88 + headBoost * 0.45);
            out[r * GRID_SIZE + c] = clamp01(val * 1.06);
          }
        }
        return out;
      },
    };
  }

  // --- 27. Gyroscope 3D (Cerulean Azure — Dual-Axis Tilted 3D Rings) ---
  if (variantId === 'gyroscope-3d') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const radius = isRound ? 2.48 : 2.65;
        const samples = 24;

        const drawRing = (rotX, rotY, rotZ) => {
          const cx = Math.cos(rotX), sx = Math.sin(rotX);
          const cy = Math.cos(rotY), sy = Math.sin(rotY);
          const cz = Math.cos(rotZ), sz = Math.sin(rotZ);

          for (let s = 0; s < samples; s++) {
            const a = (s / samples) * Math.PI * 2;
            const x0 = Math.cos(a);
            const y0 = Math.sin(a);

            // Rotate X -> Y -> Z
            const y1 = y0 * cx;
            const z1 = y0 * sx;
            const x2 = x0 * cy + z1 * sy;
            const z2 = -x0 * sy + z1 * cy;
            const x3 = x2 * cz - y1 * sz;
            const y3 = x2 * sz + y1 * cz;

            const px = 3 + x3 * radius;
            const py = 3 + y3 * radius;
            const depthBright = 0.42 + 0.64 * ((z2 + 1) * 0.5);

            for (let r = 0; r < GRID_SIZE; r++) {
              const dy = r - py;
              if (dy * dy > 3.2) continue;
              for (let c = 0; c < GRID_SIZE; c++) {
                const dx = c - px;
                const d2 = dx * dx + dy * dy;
                if (d2 > 3.2) continue;
                const val = Math.exp(-d2 / (2 * 0.48 * 0.48)) * depthBright;
                const idx = r * GRID_SIZE + c;
                if (val > out[idx]) out[idx] = val;
              }
            }
          }
        };

        drawRing(t * 1.45, t * 0.95, 0.35);
        drawRing(-t * 1.15 + Math.PI / 2, t * 1.35, -0.55);

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 28. Acoustic Interference (Periwinkle Mist — Dual-Emitter Ripples) ---
  if (variantId === 'acoustic-interference') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const orbit = t * 0.55;
        const offset = 1.95;
        const x1 = 3 + Math.cos(orbit) * offset;
        const y1 = 3 + Math.sin(orbit) * offset;
        const x2 = 3 - Math.cos(orbit) * offset;
        const y2 = 3 - Math.sin(orbit) * offset;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const d1 = Math.hypot(c - x1, r - y1);
            const d2 = Math.hypot(c - x2, r - y2);
            const w1 = Math.sin(d1 * 2.55 - t * 4.2);
            const w2 = Math.sin(d2 * 2.55 - t * 4.2);
            const superpos = clamp01(0.5 + 0.5 * ((w1 + w2) * 0.5));
            const vignette = smoothstep(3.85, 0.9, Math.hypot(c - 3, r - 3));
            out[r * GRID_SIZE + c] = clamp01(
              Math.pow(superpos, 1.75) * (0.45 + 0.62 * vignette)
            );
          }
        }
        return out;
      },
    };
  }

  // --- 29. Flux Hourglass (Warm Apricot — Chamber Pour & Smooth 180° Flip) ---
  if (variantId === 'flux-hourglass') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const period = 4.2;
        const u = (t % period) / period;
        const isFlipping = u > 0.74;
        const pour = isFlipping ? 1 : u / 0.74;
        const flipAngle = isFlipping
          ? smoothstep(0.74, 1.0, u) * Math.PI
          : 0;
        const cosA = Math.cos(flipAngle);
        const sinA = Math.sin(flipAngle);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            // Rotate coordinates seamlessly during the 180° flip
            const rx = dx * cosA - dy * sinA;
            const ry = dx * sinA + dy * cosA;

            const absX = Math.abs(rx);
            const absY = Math.abs(ry);
            // Hourglass silhouette width widens toward top/bottom
            const chamberHalfW = 0.52 + absY * 0.78;
            const insideChamber = smoothstep(chamberHalfW + 0.55, chamberHalfW - 0.25, absX);

            // Top sand drains from y = -2.8 down toward waist (0)
            const topSurface = lerp(-2.75, 0.15, pour);
            const topSand =
              ry <= 0.1
                ? insideChamber * smoothstep(topSurface - 0.5, topSurface + 0.5, ry) * 0.92
                : 0;

            // Bottom sand rises from y = +3.0 up toward waist
            const botSurface = lerp(3.05, 0.55, pour);
            const botSand =
              ry >= 0.0
                ? insideChamber * smoothstep(botSurface - 0.55, botSurface + 0.45, ry) * 0.95
                : 0;

            // Animated luminous stream pouring through the narrow waist
            let stream = 0;
            if (!isFlipping && ry >= -0.3 && ry <= botSurface + 0.3) {
              const grain = 0.65 + 0.35 * Math.sin(ry * 4.5 - t * 14.0);
              stream =
                Math.exp(-(rx * rx) / (2 * 0.38 * 0.38)) *
                grain *
                (1 - smoothstep(0.92, 1.0, pour));
            }

            // Crisp rim highlight of glass bulb
            const rim =
              Math.exp(-Math.pow(absX - chamberHalfW, 2) / (2 * 0.34 * 0.34)) *
              smoothstep(3.2, 2.4, absY) *
              0.24;

            out[r * GRID_SIZE + c] = clamp01(Math.max(topSand, botSand, stream * 1.05, rim));
          }
        }
        return out;
      },
    };
  }

  // --- 30. Prism Morph (Flamingo Neon — Rotating Polygon SDF Morph) ---
  if (variantId === 'prism-morph') {
    const out = new Float32Array(CELL_COUNT);
    const polyRadius = (ang, sides, r0) => {
      const sector = (Math.PI * 2) / sides;
      const a = (((ang % sector) + sector) % sector) - sector * 0.5;
      return (r0 * Math.cos(sector * 0.5)) / Math.max(0.35, Math.cos(a));
    };

    return {
      reset() {},
      sample(t) {
        const rot = t * 0.85;
        const stages = [3, 4, 5, 6, 14];
        const stagePos = (t * 0.52) % stages.length;
        const i0 = Math.floor(stagePos);
        const i1 = (i0 + 1) % stages.length;
        const blend = smoothstep(0.25, 0.85, stagePos - i0);
        const baseR = isRound ? 2.15 : 2.32;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx) - rot;

            const r0 = polyRadius(ang, stages[i0], baseR);
            const r1 = polyRadius(ang, stages[i1], baseR);
            const targetR = lerp(r0, r1, blend);

            const outline = Math.exp(-Math.pow(d - targetR, 2) / (2 * 0.48 * 0.48)) * 1.06;
            const innerGlow = smoothstep(targetR, 0, d) * 0.26;
            const centerDot = Math.exp(-(d * d) / (2 * 0.48 * 0.48)) * 0.42;

            out[r * GRID_SIZE + c] = clamp01(Math.max(outline, innerGlow, centerDot));
          }
        }
        return out;
      },
    };
  }

  // --- 31. Firefly Swarm (Firefly Gold — 5 Bioluminescent Drifting Fireflies) ---
  if (variantId === 'firefly-swarm') {
    const out = new Float32Array(CELL_COUNT);
    const flies = [
      { fx: 0.91, fy: 1.27, px: 0.3, py: 1.4, bf: 2.1, bp: 0.0 },
      { fx: 1.33, fy: 0.83, px: 2.1, py: 0.5, bf: 2.7, bp: 1.3 },
      { fx: 0.77, fy: 1.19, px: 4.2, py: 2.9, bf: 1.85, bp: 2.7 },
      { fx: 1.13, fy: 1.49, px: 1.2, py: 4.1, bf: 2.45, bp: 4.1 },
      { fx: 1.47, fy: 0.97, px: 3.5, py: 5.2, bf: 2.05, bp: 5.4 },
    ];

    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const amp = isRound ? 2.15 : 2.45;

        for (let f = 0; f < flies.length; f++) {
          const fl = flies[f];
          const x = 3 + Math.sin(t * fl.fx + fl.px) * amp;
          const y = 3 + Math.cos(t * fl.fy + fl.py) * amp;
          const blink = 0.2 + 0.86 * Math.pow(0.5 + 0.5 * Math.sin(t * fl.bf + fl.bp), 2.4);

          for (let r = 0; r < GRID_SIZE; r++) {
            const dy = r - y;
            if (dy * dy > 5.2) continue;
            for (let c = 0; c < GRID_SIZE; c++) {
              const dx = c - x;
              const d2 = dx * dx + dy * dy;
              if (d2 > 5.2) continue;
              const val = Math.exp(-d2 / (2 * 0.64 * 0.64)) * blink;
              const idx = r * GRID_SIZE + c;
              if (val > out[idx]) out[idx] = val;
            }
          }
        }
        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 32. Lidar Sweep (Frosted Titanium — Rotating Laser & Point-Cloud Echo) ---
  if (variantId === 'lidar-sweep') {
    const out = new Float32Array(CELL_COUNT);
    // Deterministic cell phases for subtle point-cloud reflections
    const cellEchoMask = new Float32Array(CELL_COUNT);
    for (let i = 0; i < CELL_COUNT; i++) {
      const h = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      cellEchoMask[i] = h - Math.floor(h);
    }

    return {
      reset() {},
      sample(t) {
        const theta = t * 0.55;
        const nx = Math.cos(theta);
        const ny = Math.sin(theta);
        const sweepPos = Math.sin(t * 2.15) * 3.15;
        const dir = Math.cos(t * 2.15) >= 0 ? 1 : -1;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const proj = (c - 3) * nx + (r - 3) * ny;
            const dist = proj - sweepPos;
            const beam = Math.exp(-(dist * dist) / (2 * 0.42 * 0.42)) * 1.06;

            // Trailing point-cloud echo behind sweep direction
            const behind = -dist * dir;
            const idx = r * GRID_SIZE + c;
            let echo = 0;
            if (behind > 0 && behind < 3.4) {
              const sparkle = cellEchoMask[idx] > 0.42 ? 0.45 + cellEchoMask[idx] * 0.55 : 0.18;
              echo = Math.exp(-behind * 0.85) * sparkle * 0.82;
            }
            out[idx] = clamp01(Math.max(beam, echo));
          }
        }
        return out;
      },
    };
  }

  // --- 33. Warp Tunnel (Electric Ultramarine — Perspective Hyperspace Rings) ---
  if (variantId === 'warp-tunnel') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const vx = 3 + Math.sin(t * 1.15) * 0.65;
        const vy = 3 + Math.cos(t * 0.85) * 0.65;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const d = Math.hypot(c - vx, r - vy);
            // Logarithmic depth coordinate creates true 3D perspective ring acceleration
            const depthPhase = Math.log(d + 0.42) * 3.8 + t * 4.4;
            const ring = Math.pow(0.5 + 0.5 * Math.cos(depthPhase), 2.4);
            const centerFade = smoothstep(0.12, 0.85, d);
            const depthBoost = smoothstep(3.8, 0.6, d) * 0.32;
            out[r * GRID_SIZE + c] = clamp01(ring * centerFade * 0.98 + depthBoost);
          }
        }
        return out;
      },
    };
  }

  // --- 34. Magnetic Dipole (Plasma Turquoise — Polar Field Loops & Flux) ---
  if (variantId === 'magnetic-dipole') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const loops = [
          { side: 1, scale: 2.55 },
          { side: -1, scale: 2.55 },
          { side: 1, scale: 1.55 },
          { side: -1, scale: 1.55 },
        ];
        const packetsPerLoop = 2;
        const samples = 9;

        for (let l = 0; l < loops.length; l++) {
          const { side, scale } = loops[l];
          for (let p = 0; p < packetsPerLoop; p++) {
            const baseU = (t * 0.58 + p / packetsPerLoop + l * 0.13) % 1;
            for (let s = 0; s < samples; s++) {
              const frac = s / (samples - 1);
              const u = baseU - frac * 0.16;
              if (u < 0 || u > 1) continue;

              // Dipole field line from top pole (3, 0.55) to bottom pole (3, 5.45)
              const theta = u * Math.PI;
              const px = 3 + side * Math.pow(Math.sin(theta), 1.35) * scale;
              const py = 3 - Math.cos(theta) * 2.48;

              const amp = Math.sin(theta) * 0.35 + 0.7;
              const tailFade = (1 - frac * 0.72) * amp;
              const sigma = lerp(0.62, 0.44, frac);
              const twoSigSq = 2 * sigma * sigma;

              for (let r = 0; r < GRID_SIZE; r++) {
                const dy = r - py;
                if (dy * dy > 4.2) continue;
                for (let c = 0; c < GRID_SIZE; c++) {
                  const dx = c - px;
                  const d2 = dx * dx + dy * dy;
                  if (d2 > 4.2) continue;
                  const val = Math.exp(-d2 / twoSigSq) * tailFade;
                  const idx = r * GRID_SIZE + c;
                  if (val > out[idx]) out[idx] = val;
                }
              }
            }
          }
        }

        // Subtle north & south magnetic poles glow
        const polePulse = 0.78 + 0.24 * Math.sin(t * 3.4);
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dn = (c - 3) ** 2 + (r - 0.55) ** 2;
            const ds = (c - 3) ** 2 + (r - 5.45) ** 2;
            const poles =
              (Math.exp(-dn / 0.75) + Math.exp(-ds / 0.75)) * 0.85 * polePulse;
            const idx = r * GRID_SIZE + c;
            out[idx] = clamp01(Math.max(out[idx], poles));
          }
        }
        return out;
      },
    };
  }

  // --- 35. Newton's Cradle (Molten Brass — Elastic Pendulum Momentum) ---
  if (variantId === 'newtons-cradle') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const phase = t * 2.85;
        const swing = Math.sin(phase);
        const rightSwing = Math.max(0, swing);
        const leftSwing = Math.max(0, -swing);

        // Impact shockwave flashing across central balls right when swing crosses 0
        const impactProximity = Math.exp(-Math.pow(swing / 0.24, 2));
        const impactDir = Math.cos(phase) >= 0 ? 1 : -1;
        const shockX = 3 + impactDir * swing * 6.0;

        const balls = [
          {
            x: 1.2 - leftSwing * 1.15,
            y: 3.35 - leftSwing * leftSwing * 1.25,
            boost: leftSwing * 0.35,
          },
          { x: 2.1, y: 3.35, boost: 0 },
          { x: 3.0, y: 3.35, boost: 0 },
          { x: 3.9, y: 3.35, boost: 0 },
          {
            x: 4.8 + rightSwing * 1.15,
            y: 3.35 - rightSwing * rightSwing * 1.25,
            boost: rightSwing * 0.35,
          },
        ];

        for (let b = 0; b < balls.length; b++) {
          const ball = balls[b];
          const shock =
            impactProximity *
            Math.exp(-Math.pow(ball.x - shockX, 2) / 1.4) *
            0.55;
          const amp = 0.72 + ball.boost + shock;

          for (let r = 0; r < GRID_SIZE; r++) {
            const dy = r - ball.y;
            if (dy * dy > 3.6) continue;
            for (let c = 0; c < GRID_SIZE; c++) {
              const dx = c - ball.x;
              const d2 = dx * dx + dy * dy;
              if (d2 > 3.6) continue;
              const val = Math.exp(-d2 / (2 * 0.48 * 0.48)) * amp;
              const idx = r * GRID_SIZE + c;
              if (val > out[idx]) out[idx] = val;
            }
          }
        }

        // Faint pivot anchor glow at top center
        for (let c = 2; c <= 4; c++) {
          const idx = 0 * GRID_SIZE + c;
          out[idx] = clamp01(Math.max(out[idx], 0.22));
        }

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 36. Breathing Aperture (Tungsten Halogen — 6-Blade Optical Iris) ---
  if (variantId === 'breathing-aperture') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const cycle = 0.5 - 0.5 * Math.cos(t * 2.05);
        const openR = lerp(0.75, 2.38, cycle);
        const twist = lerp(0.0, 1.15, cycle) + t * 0.35;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            // Crisp luminous inner iris edge
            const irisRim = Math.exp(-Math.pow(d - openR, 2) / (2 * 0.48 * 0.48)) * 1.04;

            // 6 spiral shutter blade seams extending outside the aperture opening
            const outsideMask = smoothstep(openR - 0.25, openR + 0.55, d);
            const bladeSeam = Math.pow(
              0.5 + 0.5 * Math.cos(6 * ang + d * 0.92 - twist),
              3.2
            );
            const blades = outsideMask * bladeSeam * 0.78 * smoothstep(3.85, 2.1, d);

            out[r * GRID_SIZE + c] = clamp01(Math.max(irisRim, blades));
          }
        }
        return out;
      },
    };
  }

  // --- 37. Liquid Metaballs (Hyper Raspberry — 3-Body Iso-Surface Fusion) ---
  if (variantId === 'liquid-metaballs') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const amp = isRound ? 1.75 : 2.05;
        const b0x = 3 + Math.cos(t * 1.35) * amp;
        const b0y = 3 + Math.sin(t * 1.85) * amp * 0.92;
        const b1x = 3 + Math.cos(t * 1.65 + 2.1) * amp * 0.95;
        const b1y = 3 + Math.sin(t * 1.15 + 1.2) * amp;
        const b2x = 3 + Math.cos(t * 0.95 + 4.2) * amp * 0.85;
        const b2y = 3 + Math.sin(t * 1.55 + 3.4) * amp * 0.95;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const d0 = (c - b0x) ** 2 + (r - b0y) ** 2;
            const d1 = (c - b1x) ** 2 + (r - b1y) ** 2;
            const d2 = (c - b2x) ** 2 + (r - b2y) ** 2;

            // Scalar metaball potential field producing organic liquid bridges
            const field =
              1.15 / (d0 + 0.48) +
              1.15 / (d1 + 0.48) +
              1.05 / (d2 + 0.48);

            const body = smoothstep(0.95, 1.95, field);
            const highlight = smoothstep(1.85, 2.85, field) * 0.42;
            out[r * GRID_SIZE + c] = clamp01(body * 0.82 + highlight);
          }
        }
        return out;
      },
    };
  }

  // --- 38. Spirograph Gear (Solar Tangerine — 5-Petal Hypotrochoid) ---
  if (variantId === 'spirograph-gear') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const samples = 26;
        const trailSpan = 2.6;
        const rot = t * 0.28;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        const scale = isRound ? 0.94 : 1.04;

        for (let s = 0; s <= samples; s++) {
          const frac = s / samples;
          const u = t * 2.2 - frac * trailSpan;
          // 5-petal hypotrochoid (R=5, r=2 => k = 3/2)
          const hx = (1.15 * Math.cos(u) + 1.45 * Math.cos(1.5 * u)) * scale;
          const hy = (1.15 * Math.sin(u) - 1.45 * Math.sin(1.5 * u)) * scale;

          const px = 3 + hx * cosR - hy * sinR;
          const py = 3 + hx * sinR + hy * cosR;

          const amp =
            frac < 0.14
              ? lerp(1.06, 0.9, frac / 0.14)
              : Math.pow(1 - (frac - 0.14) / 0.86, 1.6) * 0.86;
          const sigma = lerp(0.7, 0.48, frac);
          const twoSigSq = 2 * sigma * sigma;

          for (let r = 0; r < GRID_SIZE; r++) {
            const dy = r - py;
            if (dy * dy > 4.6) continue;
            for (let c = 0; c < GRID_SIZE; c++) {
              const dx = c - px;
              const d2 = dx * dx + dy * dy;
              if (d2 > 4.6) continue;
              const val = Math.exp(-d2 / twoSigSq) * amp;
              const idx = r * GRID_SIZE + c;
              if (val > out[idx]) out[idx] = val;
            }
          }
        }
        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 39. Quantum Barrier (Glacier Mint-Cyan — Tunneling Wave Packet) ---
  if (variantId === 'quantum-barrier') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const period = 2.8;
        const u = (t % period) / period;
        // Incident packet approaches center (u: 0 -> 0.45), then splits into reflected + tunneled
        const incX = lerp(-0.8, 3.0, clamp01(u / 0.45));
        const incFade = u < 0.48 ? smoothstep(0.0, 0.08, u) * (1 - smoothstep(0.4, 0.48, u)) : 0;

        const postU = clamp01((u - 0.42) / 0.58);
        const refX = lerp(3.0, -1.0, postU);
        const tunX = lerp(3.0, 7.2, postU);
        const postFade = u >= 0.42 ? smoothstep(0.0, 0.12, postU) * (1 - smoothstep(0.78, 1.0, postU)) : 0;
        const impactFlare = Math.exp(-Math.pow((u - 0.44) / 0.08, 2));

        for (let r = 0; r < GRID_SIZE; r++) {
          const yEnv = Math.exp(-Math.pow(r - 3, 2) / (2 * 1.45 * 1.45));
          for (let c = 0; c < GRID_SIZE; c++) {
            const carrier = 0.76 + 0.24 * Math.cos(c * 2.4 - t * 9.0);
            const incident =
              Math.exp(-Math.pow(c - incX, 2) / (2 * 0.72 * 0.72)) * incFade * yEnv * carrier;
            const reflected =
              Math.exp(-Math.pow(c - refX, 2) / (2 * 0.68 * 0.68)) * postFade * 0.68 * yEnv;
            const tunneled =
              Math.exp(-Math.pow(c - tunX, 2) / (2 * 0.78 * 0.78)) * postFade * 0.96 * yEnv * carrier;

            // Translucent central potential barrier wall at c = 3
            const barrier =
              Math.exp(-Math.pow(c - 3, 2) / (2 * 0.32 * 0.32)) *
              (0.22 + impactFlare * 0.72 * yEnv);

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(incident * 1.05, reflected, tunneled * 1.02, barrier)
            );
          }
        }
        return out;
      },
    };
  }

  // --- 40. Liquid Horizon (Oceanic Azure — Gyroscopic Sloshing Fluid Basin) ---
  if (variantId === 'liquid-horizon') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const tilt = Math.sin(t * 1.65) * 0.44 + Math.sin(t * 0.75) * 0.14;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const baseLevel = 0.18 * Math.sin(t * 2.2);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const rx = dx * cosT + dy * sinT;
            const ry = -dx * sinT + dy * cosT;

            const ripple =
              0.28 * Math.sin(rx * 1.65 + t * 3.8) +
              0.14 * Math.cos(rx * 2.4 - t * 2.7);
            const surfaceY = baseLevel + ripple;

            // Filled liquid depth beneath horizon + bright specular surface line
            const body = smoothstep(surfaceY - 0.45, surfaceY + 0.65, ry) * (0.48 + 0.34 * smoothstep(3.2, 0.0, ry));
            const crest = Math.exp(-Math.pow(ry - surfaceY, 2) / (2 * 0.44 * 0.44)) * 1.04;

            out[r * GRID_SIZE + c] = clamp01(Math.max(body, crest));
          }
        }
        return out;
      },
    };
  }

  // --- 41. Carrier Morse (Retro CRT Lime — Continuous Dit-Dah Stream) ---
  if (variantId === 'carrier-morse') {
    const out = new Float32Array(CELL_COUNT);
    // Repeating Morse rhythm [centerOffset, halfWidth] along a 16-unit loop
    const symbols = [
      [1.0, 0.42],
      [2.6, 0.42],
      [4.2, 0.42],
      [6.6, 1.05],
      [9.4, 1.05],
      [12.0, 0.42],
      [13.9, 0.95],
    ];
    const loopLen = 16.0;

    return {
      reset() {},
      sample(t) {
        const scroll = (t * 4.2) % loopLen;
        let gateSignal = 0;

        for (let c = 0; c < GRID_SIZE; c++) {
          const samplePos = (c + scroll) % loopLen;
          let symVal = 0;
          for (let s = 0; s < symbols.length; s++) {
            const [pos, halfW] = symbols[s];
            let d = Math.abs(samplePos - pos);
            if (d > loopLen * 0.5) d = loopLen - d;
            const pulse = smoothstep(halfW + 0.48, halfW - 0.15, d);
            if (pulse > symVal) symVal = pulse;
          }
          if (c === 3) gateSignal = symVal;

          for (let r = 0; r < GRID_SIZE; r++) {
            const eqDist = Math.abs(r - 3);
            const strip = Math.exp(-(eqDist * eqDist) / (2 * 0.62 * 0.62)) * symVal;
            // Subtle optical carrier wave echoing above/below active pulses
            const echo =
              Math.exp(-(eqDist * eqDist) / (2 * 1.65 * 1.65)) *
              symVal *
              0.24;
            out[r * GRID_SIZE + c] = clamp01(Math.max(strip * 1.04, echo));
          }
        }

        // Central optical gate resonance when a dit/dah passes x = 3
        for (let r = 1; r <= 5; r++) {
          const idx = r * GRID_SIZE + 3;
          const gateHalo =
            Math.exp(-Math.pow(r - 3, 2) / (2 * 1.35 * 1.35)) * gateSignal * 0.62;
          out[idx] = clamp01(Math.max(out[idx], gateHalo));
        }
        return out;
      },
    };
  }

  // --- 42. Hex Wavefront (Royal Plum — 60° Stepped Hexagonal Plane Wave) ---
  if (variantId === 'hex-wavefront') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        // Every 1.35s, wavefront glides smoothly by 60° (PI/3)
        const stepPos = t / 1.35;
        const sector = Math.floor(stepPos);
        const frac = stepPos - sector;
        const angle = (sector + smoothstep(0.68, 1.0, frac)) * (Math.PI / 3);
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        const waveFront = lerp(-3.6, 3.6, frac);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const proj = (c - 3) * nx + (r - 3) * ny;
            const dFront = proj - waveFront;
            const primary = Math.exp(-(dFront * dFront) / (2 * 0.62 * 0.62)) * 1.06;
            // Secondary harmonic trailing crest
            const dTrail = proj - (waveFront - 2.35);
            const secondary = Math.exp(-(dTrail * dTrail) / (2 * 0.72 * 0.72)) * 0.45;
            out[r * GRID_SIZE + c] = clamp01(Math.max(primary, secondary));
          }
        }
        return out;
      },
    };
  }

  // --- 43. Elemental Flame (Inferno Blaze — Rising Organic Fire & Embers) ---
  if (variantId === 'elemental-flame') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        // Two detached embers drifting upward with warm lateral flutter
        const embers = [0, 1].map((e) => {
          const u = (t * 0.76 + e * 0.5) % 1;
          return {
            x: 3 + Math.sin(u * 6.4 + e * 3.1 + t * 2.1) * (0.95 + u * 0.85),
            y: lerp(5.3, -0.35, u),
            amp: Math.sin(u * Math.PI) * 0.94,
          };
        });

        for (let r = 0; r < GRID_SIZE; r++) {
          const ny = (6 - r) / 6; // 0 at base hearth -> 1 at flame tip
          const sway =
            Math.sin(t * 5.2 - ny * 3.4) * (0.28 + ny * 0.62) +
            Math.sin(t * 8.1 - ny * 5.1) * 0.2 * ny;
          const halfW =
            lerp(2.25, 0.36, Math.pow(ny, 0.85)) *
            (0.9 + 0.13 * Math.sin(t * 6.4 - ny * 2.2));
          const twoWSq = 2 * halfW * halfW;

          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - (3 + sway);
            const turb =
              0.78 + 0.22 * Math.sin(t * 7.4 - ny * 5.6 + (c - 3) * 0.95);
            const flameBody =
              Math.exp(-(dx * dx) / twoWSq) *
              smoothstep(1.06, 0.04, ny) *
              turb *
              1.12;
            // White-hot hearth core concentrated near base center
            const hearth =
              Math.exp(-((c - 3) ** 2 / 2.2 + (r - 5.4) ** 2 / 2.0)) *
              (0.88 + 0.14 * Math.sin(t * 9.2));

            let emberGlow = 0;
            for (let e = 0; e < embers.length; e++) {
              const em = embers[e];
              const d2 = (c - em.x) ** 2 + (r - em.y) ** 2;
              const val = Math.exp(-d2 / 0.42) * em.amp;
              if (val > emberGlow) emberGlow = val;
            }

            out[r * GRID_SIZE + c] = clamp01(Math.max(flameBody, hearth, emberGlow));
          }
        }
        return out;
      },
    };
  }

  // --- 44. Fluid Maelstrom (Abyssal Aqua — 3-Arm Whirlpool & Caustics) ---
  if (variantId === 'fluid-maelstrom') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const spin = t * 3.65;
        const pull = t * 2.3;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            const stream = Math.pow(
              0.5 + 0.5 * Math.cos(3 * ang + Math.log(d + 0.55) * 4.2 - spin),
              2.15
            );
            const caustic =
              Math.pow(
                0.5 + 0.5 * Math.sin(d * 2.55 + pull + Math.sin(ang * 2 - t * 1.8)),
                2.35
              ) * 0.52;
            const rimMask = smoothstep(0.18, 0.92, d) * smoothstep(3.85, 0.95, d);
            const eyeRim =
              Math.exp(-Math.pow(d - 1.08, 2) / (2 * 0.44 * 0.44)) *
              (0.62 + 0.38 * Math.cos(3 * ang - spin));

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(stream * rimMask * 1.06, caustic * rimMask, eyeRim)
            );
          }
        }
        return out;
      },
    };
  }

  // --- 45. Plasma Arc (High-Voltage Tesla — Branching Electric Bolts) ---
  if (variantId === 'plasma-arc') {
    const out = new Float32Array(CELL_COUNT);
    const arcs = [
      { period: 0.86, offset: 0.0, seed: 2.39996 },
      { period: 1.18, offset: 0.43, seed: 3.88322 },
    ];

    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const reach = isRound ? 2.95 : 3.25;
        const segments = 12;

        for (let a = 0; a < arcs.length; a++) {
          const arc = arcs[a];
          const phaseT = t + arc.offset;
          const strikeId = Math.floor(phaseT / arc.period);
          const u = (phaseT % arc.period) / arc.period;
          const env =
            smoothstep(0.0, 0.09, u) * Math.exp(-Math.max(0, u - 0.09) * 3.1);

          const ang = (strikeId * arc.seed + a * 1.7) % (Math.PI * 2);
          const dirX = Math.cos(ang);
          const dirY = Math.sin(ang);
          const perpX = -dirY;
          const perpY = dirX;

          for (let s = 0; s <= segments; s++) {
            const frac = s / segments;
            const jitter =
              Math.sin(frac * Math.PI) *
              Math.sin(frac * 9.5 + t * 24.0 + strikeId * 4.7) *
              0.72;
            const px = 3 + dirX * frac * reach + perpX * jitter;
            const py = 3 + dirY * frac * reach + perpY * jitter;
            const amp = env * lerp(1.12, 0.88, frac);

            for (let r = 0; r < GRID_SIZE; r++) {
              const dy = r - py;
              if (dy * dy > 3.2) continue;
              for (let c = 0; c < GRID_SIZE; c++) {
                const dx = c - px;
                const d2 = dx * dx + dy * dy;
                if (d2 > 3.2) continue;
                const val = Math.exp(-d2 / (2 * 0.43 * 0.43)) * amp;
                const idx = r * GRID_SIZE + c;
                if (val > out[idx]) out[idx] = val;
              }
            }
          }
        }

        // High-energy Tesla electrode core
        const hubPulse = 0.72 + 0.32 * Math.sin(t * 11.0);
        for (let r = 1; r <= 5; r++) {
          for (let c = 1; c <= 5; c++) {
            const d2 = (c - 3) ** 2 + (r - 3) ** 2;
            const hub = Math.exp(-d2 / (2 * 0.62 * 0.62)) * hubPulse;
            const idx = r * GRID_SIZE + c;
            out[idx] = clamp01(Math.max(out[idx], hub));
          }
        }
        return out;
      },
    };
  }

  // --- 46. Aero Cyclone (Zephyr Mist — Streamlines Coiling into Air Vortex) ---
  if (variantId === 'aero-cyclone') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const coil = 0.5 + 0.5 * Math.sin(t * 1.15);
        const ribbons = 3;
        const samples = 14;

        for (let k = 0; k < ribbons; k++) {
          const baseU = (t * 0.88 + k / ribbons) % 1;
          for (let s = 0; s < samples; s++) {
            const frac = s / (samples - 1);
            const u = baseU - frac * 0.34;
            const wrappedU = ((u % 1) + 1) % 1;

            // Open aerodynamic breeze streamline
            const gx = lerp(-0.6, 6.6, wrappedU);
            const gy =
              3 +
              (k - 1) * 1.38 +
              Math.sin(wrappedU * Math.PI * 2 + t * 2.5 + k * 1.3) * 0.72;

            // Coiled cyclone vortex streamline
            const theta =
              wrappedU * Math.PI * 3.4 + k * ((Math.PI * 2) / ribbons) + t * 3.4;
            const cr = lerp(2.75, 0.55, wrappedU);
            const cx = 3 + Math.cos(theta) * cr;
            const cy = 3 + Math.sin(theta) * cr;

            const px = lerp(gx, cx, coil);
            const py = lerp(gy, cy, coil);

            const edgeFade = Math.sin(wrappedU * Math.PI);
            const amp =
              (frac < 0.16
                ? lerp(1.06, 0.88, frac / 0.16)
                : Math.pow(1 - (frac - 0.16) / 0.84, 1.55) * 0.84) *
              (0.35 + 0.65 * edgeFade);
            const sigma = lerp(0.66, 0.46, frac);
            const twoSigSq = 2 * sigma * sigma;

            for (let r = 0; r < GRID_SIZE; r++) {
              const dy = r - py;
              if (dy * dy > 4.2) continue;
              for (let c = 0; c < GRID_SIZE; c++) {
                const dx = c - px;
                const d2 = dx * dx + dy * dy;
                if (d2 > 4.2) continue;
                const val = Math.exp(-d2 / twoSigSq) * amp;
                const idx = r * GRID_SIZE + c;
                if (val > out[idx]) out[idx] = val;
              }
            }
          }
        }
        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 47. Raindrop Caustics (Lagoon Teal — Multi-Point Fluid Ripples) ---
  if (variantId === 'raindrop-caustics') {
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
        for (let dIdx = 0; dIdx < drops.length; dIdx++) {
          const dr = drops[dIdx];
          const u = ((t + dr.offset) % dr.period) / dr.period;
          const ringR = u * 4.35;
          const ringFade = Math.sin(u * Math.PI) * (1 - u * 0.35);
          const splashEnv = Math.exp(-Math.pow((u - 0.07) / 0.06, 2));

          for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
              const dist = Math.hypot(c - dr.x, r - dr.y);
              const ripple =
                Math.exp(-Math.pow(dist - ringR, 2) / (2 * 0.44 * 0.44)) *
                ringFade *
                0.86;
              const splash =
                Math.exp(-(dist * dist) / (2 * 0.42 * 0.42)) * splashEnv * 1.05;
              const idx = r * GRID_SIZE + c;
              // Additive caustic interference where circular waves overlap
              out[idx] = clamp01(out[idx] + ripple + splash);
            }
          }
        }
        return out;
      },
    };
  }

  // --- 48. Tectonic Fissure (Volcanic Ochre — Magma Fault & Seismic Pulse) ---
  if (variantId === 'tectonic-fissure') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const rot = t * 0.36;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        const shockDist = (t * 2.15) % 3.5;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const lx = dx * cosR + dy * sinR;
            const ly = -dx * sinR + dy * cosR;

            const crackY =
              Math.sin(lx * 1.85 + Math.sin(t * 0.9) * 0.75) * 0.56 +
              Math.cos(lx * 3.15) * 0.22;
            const df = Math.abs(ly - crackY);
            const surge = 0.66 + 0.4 * Math.sin(lx * 1.45 - t * 4.2);

            const fissure =
              Math.exp(-(df * df) / (2 * 0.48 * 0.48)) * surge * 1.12;
            const shock =
              Math.exp(-Math.pow(df - shockDist, 2) / (2 * 0.45 * 0.45)) *
              (1 - shockDist / 3.5) *
              0.52;

            out[r * GRID_SIZE + c] = clamp01(Math.max(fissure, shock));
          }
        }
        return out;
      },
    };
  }

  // --- 49. Permafrost Bloom (Glacial Frost — 6-Fold Dendritic Crystal) ---
  if (variantId === 'permafrost-bloom') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const period = 3.8;
        const cycleIdx = Math.floor(t / period);
        const u = (t % period) / period;
        const reach = smoothstep(0.0, 0.48, u) * 3.15;
        const fade = 1 - smoothstep(0.76, 1.0, u);
        const rot = cycleIdx * (Math.PI / 6) + t * 0.18;
        const sector = Math.PI / 3;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx) - rot;
            const a = (((ang % sector) + sector) % sector) - sector * 0.5;

            const perp = d * Math.abs(Math.sin(a));
            const spoke =
              Math.exp(-(perp * perp) / (2 * 0.36 * 0.36)) *
              smoothstep(reach + 0.35, reach - 0.55, d);
            const branch =
              Math.exp(-Math.pow(Math.abs(a) - 0.34, 2) / 0.042) *
              Math.exp(-Math.pow(d - 1.95, 2) / 0.55) *
              smoothstep(1.25, 2.4, reach) *
              0.92;
            const nucleus =
              Math.exp(-(d * d) / (2 * 0.62 * 0.62)) * smoothstep(0.0, 0.14, u);
            const glint = 0.84 + 0.2 * Math.sin(t * 5.2 + d * 2.1);

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(spoke, branch, nucleus) * fade * glint * 1.08
            );
          }
        }
        return out;
      },
    };
  }

  // --- 50. Ferrofluid Spikes (Bismuth Chrome — Rotating Magnetic Spikes) ---
  if (variantId === 'ferrofluid-spikes') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const rot = t * 1.1;
        const fieldStrength = 0.5 + 0.5 * Math.sin(t * 2.4);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            const spikeWave = Math.pow(
              0.5 + 0.5 * Math.cos(6 * (ang - rot) + Math.sin(t * 1.8) * 0.5),
              2.6
            );
            const subWave = 0.65 + 0.35 * Math.cos(3 * (ang + rot * 0.6));
            const rBound =
              1.05 + spikeWave * subWave * (1.2 + fieldStrength * 1.05);

            const fluidBody = smoothstep(rBound + 0.52, rBound - 0.35, d);
            const tipShine =
              Math.exp(-Math.pow(d - rBound, 2) / (2 * 0.38 * 0.38)) *
              (0.55 + 0.55 * spikeWave);

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(fluidBody * 0.84, tipShine * 1.08)
            );
          }
        }
        return out;
      },
    };
  }

  // --- 51. Nebula Fluid (Nebula Rose-Gold — Domain-Warped Curl Advection) ---
  if (variantId === 'nebula-fluid') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const drift = Math.sin(t * 0.9);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const x = (c - 3) / 2.2;
            const y = (r - 3) / 2.2;

            // Two-pass curl-like domain warp for thick organic fluid swirls
            const wx = x + 0.65 * Math.sin(y * 1.8 + t * 1.35);
            const wy = y + 0.65 * Math.cos(x * 1.8 - t * 1.15);
            const fx = wx + 0.55 * Math.cos(wy * 2.1 - t * 1.65);
            const fy = wy - 0.55 * Math.sin(wx * 2.1 + t * 1.45);

            const cloud = 0.5 + 0.5 * Math.sin(fx * 2.1 + fy * 1.7 + drift);
            const filament =
              Math.pow(cloud, 1.45) * 0.82 +
              Math.pow(Math.max(0, Math.cos(fx * 1.5 - fy * 2.0)), 2.2) * 0.38;
            const env = smoothstep(3.9, 0.7, Math.hypot(c - 3, r - 3));

            out[r * GRID_SIZE + c] = clamp01(
              filament * (0.42 + 0.68 * env) * 1.06
            );
          }
        }
        return out;
      },
    };
  }

  // --- 52. Aether Void (Void Chromatic — Event Horizon & Photon Ring) ---
  if (variantId === 'aether-void') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const spin = t * 3.4;
        const flareAng = t * 1.45;
        const flarePulse = Math.pow(0.5 + 0.5 * Math.sin(t * 2.9), 4.0);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            // Pitch-black gravitational singularity core
            const voidMask = smoothstep(0.65, 1.38, d);
            const ringR =
              2.02 +
              0.18 * Math.sin(2 * ang - spin) +
              0.1 * Math.cos(3 * ang + spin * 0.7);
            const beaming =
              0.58 + 0.48 * (0.5 + 0.5 * Math.cos(ang - flareAng));

            const ring =
              Math.exp(-Math.pow(d - ringR, 2) / (2 * 0.48 * 0.48)) *
              beaming *
              1.12;
            const dAng = angleDiff(ang, flareAng + 0.6);
            const flare =
              Math.exp(-(dAng * dAng) / (2 * 0.35 * 0.35)) *
              smoothstep(1.3, 2.5, d) *
              smoothstep(3.6, 2.3, d) *
              flarePulse *
              0.95;

            out[r * GRID_SIZE + c] = clamp01(Math.max(ring, flare) * voidMask);
          }
        }
        return out;
      },
    };
  }

  // --- 53. Cymatics Chladni (Sandstone Resonance — Acoustic Nodal Lines) ---
  if (variantId === 'cymatics-chladni') {
    const out = new Float32Array(CELL_COUNT);
    // [n, m, sign] resonant harmonic modes on a square/circular plate
    const modes = [
      [1, 2, -1],
      [2, 3, -1],
      [1, 3, 1],
      [2, 2, 1],
    ];
    const evalMode = (nx, ny, mode) => {
      const [n, m, sign] = mode;
      return (
        Math.cos(n * Math.PI * nx * 0.86) * Math.cos(m * Math.PI * ny * 0.86) +
        sign *
          Math.cos(m * Math.PI * nx * 0.86) *
          Math.cos(n * Math.PI * ny * 0.86)
      );
    };

    return {
      reset() {},
      sample(t) {
        const stagePos = (t * 0.42) % modes.length;
        const i0 = Math.floor(stagePos);
        const i1 = (i0 + 1) % modes.length;
        const frac = stagePos - i0;
        const blend = smoothstep(0.28, 0.86, frac);
        // Acoustic micro-vibration peak while shifting resonant frequency
        const jitterAmp = Math.sin(blend * Math.PI) * 0.14;
        const rot = t * 0.18;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = (c - 3) / 3;
            const dy = (r - 3) / 3;
            const nx = dx * cosR - dy * sinR;
            const ny = dx * sinR + dy * cosR;

            const v0 = evalMode(nx, ny, modes[i0]);
            const v1 = evalMode(nx, ny, modes[i1]);
            const field = lerp(v0, v1, blend);

            // Sand collects densely along nodal lines where |field| ≈ 0
            const nodal = Math.exp(-(field * field) / (2 * 0.27 * 0.27));
            const grain =
              0.88 +
              0.14 * Math.sin(t * 16.0 + c * 2.1 + r * 3.3) * (0.3 + jitterAmp * 5);
            const plateEnv = smoothstep(1.38, 0.25, Math.hypot(dx, dy));

            out[r * GRID_SIZE + c] = clamp01(nodal * grain * (0.55 + 0.55 * plateEnv));
          }
        }
        return out;
      },
    };
  }

  // --- 54. Deep-Sea Jellyfish (Abyssal Biolume — Bell Pulse & Tentacles) ---
  if (variantId === 'deep-sea-jellyfish') {
    const out = new Float32Array(CELL_COUNT);
    const tentacleBases = [-1.1, 0.0, 1.1];

    return {
      reset() {},
      sample(t) {
        const phase = t * 2.15;
        // Asymmetric biological stroke: crisp propulsion contraction, soft glide
        const stroke = 0.5 + 0.5 * Math.sin(phase - 0.32 * Math.sin(phase));
        const bobY = 2.25 + Math.sin(phase - 0.7) * 0.45;
        const bellW = lerp(2.38, 1.52, stroke);
        const bellH = lerp(1.22, 1.65, stroke);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - bobY;

            // Upper dome bell (elliptical shell with glowing bioluminescent margin)
            let bell = 0;
            if (dy <= 0.65) {
              const ellD = Math.hypot(dx / bellW, (dy - 0.25) / bellH);
              const rim = Math.exp(-Math.pow(ellD - 0.92, 2) / (2 * 0.24 * 0.24));
              const fill = smoothstep(1.02, 0.25, ellD) * (0.48 + 0.34 * stroke);
              const skirtFade = smoothstep(0.68, 0.1, dy);
              bell = Math.max(rim * 1.06, fill) * skirtFade;
            }

            // 3 sinuous bioluminescent tentacles trailing downward
            let tentacles = 0;
            if (dy > -0.1) {
              const down = dy + 0.1;
              const vEnv = smoothstep(0.0, 0.55, down) * smoothstep(4.2, 0.6, down);
              for (let k = 0; k < tentacleBases.length; k++) {
                const anchorX =
                  3 +
                  tentacleBases[k] * lerp(1.08, 0.72, stroke) +
                  Math.sin(down * 1.35 - t * 3.6 + k * 1.45) * (0.28 + down * 0.14);
                const tx = c - anchorX;
                const strand =
                  Math.exp(-(tx * tx) / (2 * 0.42 * 0.42)) *
                  vEnv *
                  (0.76 + 0.26 * Math.sin(down * 2.2 - t * 5.2 + k));
                if (strand > tentacles) tentacles = strand;
              }
            }

            out[r * GRID_SIZE + c] = clamp01(Math.max(bell, tentacles));
          }
        }
        return out;
      },
    };
  }

  // --- 55. Taiji Dual Flow (Celadon Ivory — Rotating Yin-Yang Flow) ---
  if (variantId === 'taiji-dual-flow') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const rot = t * 1.25;
        const cosR = Math.cos(-rot);
        const sinR = Math.sin(-rot);
        const seedPulse = 0.5 + 0.5 * Math.sin(t * 2.5);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);

            const rx = dx * cosR - dy * sinR;
            const ry = dx * sinR + dy * cosR;

            // Smooth S-curve separating Yang (luminous) and Yin (deep) currents
            const clampedY = Math.max(-2.6, Math.min(2.6, ry));
            const sCurveX = Math.sin((clampedY / 2.6) * Math.PI) * 1.18;
            const yangField = smoothstep(-0.62, 0.62, rx - sCurveX);

            const discMask = smoothstep(3.25, 2.25, d);
            let val = yangField * discMask * 0.9;

            // Dark Yin eye embedded inside the bright Yang lobe (0, -1.25)
            const dYangEye = Math.hypot(rx - 0.12, ry + 1.25);
            const darkCarve = smoothstep(0.42, 0.98, dYangEye);
            val *= lerp(0.18, 1.0, darkCarve);

            // Bright Yang seed embedded inside the dark Yin lobe (0, +1.25)
            const dYinEye = Math.hypot(rx + 0.12, ry - 1.25);
            const brightSeed =
              Math.exp(-(dYinEye * dYinEye) / (2 * 0.52 * 0.52)) *
              (0.82 + 0.24 * seedPulse);

            // Delicate outer harmony ring
            const rim =
              Math.exp(-Math.pow(d - 2.65, 2) / (2 * 0.42 * 0.42)) * 0.26;

            out[r * GRID_SIZE + c] = clamp01(Math.max(val, brightSeed, rim));
          }
        }
        return out;
      },
    };
  }

  // --- 56. Origami Fold (Sakura Coral — Perspective Paper Fold & Crease) ---
  if (variantId === 'origami-fold') {
    const out = new Float32Array(CELL_COUNT);
    return {
      reset() {},
      sample(t) {
        const period = 2.55;
        const cycleIdx = Math.floor(t / period);
        const u = (t % period) / period;
        // Cycle crease orientation cleanly across 0°, 45°, 90°, 135°
        const creaseAng = (cycleIdx % 4) * (Math.PI / 4);
        const cosA = Math.cos(creaseAng);
        const sinA = Math.sin(creaseAng);

        // Smooth 0 -> PI perspective flap fold angle
        const foldAngle = smoothstep(0.12, 0.88, u) * Math.PI;
        const flapScale = Math.cos(foldAngle); // +1 -> 0 (vertical) -> -1
        const flapLift = Math.sin(foldAngle); // peaks at 90° fold apex
        const maxExtent = isRound ? 2.65 : 2.9;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const along = dx * cosA + dy * sinA;
            const across = -dx * sinA + dy * cosA;
            const sheetMask = smoothstep(maxExtent + 0.5, maxExtent - 0.35, Math.abs(along));

            // Stationary base paper half (across <= 0)
            const baseHalf =
              across <= 0.25
                ? smoothstep(-maxExtent - 0.4, -maxExtent + 0.4, across) *
                  smoothstep(0.35, -0.25, across) *
                  0.46
                : 0;

            // Folding dynamic flap sweeping smoothly from +maxExtent to -maxExtent
            const flapTip = flapScale * maxExtent;
            const minV = Math.min(0, flapTip);
            const maxV = Math.max(0, flapTip);
            const inFlap =
              smoothstep(minV - 0.42, minV + 0.22, across) *
              smoothstep(maxV + 0.42, maxV - 0.22, across);
            const flapBright = inFlap * (0.68 + 0.38 * flapLift);

            // Razor-bright crease gleam right along across = 0
            const crease =
              Math.exp(-(across * across) / (2 * 0.38 * 0.38)) *
              (0.52 + 0.56 * flapLift);

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(baseHalf, flapBright, crease) * sheetMask
            );
          }
        }
        return out;
      },
    };
  }

  // --- 57. Astrolabe Orrery (Celestial Brass — 3-Body Keplerian Orbits) ---
  if (variantId === 'astrolabe-orrery') {
    const out = new Float32Array(CELL_COUNT);
    const planets = [
      { r: 1.18, omega: 3.15, phase: 0.2, sigma: 0.48 },
      { r: 1.98, omega: 1.75, phase: 2.1, sigma: 0.54 },
      { r: 2.72, omega: 0.92, phase: 4.3, sigma: 0.58 },
    ];

    return {
      reset() {},
      sample(t) {
        out.fill(0);
        const angles = planets.map((p) => t * p.omega + p.phase);
        // Syzygy alignment resonance when all 3 planets near the same radial axis
        const align12 = Math.pow(0.5 + 0.5 * Math.cos(angles[0] - angles[1]), 3.0);
        const align23 = Math.pow(0.5 + 0.5 * Math.cos(angles[1] - angles[2]), 3.0);
        const syzygy = align12 * align23;
        const alignAng = angles[1];

        // Faint astrolabe orbit rings + central star + alignment ray
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            const star =
              Math.exp(-(d * d) / (2 * 0.55 * 0.55)) * (0.64 + syzygy * 0.44);
            const midTrack =
              Math.exp(-Math.pow(d - 1.98, 2) / (2 * 0.34 * 0.34)) * 0.14;
            const outerTrack =
              Math.exp(-Math.pow(d - 2.72, 2) / (2 * 0.34 * 0.34)) * 0.12;
            const dRay = angleDiff(ang, alignAng);
            const ray =
              Math.exp(-(dRay * dRay) / (2 * 0.28 * 0.28)) *
              smoothstep(3.2, 0.3, d) *
              syzygy *
              0.72;

            out[r * GRID_SIZE + c] = clamp01(Math.max(star, midTrack, outerTrack, ray));
          }
        }

        // Paint each planet with a silky orbital wake
        const wakeSamples = 6;
        for (let pIdx = 0; pIdx < planets.length; pIdx++) {
          const pl = planets[pIdx];
          const baseAng = angles[pIdx];
          for (let s = 0; s < wakeSamples; s++) {
            const frac = s / (wakeSamples - 1);
            const a = baseAng - frac * 0.65;
            const px = 3 + Math.cos(a) * pl.r;
            const py = 3 + Math.sin(a) * pl.r;
            const amp = (1 - frac * 0.78) * (1.02 + syzygy * 0.1);
            const sig = lerp(pl.sigma, pl.sigma * 0.72, frac);
            const twoSigSq = 2 * sig * sig;

            for (let r = 0; r < GRID_SIZE; r++) {
              const dy = r - py;
              if (dy * dy > 3.8) continue;
              for (let c = 0; c < GRID_SIZE; c++) {
                const dx = c - px;
                const d2 = dx * dx + dy * dy;
                if (d2 > 3.8) continue;
                const val = Math.exp(-d2 / twoSigSq) * amp;
                const idx = r * GRID_SIZE + c;
                if (val > out[idx]) out[idx] = val;
              }
            }
          }
        }

        for (let i = 0; i < CELL_COUNT; i++) out[i] = clamp01(out[i]);
        return out;
      },
    };
  }

  // --- 58. Kaleidoscope Opal (Iridescent Opal — 8-Fold Mirror Symmetry) ---
  if (variantId === 'kaleidoscope-opal') {
    const out = new Float32Array(CELL_COUNT);
    const sector = Math.PI / 4; // 8-fold radial reflection

    return {
      reset() {},
      sample(t) {
        const driftRot = t * 0.34;
        // Two virtual gem shards drifting inside the fundamental mirror wedge
        const g1x = 1.65 + 0.85 * Math.cos(t * 1.45);
        const g1y = 0.55 + 0.48 * Math.sin(t * 1.95);
        const g2x = 1.15 + 0.95 * Math.sin(t * 1.15 + 1.2);
        const g2y = 0.35 + 0.42 * Math.cos(t * 1.65 + 0.6);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx) - driftRot;

            // Mirror-fold polar angle into [0, sector/2]
            const modA = ((ang % sector) + sector) % sector;
            const foldedA = Math.abs(modA - sector * 0.5);

            const fx = d * Math.cos(foldedA);
            const fy = d * Math.sin(foldedA);

            const d1 = (fx - g1x) ** 2 + (fy - g1y) ** 2;
            const d2 = (fx - g2x) ** 2 + (fy - g2y) ** 2;
            const shard1 = Math.exp(-d1 / (2 * 0.62 * 0.62)) * 1.06;
            const shard2 = Math.exp(-d2 / (2 * 0.56 * 0.56)) * 0.88;
            const facet =
              Math.pow(0.5 + 0.5 * Math.cos(d * 2.1 - t * 2.6 + foldedA * 4.0), 2.8) *
              0.38;

            out[r * GRID_SIZE + c] = clamp01(Math.max(shard1, shard2, facet));
          }
        }
        return out;
      },
    };
  }

  // --- 59. Lava Lamp (Sunset Vermilion — Viscous Thermal Wax Buoyancy) ---
  if (variantId === 'lava-lamp') {
    const out = new Float32Array(CELL_COUNT);
    const blobs = [
      { fy: 0.62, py: 0.0, fx: 0.41, px: 0.3, ampX: 0.88, mass: 1.15 },
      { fy: 0.49, py: 2.2, fx: 0.33, px: 1.9, ampX: 1.05, mass: 1.05 },
      { fy: 0.74, py: 4.3, fx: 0.52, px: 3.7, ampX: 0.76, mass: 0.92 },
    ];

    return {
      reset() {},
      sample(t) {
        const coords = blobs.map((b) => ({
          x: 3 + Math.sin(t * b.fx + b.px) * b.ampX,
          y: 3.05 + Math.sin(t * b.fy + b.py) * 2.35,
          mass: b.mass,
        }));

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            let field = 0;
            for (let i = 0; i < coords.length; i++) {
              const bl = coords[i];
              const d2 = (c - bl.x) ** 2 + (r - bl.y) ** 2;
              field += bl.mass / (d2 + 0.56);
            }
            // Warm molten reservoir at bottom hearth + cool dome cap at top
            const dBase = ((c - 3) * 0.62) ** 2 + (r - 6.15) ** 2;
            const dTop = ((c - 3) * 0.78) ** 2 + (r + 0.25) ** 2;
            field += 0.95 / (dBase + 0.68) + 0.48 / (dTop + 0.85);

            // Thick glossy wax iso-surface with warm inner convection highlight
            const body = smoothstep(0.92, 1.72, field) * 0.82;
            const hotCore = smoothstep(1.62, 2.55, field) * 0.36;
            out[r * GRID_SIZE + c] = clamp01(body + hotCore);
          }
        }
        return out;
      },
    };
  }

  // --- 60. Laser Prism (Spectral Laser Mint — Dual-Ray Optical Refraction) ---
  if (variantId === 'laser-prism') {
    const out = new Float32Array(CELL_COUNT);
    const rayDist = (dx, dy, ang) => {
      const rx = Math.cos(ang);
      const ry = Math.sin(ang);
      const proj = dx * rx + dy * ry;
      if (proj < -0.15) return 99;
      return Math.abs(-dx * ry + dy * rx);
    };

    return {
      reset() {},
      sample(t) {
        const prismTilt = Math.sin(t * 1.25) * 0.52;
        const beamPulse = 0.86 + 0.18 * Math.sin(t * 5.4);
        const upperOutAng = -0.52 + prismTilt * 0.68;
        const lowerOutAng = 0.46 + prismTilt * 0.44;

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);

            // Crisp incident horizontal laser entering from left to prism core
            const incident =
              dx <= 0.15
                ? Math.exp(-(dy * dy) / (2 * 0.42 * 0.42)) *
                  smoothstep(0.25, -0.35, dx) *
                  beamPulse
                : 0;

            // Two refracted laser beams dispersing to the right
            const dUp = rayDist(dx, dy, upperOutAng);
            const dLow = rayDist(dx, dy, lowerOutAng);
            const ray1 = Math.exp(-(dUp * dUp) / (2 * 0.42 * 0.42)) * 1.04;
            const ray2 = Math.exp(-(dLow * dLow) / (2 * 0.44 * 0.44)) * 0.94;

            // Luminous rotating triangular prism jewel at center
            const ang = Math.atan2(dy, dx) - prismTilt * 0.85;
            const sector = (Math.PI * 2) / 3;
            const a = (((ang % sector) + sector) % sector) - sector * 0.5;
            const triR = (0.95 * Math.cos(sector * 0.5)) / Math.max(0.45, Math.cos(a));
            const prismEdge =
              Math.exp(-Math.pow(d - triR, 2) / (2 * 0.36 * 0.36)) * 0.78;
            const apexCore = Math.exp(-(d * d) / (2 * 0.52 * 0.52)) * 1.06;

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(incident, ray1, ray2, prismEdge, apexCore)
            );
          }
        }
        return out;
      },
    };
  }

  // --- 61. Chrono Escapement (Swiss Rose-Gold — Horological Micro-Tick) ---
  if (variantId === 'chrono-escapement') {
    const out = new Float32Array(CELL_COUNT);
    const cardinals = [
      [3, 0.35],
      [5.65, 3],
      [3, 5.65],
      [0.35, 3],
    ];

    return {
      reset() {},
      sample(t) {
        // 2 Hz mechanical escapement step with crisp micro-impulse overshoot
        const tickRate = 2.0;
        const rawStep = t * tickRate;
        const stepIdx = Math.floor(rawStep);
        const frac = rawStep - stepIdx;
        const impulse =
          smoothstep(0.0, 0.32, frac) +
          0.09 * Math.sin(frac * Math.PI * 2.2) * Math.exp(-frac * 5.2);
        const handAng = -Math.PI / 2 + ((stepIdx + impulse) * Math.PI * 2) / 12;
        const hx = Math.cos(handAng);
        const hy = Math.sin(handAng);

        // Counter-oscillating Swiss balance wheel pulse
        const balanceFlash = Math.exp(-Math.pow(frac / 0.18, 2));

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);

            // Precision watch hand extending from center to radius 2.75
            const proj = dx * hx + dy * hy;
            const perp = Math.abs(-dx * hy + dy * hx);
            const hand =
              proj >= -0.35 && proj <= 2.95
                ? Math.exp(-(perp * perp) / (2 * 0.4 * 0.4)) *
                  smoothstep(3.05, 2.35, proj) *
                  1.08
                : 0;

            // Delicate trailing phosphor sweep behind the hand
            const ang = Math.atan2(dy, dx);
            let lag = (handAng - ang) % (Math.PI * 2);
            if (lag < 0) lag += Math.PI * 2;
            const wake =
              Math.exp(-lag * 3.8) *
              smoothstep(0.4, 1.3, d) *
              smoothstep(3.1, 2.1, d) *
              0.42;

            // Subtle cardinal hour pips (12, 3, 6, 9)
            let marker = 0;
            for (let m = 0; m < cardinals.length; m++) {
              const md2 = (c - cardinals[m][0]) ** 2 + (r - cardinals[m][1]) ** 2;
              const pip = Math.exp(-md2 / (2 * 0.42 * 0.42)) * 0.4;
              if (pip > marker) marker = pip;
            }

            // Jewel pivot & balance wheel resonance ring
            const jewel =
              Math.exp(-(d * d) / (2 * 0.54 * 0.54)) * (0.72 + balanceFlash * 0.36);
            const balanceRing =
              Math.exp(-Math.pow(d - 1.32, 2) / (2 * 0.34 * 0.34)) *
              (0.16 + balanceFlash * 0.24);

            out[r * GRID_SIZE + c] = clamp01(
              Math.max(hand, wake, marker, jewel, balanceRing)
            );
          }
        }
        return out;
      },
    };
  }

  // --- 62. Mycelium Network (Bioluminescent Moss — Organic Hyphae & Spores) ---
  {
    const out = new Float32Array(CELL_COUNT);
    const branchOffsets = [0.0, 1.24, 2.52, 3.81, 5.04];

    return {
      reset() {},
      sample(t) {
        const period = 4.6;
        const cycleIdx = Math.floor(t / period);
        const u = (t % period) / period;
        const reach =
          smoothstep(0.0, 0.42, u) * (1 - smoothstep(0.82, 1.0, u)) * 3.15;
        const baseRot = cycleIdx * 0.65 + t * 0.1;
        // Outward nutrient wave traveling from spore hub to hyphae tips
        const pulseR1 = ((t * 1.35) % 3.4);
        const pulseR2 = ((t * 1.35 + 1.7) % 3.4);

        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            const dx = c - 3;
            const dy = r - 3;
            const d = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx);

            let bestBranch = 0;
            for (let b = 0; b < branchOffsets.length; b++) {
              // Organic gently curving root angle
              const curveAng =
                baseRot +
                branchOffsets[b] +
                Math.sin(d * 1.15 + b * 1.9) * 0.24;
              const dAng = angleDiff(ang, curveAng);
              const arcDist = d * dAng;
              const mainHypha = Math.exp(-(arcDist * arcDist) / (2 * 0.38 * 0.38));

              // Secondary fork branch emerging outward beyond radius 1.4
              const forkAng = curveAng + (b % 2 === 0 ? 0.38 : -0.38);
              const dFork = angleDiff(ang, forkAng);
              const forkArc = d * dFork;
              const twig =
                d > 1.25
                  ? Math.exp(-(forkArc * forkArc) / (2 * 0.34 * 0.34)) *
                    smoothstep(1.2, 1.75, d) *
                    0.82
                  : 0;

              const hypha = Math.max(mainHypha, twig);
              if (hypha > bestBranch) bestBranch = hypha;
            }

            const growMask = smoothstep(reach + 0.42, reach - 0.55, d);
            const nutrient =
              Math.exp(-Math.pow(d - pulseR1, 2) / (2 * 0.48 * 0.48)) * 0.55 +
              Math.exp(-Math.pow(d - pulseR2, 2) / (2 * 0.48 * 0.48)) * 0.45;
            const network = bestBranch * growMask * (0.52 + nutrient * 0.72);

            const sporeHub =
              Math.exp(-(d * d) / (2 * 0.62 * 0.62)) *
              (0.68 + 0.28 * Math.sin(t * 2.8));

            out[r * GRID_SIZE + c] = clamp01(Math.max(network, sporeHub));
          }
        }
        return out;
      },
    };
  }
}

/**
 * ============================================================================
 * 4. ZERO-RERENDER 60FPS ANIMATION CLOCK BUS (CONTEXT)
 * ============================================================================
 * Runs a single native-refresh requestAnimationFrame loop and dispatches
 * updates directly to subscribed Molecules without triggering React re-renders.
 */

const AnimationClockContext = createContext(null);

function AnimationClockProvider({
  children,
  isPlaying,
  speed,
  matrixShape,
  resetToken,
}) {
  const subscribersRef = useRef(new Set());
  const simTimeRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const rafRef = useRef(null);
  const lastNowRef = useRef(null);

  isPlayingRef.current = isPlaying;
  speedRef.current = speed;

  // Reset simulation clock & notify all engines cleanly
  useEffect(() => {
    simTimeRef.current = 0;
    subscribersRef.current.forEach((cb) => cb(0, 0.016, true));
  }, [resetToken]);

  // Single native 60fps/120fps RAF loop
  useEffect(() => {
    const tick = (now) => {
      if (lastNowRef.current === null) {
        lastNowRef.current = now;
      }
      const rawDt = Math.min(0.05, (now - lastNowRef.current) / 1000);
      lastNowRef.current = now;

      if (isPlayingRef.current && rawDt > 0) {
        const dt = rawDt * speedRef.current;
        simTimeRef.current += dt;
        const t = simTimeRef.current;
        subscribersRef.current.forEach((cb) => cb(t, dt, false));
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const subscribe = useCallback((cb) => {
    subscribersRef.current.add(cb);
    return () => {
      subscribersRef.current.delete(cb);
    };
  }, []);

  const getTime = useCallback(() => simTimeRef.current, []);

  const value = useMemo(
    () => ({
      subscribe,
      getTime,
      isPlaying,
      speed,
      matrixShape,
    }),
    [subscribe, getTime, isPlaying, speed, matrixShape]
  );

  return (
    <AnimationClockContext.Provider value={value}>
      {children}
    </AnimationClockContext.Provider>
  );
}

/**
 * ============================================================================
 * 5. ATOMS (Smallest Indivisible UI Building Blocks)
 * ============================================================================
 */

/**
 * ATOM: LedPixelAtom
 * Individual circular micro-LED diode exposing a direct DOM ref for
 * 60fps unquantized luminance painting with zero React reconciliation overhead.
 */
const LedPixelAtom = React.memo(
  forwardRef(function LedPixelAtom({ dotSize, offRgb }, ref) {
    return (
      <span
        ref={ref}
        aria-hidden="true"
        className="block rounded-full will-change-[background-color,box-shadow]"
        style={{
          width: `${dotSize}px`,
          height: `${dotSize}px`,
          backgroundColor: `rgb(${offRgb[0]},${offRgb[1]},${offRgb[2]})`,
        }}
      />
    );
  })
);

/**
 * ATOM: ShimmerCharAtom
 * Individual glyph inside each granular status message exposing a ref for
 * silky 60fps wave luminance & staggered character enter/exit transitions.
 */
const ShimmerCharAtom = React.memo(
  forwardRef(function ShimmerCharAtom({ char }, ref) {
    return (
      <span
        ref={ref}
        className="inline-block will-change-[color,text-shadow,opacity,transform,filter]"
        style={{ color: 'rgb(136,136,140)', opacity: 0 }}
      >
        {char === ' ' ? '\u00A0' : char}
      </span>
    );
  })
);

/**
 * ATOM: DisplayHeadingAtom
 */
function DisplayHeadingAtom({ children }) {
  return (
    <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] leading-none text-[#EFEFF1] select-none">
      {children}
    </h1>
  );
}

/**
 * ATOM: MonoCaptionAtom
 */
function MonoCaptionAtom({ children, className = '' }) {
  return (
    <span
      className={`font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#5B5B61] select-none ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * ATOM: SurfaceBaseAtom
 * Sculpted pure-black horizontal pill hardware surface matching the 1:1
 * obsidian capsule aesthetic.
 */
function SurfaceBaseAtom({
  children,
  onClick,
  size = 'md',
  accentHex = '#FFFFFF',
  ariaLabel,
}) {
  const isMacro = size === 'macro';

  const layoutClasses = isMacro
    ? 'min-w-[290px] sm:min-w-[390px] px-7 py-5 sm:px-9 sm:py-6 flex-row items-center gap-6 sm:gap-8 cursor-default'
    : 'w-full min-w-0 pl-2.5 pr-3.5 py-2.5 lg:pl-3.5 lg:pr-5 lg:py-3 flex-row items-center gap-2.5 lg:gap-3.5 cursor-pointer hover:scale-[1.015] active:scale-[0.99]';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`group relative flex rounded-full text-left transition-transform duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-white/25 ${layoutClasses}`}
      style={{
        background: 'linear-gradient(180deg, #09090B 0%, #030304 100%)',
        boxShadow: isMacro
          ? '0 36px 80px -14px rgba(0, 0, 0, 0.9), 0 10px 28px rgba(0, 0, 0, 0.65), inset 0 1.5px 0 rgba(255, 255, 255, 0.1), inset 0 -2px 6px rgba(0, 0, 0, 0.9)'
          : '0 20px 42px -12px rgba(0, 0, 0, 0.84), 0 6px 14px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.08), inset 0 -1px 0 rgba(0, 0, 0, 0.85)',
        border: '1px solid rgba(255, 255, 255, 0.055)',
      }}
    >
      {/* Subtle accent-tinted ambient rim glow on hover */}
      {!isMacro && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            boxShadow: `inset 0 0 22px ${accentHex}18, 0 0 26px ${accentHex}12`,
            border: `1px solid ${accentHex}34`,
          }}
        />
      )}

      {children}
    </button>
  );
}

/**
 * ============================================================================
 * 6. MOLECULES (Composed Functional Component Groups)
 * ============================================================================
 */

/**
 * MOLECULE: DotMatrixMolecule
 * Composes LedPixelAtom diodes inside a circular optical lens wrapper (default,
 * 37-LED circular footprint) or square 49-LED footprint, updated at 60fps+.
 */
function DotMatrixMolecule({
  variantId,
  paletteKey,
  dotSize = 4.6,
  gap = 2.6,
  bloomScale = 1,
}) {
  const { subscribe, getTime, matrixShape } = useContext(AnimationClockContext);
  const isRound = matrixShape === 'round';
  const palette = LED_PALETTES[paletteKey] || LED_PALETTES.coral;

  const pixelRefs = useRef(new Array(CELL_COUNT));
  const prevValuesRef = useRef(new Float32Array(CELL_COUNT).fill(-1));
  const engineRef = useRef(null);

  useEffect(() => {
    engineRef.current = createMatrixEngine(variantId, matrixShape);
    prevValuesRef.current.fill(-1);

    const paintFrame = (t, dt, isReset) => {
      if (!engineRef.current) return;
      if (isReset) {
        engineRef.current.reset();
        prevValuesRef.current.fill(-1);
      }

      const intensities = engineRef.current.sample(t, dt);
      const prev = prevValuesRef.current;
      const nodes = pixelRefs.current;

      for (let i = 0; i < CELL_COUNT; i++) {
        // Mask out the 12 corner diodes when using the circular pixel wrapper
        if (isRound && !ROUND_MASK[i]) continue;

        const val = intensities[i];
        if (Math.abs(val - prev[i]) > 0.002) {
          prev[i] = val;
          const el = nodes[i];
          if (el) {
            paintLedElement(el, val, palette, bloomScale);
          }
        }
      }
    };

    // Paint immediate initial frame on mount
    paintFrame(getTime(), 0.016, false);

    return subscribe(paintFrame);
  }, [variantId, matrixShape, isRound, palette, bloomScale, subscribe, getTime]);

  const wrapperPad = dotSize > 7 ? (isRound ? 18 : 12) : isRound ? 7.5 : 5.5;

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 transition-[border-radius,padding] duration-300 ${
        isRound ? 'rounded-full' : 'rounded-2xl'
      }`}
      style={{
        padding: `${wrapperPad}px`,
        background: isRound
          ? 'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.035) 0%, rgba(0,0,0,0.68) 70%, rgba(0,0,0,0.92) 100%)'
          : 'linear-gradient(180deg, rgba(255,255,255,0.025) 0%, rgba(0,0,0,0.65) 100%)',
        boxShadow: isRound
          ? 'inset 0 2px 9px rgba(0, 0, 0, 0.92), inset 0 -1px 0 rgba(255, 255, 255, 0.075), 0 0 0 1px rgba(255, 255, 255, 0.04)'
          : 'inset 0 2px 8px rgba(0, 0, 0, 0.85), inset 0 -1px 0 rgba(255, 255, 255, 0.05)',
      }}
      role="img"
      aria-label={`${variantId} ${isRound ? 'circular 37-LED' : 'square 49-LED'} animated matrix`}
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${GRID_SIZE}, ${dotSize}px)`,
          gridTemplateRows: `repeat(${GRID_SIZE}, ${dotSize}px)`,
          gap: `${gap}px`,
        }}
      >
        {Array.from({ length: CELL_COUNT }, (_, idx) => {
          if (isRound && !ROUND_MASK[idx]) {
            return (
              <span
                key={idx}
                aria-hidden="true"
                className="block pointer-events-none opacity-0"
                style={{ width: `${dotSize}px`, height: `${dotSize}px` }}
              />
            );
          }

          return (
            <LedPixelAtom
              key={idx}
              ref={(el) => {
                pixelRefs.current[idx] = el;
              }}
              dotSize={dotSize}
              offRgb={palette.offRgb}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * MOLECULE: ShimmerLabelMolecule
 * Cycles parallel staggered granular AI status messages (e.g. "Triangulating",
 * "Synthesizing", "Calibrating") with per-character staggered enter/exit
 * kinematics and a continuous 60fps luminance shimmer wave.
 */
function ShimmerLabelMolecule({
  messages = ['Thinking'],
  paletteKey,
  period = 2.6,
  phaseOffset = 0,
  messageCycle = 4.0,
  messagePhaseOffset = 0,
  size = 'md',
}) {
  const { subscribe, getTime } = useContext(AnimationClockContext);
  const palette = LED_PALETTES[paletteKey] || LED_PALETTES.coral;

  const computeMsgIndex = useCallback(
    (t) => {
      if (!messages || messages.length <= 1) return 0;
      const totalCycles = Math.floor(t / messageCycle + messagePhaseOffset);
      return ((totalCycles % messages.length) + messages.length) % messages.length;
    },
    [messages, messageCycle, messagePhaseOffset]
  );

  const [activeIdx, setActiveIdx] = useState(() => computeMsgIndex(getTime()));
  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;

  const currentText = messages[activeIdx] || 'Thinking';
  const chars = useMemo(() => currentText.split(''), [currentText]);
  const charRefs = useRef([]);

  useEffect(() => {
    charRefs.current = charRefs.current.slice(0, chars.length);
  }, [chars.length]);

  useEffect(() => {
    const totalSpan = chars.length + 8;
    const waveWidth = 1.75;
    const isMulti = messages.length > 1;

    const paintWave = (t) => {
      if (isMulti) {
        const nextIdx = computeMsgIndex(t);
        if (nextIdx !== activeIdxRef.current) {
          activeIdxRef.current = nextIdx;
          setActiveIdx(nextIdx);
          return;
        }
      }

      // Normalized progress within the current granular message slot [0..1)
      const slotProgress = isMulti
        ? (((t / messageCycle + messagePhaseOffset) % 1) + 1) % 1
        : 0.5;

      // Continuous luminance shimmer sweep
      const shimmerCycle = (((t / period + phaseOffset) % 1) + 1) % 1;
      const waveCenter = -3.5 + shimmerCycle * totalSpan;
      const nodes = charRefs.current;
      const maxCharStep = Math.max(1, chars.length - 1);

      for (let i = 0; i < chars.length; i++) {
        const el = nodes[i];
        if (!el) continue;

        let reveal = 1;
        let yOffset = 0;
        let blurPx = 0;

        if (isMulti) {
          const charNorm = i / maxCharStep;
          // Staggered enter envelope (first ~24% of cycle)
          const enterStart = charNorm * 0.11;
          const enterEnd = enterStart + 0.11;
          // Staggered exit envelope (last ~20% of cycle)
          const exitStart = 0.8 + charNorm * 0.095;
          const exitEnd = exitStart + 0.095;

          if (slotProgress < enterEnd) {
            const p = smoothstep(enterStart, enterEnd, slotProgress);
            reveal = p;
            yOffset = (1 - p) * 5.2;
            blurPx = (1 - p) * 2.6;
          } else if (slotProgress > exitStart) {
            const p = smoothstep(exitStart, exitEnd, slotProgress);
            reveal = 1 - p;
            yOffset = -p * 4.4;
            blurPx = p * 2.2;
          }
        }

        const dist = i - waveCenter;
        const glow = Math.exp(-(dist * dist) / (2 * waveWidth * waveWidth));
        paintCharElement(el, glow, palette.textAccent, reveal, yOffset, blurPx);
      }
    };

    paintWave(getTime());
    return subscribe(paintWave);
  }, [
    chars,
    messages.length,
    messageCycle,
    messagePhaseOffset,
    computeMsgIndex,
    palette.textAccent,
    period,
    phaseOffset,
    subscribe,
    getTime,
  ]);

  const isMacro = size === 'macro';

  const textSizeClass = isMacro
    ? 'text-[30px] sm:text-[38px]'
    : 'text-[15px] md:text-[13.5px] lg:text-[15px] xl:text-[17px]';

  return (
    <div
      className={`relative min-w-0 font-normal tracking-[-0.015em] select-none leading-none whitespace-nowrap ${textSizeClass}`}
      style={{
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif',
      }}
      aria-live="off"
    >
      {chars.map((char, idx) => (
        <ShimmerCharAtom
          key={`${activeIdx}-${idx}`}
          ref={(el) => {
            charRefs.current[idx] = el;
          }}
          char={char}
        />
      ))}
    </div>
  );
}

/**
 * MOLECULE: ThinkingIndicatorMolecule
 * The drop-in reusable Thinking pill combining SurfaceBaseAtom +
 * circular/square DotMatrixMolecule + parallel staggering ShimmerLabelMolecule.
 */
function ThinkingIndicatorMolecule({
  variant,
  size = 'md',
  onSelect,
}) {
  const isMacro = size === 'macro';
  const palette = LED_PALETTES[variant.paletteKey] || LED_PALETTES.coral;

  const dotSize = isMacro ? 8.6 : 4.0;
  const gap = isMacro ? 4.6 : 2.2;
  const bloomScale = isMacro ? 1.7 : 1;

  return (
    <SurfaceBaseAtom
      size={size}
      accentHex={palette.hex}
      onClick={onSelect ? () => onSelect(variant) : undefined}
      ariaLabel={`Inspect ${variant.name} indicator`}
    >
      <DotMatrixMolecule
        variantId={variant.id}
        paletteKey={variant.paletteKey}
        dotSize={dotSize}
        gap={gap}
        bloomScale={bloomScale}
      />
      <ShimmerLabelMolecule
        messages={variant.messages}
        paletteKey={variant.paletteKey}
        period={variant.shimmerPeriod}
        phaseOffset={variant.shimmerPhaseOffset}
        messageCycle={variant.messageCycle}
        messagePhaseOffset={variant.messagePhaseOffset}
        size={size}
      />
    </SurfaceBaseAtom>
  );
}

/**
 * MOLECULE: ShowcaseHeaderMolecule
 * Editorial top lockup ("Thinking" / "62 WAYS TO SAY IT") paired with a
 * Pixel Matrix Wrapper switcher (Round Matrix vs Square Matrix).
 */
function ShowcaseHeaderMolecule({ matrixShape, onChangeMatrixShape }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <DisplayHeadingAtom>Thinking</DisplayHeadingAtom>
        <MonoCaptionAtom>62 WAYS TO SAY IT</MonoCaptionAtom>
      </div>

      {/* Pixel Matrix Wrapper Shape Toggle: Round (default) vs Square */}
      <div
        role="group"
        aria-label="Pixel matrix wrapper shape"
        className="flex items-center gap-1 rounded-full bg-white/[0.035] border border-white/[0.065] p-1"
      >
        <button
          type="button"
          onClick={() => onChangeMatrixShape('round')}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-all ${
            matrixShape === 'round'
              ? 'bg-white text-black font-semibold shadow-sm'
              : 'text-[#8C8C94] hover:text-white'
          }`}
        >
          <Circle className="w-3 h-3" />
          <span>Round LED</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeMatrixShape('square')}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-all ${
            matrixShape === 'square'
              ? 'bg-white text-black font-semibold shadow-sm'
              : 'text-[#8C8C94] hover:text-white'
          }`}
        >
          <Square className="w-3 h-3" />
          <span>Square LED</span>
        </button>
      </div>
    </header>
  );
}

/**
 * MOLECULE: ShowcaseFooterMolecule
 */
function ShowcaseFooterMolecule({ isPlaying, onTogglePlay }) {
  return (
    <footer className="flex items-center justify-between gap-4 pt-6">
      <MonoCaptionAtom>UI MOMENTS</MonoCaptionAtom>

      <div className="flex items-center gap-1.5 opacity-55 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300">
        <button
          type="button"
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause animations' : 'Play animations'}
          className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-[#9A9AA0] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play'}</span>
        </button>
      </div>

      <MonoCaptionAtom>@GUANMO_AI</MonoCaptionAtom>
    </footer>
  );
}

/**
 * ============================================================================
 * 7. ORGANISMS (Gallery Grid & Clean Macro Inspector)
 * ============================================================================
 */

/**
 * ORGANISM: ThinkingGalleryOrganism
 * Balanced 4-column horizontal pill gallery showcasing all 62 variants.
 */
function ThinkingGalleryOrganism({ variants, onSelectVariant }) {
  return (
    <section
      aria-label="62 Thinking Indicator Animations"
      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-3.5 gap-y-4 lg:gap-x-5 lg:gap-y-5 w-full"
    >
      {variants.map((variant) => (
        <div key={variant.id} className="w-full min-w-0">
          <ThinkingIndicatorMolecule
            variant={variant}
            onSelect={onSelectVariant}
          />
        </div>
      ))}
    </section>
  );
}

/**
 * ORGANISM: MacroInspectorOrganism
 * Clean, distraction-free 2x macro showcase for inspecting any indicator.
 */
function MacroInspectorOrganism({
  variant,
  matrixShape,
  onChangeMatrixShape,
  onClose,
  isPlaying,
  onTogglePlay,
  speed,
  onSpeedChange,
  onReset,
}) {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!variant) return null;
  const palette = LED_PALETTES[variant.paletteKey];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${variant.name} Macro Inspector`}
    >
      <div
        className="relative w-full max-w-xl rounded-[32px] bg-[#141416] border border-white/[0.08] p-6 sm:p-8 shadow-[0_32px_90px_rgba(0,0,0,0.9)] flex flex-col items-center gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="w-full flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: palette.hex,
                  boxShadow: `0 0 12px ${palette.hex}`,
                }}
              />
              <h2 className="text-base sm:text-lg font-semibold text-[#F2F2F5] tracking-[-0.02em]">
                {variant.name}
              </h2>
            </div>
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#707076]">
              {variant.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close macro inspector"
            className="rounded-full p-2 text-[#88888F] hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2x Macro Stage */}
        <div className="w-full py-9 sm:py-11 flex items-center justify-center rounded-3xl bg-[#0D0D0F] border border-white/[0.045]">
          <ThinkingIndicatorMolecule variant={variant} size="macro" />
        </div>

        {/* Clean Playback & Shape Controls */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex items-center gap-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider text-white transition-colors"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>

            <button
              type="button"
              onClick={onReset}
              title="Reset animation phase"
              className="flex items-center gap-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-[#B0B0B8] hover:text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeMatrixShape(matrixShape === 'round' ? 'square' : 'round')
              }
              title="Switch pixel matrix wrapper shape"
              className="flex items-center gap-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-[#B0B0B8] hover:text-white transition-colors"
            >
              {matrixShape === 'round' ? (
                <Circle className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              {matrixShape === 'round' ? 'Round LED' : 'Square LED'}
            </button>
          </div>

          {/* Speed selector */}
          <div className="flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-white/[0.06] px-3 py-1.5">
            <Gauge className="w-3.5 h-3.5 text-[#7A7A82]" />
            {[0.5, 1, 1.5].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => onSpeedChange(mult)}
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  speed === mult
                    ? 'bg-white text-black font-semibold'
                    : 'text-[#8C8C94] hover:text-white'
                }`}
              >
                {mult}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * 8. PAGE TEMPLATE & DEFAULT EXPORT (App)
 * ============================================================================
 */

export default function App() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [matrixShape, setMatrixShape] = useState('round');
  const [resetToken, setResetToken] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(null);

  const handleTogglePlay = useCallback(() => setIsPlaying((p) => !p), []);
  const handleReset = useCallback(() => setResetToken((n) => n + 1), []);
  const handleCloseModal = useCallback(() => setSelectedVariant(null), []);

  return (
    <AnimationClockProvider
      isPlaying={isPlaying}
      speed={speed}
      matrixShape={matrixShape}
      resetToken={resetToken}
    >
      <div
        className="min-h-screen w-full text-white flex flex-col justify-between antialiased selection:bg-white/15"
        style={{
          backgroundColor: '#121214',
          backgroundImage:
            'radial-gradient(ellipse 80% 60% at 50% 42%, rgba(30, 30, 35, 0.58) 0%, rgba(15, 15, 18, 0.96) 75%, #0F0F11 100%)',
        }}
      >
        <main className="mx-auto w-full max-w-[1380px] flex-1 flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-10 lg:py-11">
          {/* Header Molecule with Round/Square Pixel Wrapper Switcher */}
          <ShowcaseHeaderMolecule
            matrixShape={matrixShape}
            onChangeMatrixShape={setMatrixShape}
          />

          {/* Center Gallery Organism (62 Horizontal Pills in 4 Columns) */}
          <div className="my-auto py-10 sm:py-12">
            <ThinkingGalleryOrganism
              variants={THINKING_VARIANTS}
              onSelectVariant={setSelectedVariant}
            />
          </div>

          {/* Footer Molecule */}
          <ShowcaseFooterMolecule
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
          />
        </main>

        {/* Clean Macro Zoom Inspector Organism */}
        <MacroInspectorOrganism
          variant={selectedVariant}
          matrixShape={matrixShape}
          onChangeMatrixShape={setMatrixShape}
          onClose={handleCloseModal}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          speed={speed}
          onSpeedChange={setSpeed}
          onReset={handleReset}
        />
      </div>
    </AnimationClockProvider>
  );
}