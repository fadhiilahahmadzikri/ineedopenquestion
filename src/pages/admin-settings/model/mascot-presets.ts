import { DEFAULT_MASCOT_CONFIG, type MascotStudioConfig } from '@/shared/config';

export interface MascotStarterPreset {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  config: Partial<MascotStudioConfig>;
}

export const MASCOT_STARTER_PRESETS: readonly MascotStarterPreset[] = [
  {
    id: 'classic-cloud',
    name: 'Classic Cloud',
    subtitle: 'Putih klasik dengan aura biru elektrik dan animasi seimbang.',
    badge: 'Default',
    config: {
      ...DEFAULT_MASCOT_CONFIG,
      palette: [...DEFAULT_MASCOT_CONFIG.palette],
    },
  },
  {
    id: 'azure-fury',
    name: 'Azure Plasma Fury',
    subtitle: 'Api mata tajam putih biru dengan gerak lincah agresif saat kesal.',
    badge: 'Angry',
    config: {
      color: '#CDE7FF',
      previewBgColor: '#102038',
      auraColor: '#38BDF8',
      angryBodyColor: '#38BDF8',
      angryTintStrength: 0.72,
      angryAuraColor: '#38BDF8',
      angryBubbleColor: 'auto',
      angryBubbleTextColor: 'auto',
      emotion: 'angry',
      eyeStyle: 'sharp',
      eyeColor: '#FFFFFF',
      eyeGlowColor: '#38BDF8',
      eyeGlowWhite: true,
      eyeTailFire: true,
      pose: 'cheer',
      auraHeat: 1.5,
      fireLength: 1.45,
      fireIntensity: 1.5,
    },
  },
  {
    id: 'crimson-ember',
    name: 'Crimson Inferno',
    subtitle: 'Merah menyala penuh energi api, bubble ember hangat, dan tatapan tajam.',
    badge: 'Inferno',
    config: {
      color: '#FFD6E0',
      previewBgColor: '#2A141D',
      auraColor: '#F43F5E',
      angryBodyColor: '#EF4444',
      angryTintStrength: 0.85,
      angryAuraColor: '#F97316',
      angryBubbleColor: '#FFE4E6',
      angryBubbleTextColor: '#450A0A',
      emotion: 'angry',
      eyeStyle: 'sharp',
      eyeColor: '#FFFFFF',
      eyeGlowColor: '#F43F5E',
      eyeGlowWhite: true,
      eyeTailFire: true,
      pose: 'right-up-left-hip',
      auraHeat: 1.8,
      fireLength: 1.6,
      fireIntensity: 1.7,
    },
  },
  {
    id: 'phantom-dark',
    name: 'Obsidian Night',
    subtitle: 'Mulut void bergelombang, dikelilingi kelelawar gelap, dan atmosfer misterius.',
    badge: 'Dark',
    config: {
      color: '#E5D4FF',
      previewBgColor: '#0B0D14',
      auraColor: '#A855F7',
      darkVoidColor: '#0C0F1C',
      smokeColor: '#C084FC',
      emotion: 'dark',
      eyeStyle: 'pill',
      eyeColor: 'auto',
      eyeGlowColor: '#A855F7',
      eyeGlowWhite: true,
      eyeTailFire: false,
      pose: 'rest',
      batCount: 7,
      batSpeed: 1.25,
      mistDensity: 1.35,
    },
  },
  {
    id: 'mint-cozy',
    name: 'Seafoam Cozy',
    subtitle: 'Nuansa mint tenang dengan mata lengkung hangat untuk sesi ramah.',
    badge: 'Cozy',
    config: {
      color: '#C8F5E4',
      previewBgColor: '#181C33',
      auraColor: '#10B981',
      smokeColor: '#CBD5E1',
      emotion: 'happy',
      eyeStyle: 'happyarc',
      eyeColor: 'auto',
      eyeGlowWhite: false,
      eyeTailFire: false,
      pose: 'wave-right',
      floatAmp: 0.9,
      allowExtremeAutoEmotions: false,
    },
  },
];

export function isMascotPresetMatch(
  config: MascotStudioConfig,
  preset: MascotStarterPreset,
): boolean {
  return (
    config.color.toUpperCase() === (preset.config.color ?? config.color).toUpperCase() &&
    config.emotion === (preset.config.emotion ?? config.emotion) &&
    config.eyeStyle === (preset.config.eyeStyle ?? config.eyeStyle) &&
    config.auraColor.toUpperCase() === (preset.config.auraColor ?? config.auraColor).toUpperCase()
  );
}
