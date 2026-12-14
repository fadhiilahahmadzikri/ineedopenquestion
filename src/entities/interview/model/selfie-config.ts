import type { InterviewDefinition, ResolvedSelfieConfig, SelfieAspectRatio } from './schema';

export const SELFIE_ASPECT_PRESETS: ReadonlyArray<{
  value: SelfieAspectRatio;
  label: string;
  description: string;
}> = [
  { value: '1:1', label: '1:1 Persegi', description: 'Seimbang untuk avatar & kartu' },
  { value: '4:3', label: '4:3 Lanskap', description: 'Standar potret horizontal' },
  { value: '16:9', label: '16:9 Lebar', description: 'Bingkai lebar ala desktop' },
  { value: 'custom', label: 'Kustom', description: 'Atur rasio bebas' },
];

export function computeSelfieAspectMetrics(
  aspectRatio: SelfieAspectRatio,
  customWidth?: number,
  customHeight?: number,
): { ratioValue: number; label: string } {
  const w = customWidth && customWidth > 0 ? Math.floor(customWidth) : 1;
  const h = customHeight && customHeight > 0 ? Math.floor(customHeight) : 1;
  switch (aspectRatio) {
    case '1:1':
      return { ratioValue: 1, label: '1:1' };
    case '4:3':
      return { ratioValue: 4 / 3, label: '4:3' };
    case '16:9':
      return { ratioValue: 16 / 9, label: '16:9' };
    case 'custom':
      return { ratioValue: w / h, label: `${w}:${h}` };
  }
}

export function resolveSelfieConfig(definition: InterviewDefinition): ResolvedSelfieConfig {
  const raw = definition.settings.selfie;
  if (!raw) {
    return { mode: 'disabled', aspectRatio: '1:1', ratioValue: 1 };
  }

  const { ratioValue } = computeSelfieAspectMetrics(
    raw.aspectRatio,
    raw.customAspectWidth,
    raw.customAspectHeight,
  );

  return {
    mode: raw.mode,
    aspectRatio: raw.aspectRatio,
    ratioValue,
  };
}

export function formatSelfieAspectLabel(definition: InterviewDefinition): string {
  const raw = definition.settings.selfie;
  if (!raw) return '1:1';
  return computeSelfieAspectMetrics(
    raw.aspectRatio,
    raw.customAspectWidth,
    raw.customAspectHeight,
  ).label;
}
