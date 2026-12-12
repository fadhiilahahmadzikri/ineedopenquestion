export const MASCOT_EMOTIONS = ['happy', 'wink', 'angry', 'sleepy', 'dark'] as const;
export type MascotEmotion = (typeof MASCOT_EMOTIONS)[number];

export const MASCOT_EMOTION_MODES = ['auto', ...MASCOT_EMOTIONS] as const;
export type MascotEmotionMode = (typeof MASCOT_EMOTION_MODES)[number];

export const MASCOT_EYE_STYLES = [
  'auto',
  'sharp',
  'halflid',
  'pill',
  'crescent',
  'happyarc',
  'curious',
  'flat',
] as const;
export type MascotEyeStyle = (typeof MASCOT_EYE_STYLES)[number];

export const MASCOT_HAND_POSES = [
  'rest',
  'right-up-left-hip',
  'left-up-right-hip',
  'both-hips',
  'cheer',
  'wave-right',
] as const;
export type MascotHandPose = (typeof MASCOT_HAND_POSES)[number];

export const MASCOT_VOWELS = ['A', 'I', 'U', 'E', 'O'] as const;
export type MascotVowel = (typeof MASCOT_VOWELS)[number];

export const MASCOT_STUDIO_GROUPS = [
  'all',
  'colors',
  'style_face',
  'physics',
  'aura_fx',
  'voice_actions',
] as const;
export type MascotStudioGroupId = (typeof MASCOT_STUDIO_GROUPS)[number];

export interface MascotOptionItem<T extends string = string> {
  id: T;
  label: string;
}

export const MASCOT_STUDIO_CONFIG = {
  VERSION: 1,
  EXPORT_SCHEMA: 'oq-mascot-studio-v1',
  STORAGE_KEY: 'oq_mascot_studio_v1',
  CHANGE_EVENT: 'oq:mascot-studio-change',
  MAX_STORAGE_BYTES: 16_000,
  MAX_PALETTE_COLORS: 10,
  MAX_CUSTOM_SAY_CHARS: 64,
  AUTO_TOKEN: 'auto',
} as const;

export const MASCOT_STUDIO_GROUP_TABS: ReadonlyArray<MascotOptionItem<MascotStudioGroupId>> = [
  { id: 'all', label: 'Semua' },
  { id: 'colors', label: 'Warna & Tint' },
  { id: 'style_face', label: 'Wajah & Gaya' },
  { id: 'physics', label: 'Fisika & Kain' },
  { id: 'aura_fx', label: 'Aura & FX' },
  { id: 'voice_actions', label: 'Suara & Uji' },
];

export const MASCOT_EMOTION_OPTIONS: ReadonlyArray<MascotOptionItem<MascotEmotionMode>> = [
  { id: 'auto', label: 'Auto' },
  { id: 'happy', label: 'Happy' },
  { id: 'wink', label: 'Wink' },
  { id: 'angry', label: 'Angry' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'dark', label: 'Dark' },
];

export const MASCOT_EYE_STYLE_OPTIONS: ReadonlyArray<MascotOptionItem<MascotEyeStyle>> = [
  { id: 'auto', label: 'Auto' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'halflid', label: 'Half-Lid' },
  { id: 'pill', label: 'Pill' },
  { id: 'crescent', label: 'Crescent' },
  { id: 'happyarc', label: 'Cozy' },
  { id: 'curious', label: 'oO' },
  { id: 'flat', label: 'Flat' },
];

export const MASCOT_HAND_POSE_OPTIONS: ReadonlyArray<MascotOptionItem<MascotHandPose>> = [
  { id: 'rest', label: 'Diam' },
  { id: 'right-up-left-hip', label: 'Tangan Kanan / Pinggul Kiri' },
  { id: 'left-up-right-hip', label: 'Tangan Kiri / Pinggul Kanan' },
  { id: 'both-hips', label: 'Kedua Pinggul' },
  { id: 'cheer', label: 'Kedua Tangan Naik' },
  { id: 'wave-right', label: 'Melambai' },
];

export const MASCOT_BODY_PALETTE_DEFAULT: readonly string[] = [
  '#F6F9FF',
  '#CDE7FF',
  '#E5D4FF',
  '#FFD6E0',
  '#C8F5E4',
];

export const MASCOT_AURA_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: '#38BDF8', label: 'Electric Blue' },
  { id: '#F43F5E', label: 'Hellfire Red' },
  { id: '#F97316', label: 'Inferno Orange' },
  { id: '#A855F7', label: 'Soul Violet' },
  { id: '#10B981', label: 'Cursed Emerald' },
];

export const MASCOT_ANGRY_BODY_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Sesuai Aura)' },
  { id: '#EF4444', label: 'Crimson Fury' },
  { id: '#F97316', label: 'Blazing Ember' },
  { id: '#EC4899', label: 'Neon Rage' },
  { id: '#A855F7', label: 'Cursed Purple' },
];

export const MASCOT_ANGRY_AURA_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Aura Utama)' },
  { id: '#F43F5E', label: 'Hellfire Red' },
  { id: '#F97316', label: 'Solar Flare' },
  { id: '#38BDF8', label: 'Azure Plasma' },
  { id: '#C084FC', label: 'Abyss Violet' },
];

export const MASCOT_ANGRY_BUBBLE_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Nada Aura)' },
  { id: '#FFE4E6', label: 'Rose Heat' },
  { id: '#FEF2F2', label: 'Pale Ember' },
  { id: '#FFEDD5', label: 'Warm Amber' },
  { id: '#1F1016', label: 'Obsidian Ember' },
];

export const MASCOT_ANGRY_TEXT_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Kontras)' },
  { id: '#450A0A', label: 'Deep Crimson' },
  { id: '#0F172A', label: 'Midnight Ink' },
  { id: '#FFF1F2', label: 'Bright Ember' },
];

export const MASCOT_EYE_COLOR_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto' },
  { id: '#FFFFFF', label: 'Putih' },
  { id: '#38BDF8', label: 'Biru' },
  { id: '#C084FC', label: 'Violet' },
  { id: '#FB7185', label: 'Krimson' },
  { id: '#34D399', label: 'Mint' },
  { id: '#FBBF24', label: 'Amber' },
];

export const MASCOT_EYE_GLOW_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Smooth Blue)' },
  { id: '#38BDF8', label: 'Smooth Blue' },
  { id: '#A855F7', label: 'Spirit Violet' },
  { id: '#F43F5E', label: 'Crimson Glow' },
  { id: '#10B981', label: 'Emerald Mint' },
];

export const MASCOT_SMOKE_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Ikut Tubuh)' },
  { id: '#CBD5E1', label: 'Ghost Mist' },
  { id: '#60A5FA', label: 'Azure Fog' },
  { id: '#C084FC', label: 'Phantom Violet' },
  { id: '#F472B6', label: 'Rose Haze' },
];

export const MASCOT_DARK_VOID_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: 'auto', label: 'Auto (Abyss Ink)' },
  { id: '#0C0F1C', label: 'Abyss Charcoal' },
  { id: '#1E1B4B', label: 'Midnight Indigo' },
  { id: '#2E1065', label: 'Shadow Violet' },
  { id: '#18181B', label: 'Pure Obsidian' },
];

export const MASCOT_PREVIEW_BG_PRESETS: ReadonlyArray<MascotOptionItem> = [
  { id: '#181C33', label: 'Twilight Navy' },
  { id: '#0B0D14', label: 'Abyss Black' },
  { id: '#102038', label: 'Deep Ocean' },
  { id: '#26142C', label: 'Shadow Plum' },
  { id: '#2A141D', label: 'Crimson Night' },
];

export interface MascotSliderBound {
  min: number;
  max: number;
  step: number;
  defaultVal: number;
  suffix: string;
}

export const MASCOT_SLIDER_BOUNDS = {
  scale: { min: 0.4, max: 1.8, step: 0.05, defaultVal: 1, suffix: 'x' },
  floatAmp: { min: 0, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  floatSpeed: { min: 0.2, max: 2.5, step: 0.05, defaultVal: 1, suffix: 'x' },
  clothWave: { min: 0, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  clothSpeed: { min: 0.2, max: 2.5, step: 0.05, defaultVal: 1, suffix: 'x' },
  clothDrag: { min: 0, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  armReach: { min: 0, max: 1.5, step: 0.05, defaultVal: 1, suffix: 'x' },
  stiffness: { min: 0.35, max: 2.5, step: 0.05, defaultVal: 1, suffix: 'x' },
  bounce: { min: 0, max: 1, step: 0.05, defaultVal: 0.5, suffix: '' },
  squash: { min: 0, max: 2, step: 0.05, defaultVal: 1, suffix: 'x' },
  tilt: { min: 0, max: 2, step: 0.05, defaultVal: 1, suffix: 'x' },
  motionBlur: { min: 0, max: 2.5, step: 0.05, defaultVal: 1, suffix: 'x' },
  eyeSpacing: { min: 0.6, max: 1.6, step: 0.05, defaultVal: 1, suffix: 'x' },
  eyeScale: { min: 0.5, max: 1.8, step: 0.05, defaultVal: 1, suffix: 'x' },
  glowIntensity: { min: 0, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  fireLength: { min: 0.3, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  fireIntensity: { min: 0.2, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  auraHeat: { min: 0, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  mistDensity: { min: 0, max: 2.2, step: 0.05, defaultVal: 1, suffix: 'x' },
  batCount: { min: 0, max: 10, step: 1, defaultVal: 5, suffix: '' },
  batSpeed: { min: 0.2, max: 2.5, step: 0.05, defaultVal: 1, suffix: 'x' },
  angryTintStrength: { min: 0, max: 1, step: 0.02, defaultVal: 0.72, suffix: '' },
} as const satisfies Record<string, MascotSliderBound>;

export interface MascotStudioConfig {
  color: string;
  palette: string[];
  previewBgColor: string;
  auraColor: string;
  angryBodyColor: string;
  angryTintStrength: number;
  angryAuraColor: string;
  angryBubbleColor: string;
  angryBubbleTextColor: string;
  smokeColor: string;
  darkVoidColor: string;
  emotion: MascotEmotionMode;
  eyeStyle: MascotEyeStyle;
  eyeColor: string;
  eyeGlowColor: string;
  pose: MascotHandPose;
  scale: number;
  floatAmp: number;
  floatSpeed: number;
  clothWave: number;
  clothSpeed: number;
  clothDrag: number;
  armReach: number;
  stiffness: number;
  bounce: number;
  squash: number;
  tilt: number;
  motionBlur: number;
  eyeSpacing: number;
  eyeScale: number;
  glowIntensity: number;
  fireLength: number;
  fireIntensity: number;
  auraHeat: number;
  mistDensity: number;
  batCount: number;
  batSpeed: number;
  eyeGlowWhite: boolean;
  eyeTailFire: boolean;
  mouthEnabled: boolean;
  decoyEnabled: boolean;
  soundEnabled: boolean;
  autoBlink: boolean;
  autoRoam: boolean;
  allowExtremeAutoEmotions: boolean;
}

export const DEFAULT_MASCOT_CONFIG: MascotStudioConfig = {
  color: '#F6F9FF',
  palette: [...MASCOT_BODY_PALETTE_DEFAULT],
  previewBgColor: '#181C33',
  auraColor: '#38BDF8',
  angryBodyColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  angryTintStrength: MASCOT_SLIDER_BOUNDS.angryTintStrength.defaultVal,
  angryAuraColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  angryBubbleColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  angryBubbleTextColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  smokeColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  darkVoidColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  emotion: 'auto',
  eyeStyle: 'auto',
  eyeColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  eyeGlowColor: MASCOT_STUDIO_CONFIG.AUTO_TOKEN,
  pose: 'right-up-left-hip',
  scale: MASCOT_SLIDER_BOUNDS.scale.defaultVal,
  floatAmp: MASCOT_SLIDER_BOUNDS.floatAmp.defaultVal,
  floatSpeed: MASCOT_SLIDER_BOUNDS.floatSpeed.defaultVal,
  clothWave: MASCOT_SLIDER_BOUNDS.clothWave.defaultVal,
  clothSpeed: MASCOT_SLIDER_BOUNDS.clothSpeed.defaultVal,
  clothDrag: MASCOT_SLIDER_BOUNDS.clothDrag.defaultVal,
  armReach: MASCOT_SLIDER_BOUNDS.armReach.defaultVal,
  stiffness: MASCOT_SLIDER_BOUNDS.stiffness.defaultVal,
  bounce: MASCOT_SLIDER_BOUNDS.bounce.defaultVal,
  squash: MASCOT_SLIDER_BOUNDS.squash.defaultVal,
  tilt: MASCOT_SLIDER_BOUNDS.tilt.defaultVal,
  motionBlur: MASCOT_SLIDER_BOUNDS.motionBlur.defaultVal,
  eyeSpacing: MASCOT_SLIDER_BOUNDS.eyeSpacing.defaultVal,
  eyeScale: MASCOT_SLIDER_BOUNDS.eyeScale.defaultVal,
  glowIntensity: MASCOT_SLIDER_BOUNDS.glowIntensity.defaultVal,
  fireLength: MASCOT_SLIDER_BOUNDS.fireLength.defaultVal,
  fireIntensity: MASCOT_SLIDER_BOUNDS.fireIntensity.defaultVal,
  auraHeat: MASCOT_SLIDER_BOUNDS.auraHeat.defaultVal,
  mistDensity: MASCOT_SLIDER_BOUNDS.mistDensity.defaultVal,
  batCount: MASCOT_SLIDER_BOUNDS.batCount.defaultVal,
  batSpeed: MASCOT_SLIDER_BOUNDS.batSpeed.defaultVal,
  eyeGlowWhite: false,
  eyeTailFire: false,
  mouthEnabled: true,
  decoyEnabled: false,
  soundEnabled: true,
  autoBlink: true,
  autoRoam: true,
  allowExtremeAutoEmotions: true,
};

export const MASCOT_PHRASES: {
  idleByEmotion: Record<MascotEmotion, readonly string[]>;
  spoofMessages: readonly string[];
} = {
  idleByEmotion: {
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
  },
  spoofMessages: [
    'BAAA!! DEKET KAN?!',
    'CIILUUUK... BAA!!',
    'HEHE KAGET YA?!',
    'HIHUUUUU..!!',
  ],
};
