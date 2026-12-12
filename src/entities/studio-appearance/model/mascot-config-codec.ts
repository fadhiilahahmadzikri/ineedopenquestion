import { z } from 'zod';
import {
  DEFAULT_MASCOT_CONFIG,
  MASCOT_EMOTION_MODES,
  MASCOT_EYE_STYLES,
  MASCOT_HAND_POSES,
  MASCOT_SLIDER_BOUNDS,
  MASCOT_STUDIO_CONFIG,
  type MascotEmotionMode,
  type MascotEyeStyle,
  type MascotHandPose,
  type MascotStudioConfig,
} from '@/shared/config';
import { err, ok, type Result } from '@/shared/lib/result';

const VALID_EMOTIONS = new Set<string>(MASCOT_EMOTION_MODES);
const VALID_EYE_STYLES = new Set<string>(MASCOT_EYE_STYLES);
const VALID_HAND_POSES = new Set<string>(MASCOT_HAND_POSES);

const HEX_6_RE = /^#[0-9A-F]{6}$/;
const HEX_3_RE = /^#[0-9A-F]{3}$/;

export function normalizeHexColor(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  if (HEX_6_RE.test(trimmed)) return trimmed;
  if (HEX_3_RE.test(trimmed)) {
    const [, r, g, b] = trimmed.split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

function sanitizeColorOrAuto(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && raw.trim().toLowerCase() === MASCOT_STUDIO_CONFIG.AUTO_TOKEN) {
    return MASCOT_STUDIO_CONFIG.AUTO_TOKEN;
  }
  return normalizeHexColor(raw) ?? fallback;
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  return normalizeHexColor(raw) ?? fallback;
}

function clampSlider(
  raw: unknown,
  key: keyof typeof MASCOT_SLIDER_BOUNDS,
  integer = false,
): number {
  const { min, max, defaultVal } = MASCOT_SLIDER_BOUNDS[key];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return defaultVal;
  const clamped = Math.min(max, Math.max(min, raw));
  return integer ? Math.round(clamped) : Math.round(clamped * 1000) / 1000;
}

function sanitizePalette(raw: unknown, selectedColor: string): string[] {
  const source = Array.isArray(raw) ? raw : DEFAULT_MASCOT_CONFIG.palette;
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of source) {
    const normalized = normalizeHexColor(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    unique.push(normalized);
    if (unique.length >= MASCOT_STUDIO_CONFIG.MAX_PALETTE_COLORS) break;
  }
  if (unique.length === 0) {
    unique.push(...DEFAULT_MASCOT_CONFIG.palette);
  }
  if (!unique.includes(selectedColor)) {
    if (unique.length >= MASCOT_STUDIO_CONFIG.MAX_PALETTE_COLORS) {
      unique[unique.length - 1] = selectedColor;
    } else {
      unique.unshift(selectedColor);
    }
  }
  return unique;
}

export const mascotConfigRecordSchema = z.record(z.string(), z.unknown());

/**
 * Validates and normalizes untrusted config input (DB JSONB, HTTP payload, or JSON file import)
 * against canonical Studio bounds, enums, and color formats.
 */
export function sanitizeMascotConfig(raw: unknown): MascotStudioConfig {
  const def = DEFAULT_MASCOT_CONFIG;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...def, palette: [...def.palette] };
  }
  const input = raw as Partial<Record<keyof MascotStudioConfig, unknown>>;
  const color = sanitizeHexColor(input.color, def.color);
  const palette = sanitizePalette(input.palette, color);

  const emotion =
    typeof input.emotion === 'string' && VALID_EMOTIONS.has(input.emotion)
      ? (input.emotion as MascotEmotionMode)
      : def.emotion;
  const eyeStyle =
    typeof input.eyeStyle === 'string' && VALID_EYE_STYLES.has(input.eyeStyle)
      ? (input.eyeStyle as MascotEyeStyle)
      : def.eyeStyle;
  const pose =
    typeof input.pose === 'string' && VALID_HAND_POSES.has(input.pose)
      ? (input.pose as MascotHandPose)
      : def.pose;

  return {
    color,
    palette,
    previewBgColor: sanitizeHexColor(input.previewBgColor, def.previewBgColor),
    auraColor: sanitizeHexColor(input.auraColor, def.auraColor),
    angryBodyColor: sanitizeColorOrAuto(input.angryBodyColor, def.angryBodyColor),
    angryTintStrength: clampSlider(input.angryTintStrength, 'angryTintStrength'),
    angryAuraColor: sanitizeColorOrAuto(input.angryAuraColor, def.angryAuraColor),
    angryBubbleColor: sanitizeColorOrAuto(input.angryBubbleColor, def.angryBubbleColor),
    angryBubbleTextColor: sanitizeColorOrAuto(
      input.angryBubbleTextColor,
      def.angryBubbleTextColor,
    ),
    smokeColor: sanitizeColorOrAuto(input.smokeColor, def.smokeColor),
    darkVoidColor: sanitizeColorOrAuto(input.darkVoidColor, def.darkVoidColor),
    emotion,
    eyeStyle,
    eyeColor: sanitizeColorOrAuto(input.eyeColor, def.eyeColor),
    eyeGlowColor: sanitizeColorOrAuto(input.eyeGlowColor, def.eyeGlowColor),
    pose,
    scale: clampSlider(input.scale, 'scale'),
    floatAmp: clampSlider(input.floatAmp, 'floatAmp'),
    floatSpeed: clampSlider(input.floatSpeed, 'floatSpeed'),
    clothWave: clampSlider(input.clothWave, 'clothWave'),
    clothSpeed: clampSlider(input.clothSpeed, 'clothSpeed'),
    clothDrag: clampSlider(input.clothDrag, 'clothDrag'),
    armReach: clampSlider(input.armReach, 'armReach'),
    stiffness: clampSlider(input.stiffness, 'stiffness'),
    bounce: clampSlider(input.bounce, 'bounce'),
    squash: clampSlider(input.squash, 'squash'),
    tilt: clampSlider(input.tilt, 'tilt'),
    motionBlur: clampSlider(input.motionBlur, 'motionBlur'),
    eyeSpacing: clampSlider(input.eyeSpacing, 'eyeSpacing'),
    eyeScale: clampSlider(input.eyeScale, 'eyeScale'),
    glowIntensity: clampSlider(input.glowIntensity, 'glowIntensity'),
    fireLength: clampSlider(input.fireLength, 'fireLength'),
    fireIntensity: clampSlider(input.fireIntensity, 'fireIntensity'),
    auraHeat: clampSlider(input.auraHeat, 'auraHeat'),
    mistDensity: clampSlider(input.mistDensity, 'mistDensity'),
    batCount: clampSlider(input.batCount, 'batCount', true),
    batSpeed: clampSlider(input.batSpeed, 'batSpeed'),
    eyeGlowWhite: typeof input.eyeGlowWhite === 'boolean' ? input.eyeGlowWhite : def.eyeGlowWhite,
    eyeTailFire: typeof input.eyeTailFire === 'boolean' ? input.eyeTailFire : def.eyeTailFire,
    mouthEnabled: typeof input.mouthEnabled === 'boolean' ? input.mouthEnabled : def.mouthEnabled,
    decoyEnabled: typeof input.decoyEnabled === 'boolean' ? input.decoyEnabled : def.decoyEnabled,
    soundEnabled: typeof input.soundEnabled === 'boolean' ? input.soundEnabled : def.soundEnabled,
    autoBlink: typeof input.autoBlink === 'boolean' ? input.autoBlink : def.autoBlink,
    autoRoam: typeof input.autoRoam === 'boolean' ? input.autoRoam : def.autoRoam,
    allowExtremeAutoEmotions:
      typeof input.allowExtremeAutoEmotions === 'boolean'
        ? input.allowExtremeAutoEmotions
        : def.allowExtremeAutoEmotions,
  };
}

export interface MascotExportEnvelope {
  schema: typeof MASCOT_STUDIO_CONFIG.EXPORT_SCHEMA;
  version: number;
  exportedAt: string;
  config: MascotStudioConfig;
}

export function serializeMascotExportPayload(config: MascotStudioConfig): MascotExportEnvelope {
  return {
    schema: MASCOT_STUDIO_CONFIG.EXPORT_SCHEMA,
    version: MASCOT_STUDIO_CONFIG.VERSION,
    exportedAt: new Date().toISOString(),
    config: sanitizeMascotConfig(config),
  };
}

export function parseMascotImportPayload(rawText: string): Result<MascotStudioConfig, string> {
  if (!rawText || rawText.length > MASCOT_STUDIO_CONFIG.MAX_STORAGE_BYTES) {
    return err('File konfigurasi maskot terlalu besar atau kosong.');
  }
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return err('Format JSON konfigurasi maskot tidak valid.');
    }
    const obj = parsed as Record<string, unknown>;
    if ('schema' in obj && obj.schema !== MASCOT_STUDIO_CONFIG.EXPORT_SCHEMA) {
      return err('Skema file maskot tidak dikenal.');
    }
    const rawConfig =
      'config' in obj && obj.config && typeof obj.config === 'object' ? obj.config : obj;
    if (Array.isArray(rawConfig)) {
      return err('Struktur objek konfigurasi maskot tidak valid.');
    }
    return ok(sanitizeMascotConfig(rawConfig));
  } catch {
    return err('Gagal membaca isi file JSON konfigurasi maskot.');
  }
}
