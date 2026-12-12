'use client';

import {
  MASCOT_EMOTION_OPTIONS,
  MASCOT_EYE_COLOR_PRESETS,
  MASCOT_EYE_GLOW_PRESETS,
  MASCOT_EYE_STYLE_OPTIONS,
  MASCOT_HAND_POSE_OPTIONS,
  MASCOT_SLIDER_BOUNDS,
  type MascotStudioConfig,
} from '@/shared/config';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { ScrubField } from '@/shared/ui/scrub-field';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import { TopperSelectField } from '@/shared/ui/topper-select';
import { MascotColorSwatchGrid } from './MascotColorSwatchGrid';

interface MascotFaceStyleGroupProps {
  config: MascotStudioConfig;
  onPatch: (partial: Partial<MascotStudioConfig>) => void;
}

export function MascotFaceStyleGroup({ config, onPatch }: MascotFaceStyleGroupProps) {
  const emotionOptions = MASCOT_EMOTION_OPTIONS.map((item) => ({
    value: item.id,
    label: item.label,
  }));
  const eyeStyleOptions = MASCOT_EYE_STYLE_OPTIONS.map((item) => ({
    value: item.id,
    label: item.label,
  }));
  const handPoseOptions = MASCOT_HAND_POSE_OPTIONS.map((item) => ({
    value: item.id,
    label: item.label,
  }));

  return (
    <GroupedSection title="Ekspresi, Mata & Pose">
      <GroupedList>
        <GroupedListItem flush className="grid grid-cols-1 gap-2.5 p-3">
          <TopperSelectField
            id="mascot-emotion"
            label="Emosi"
            drawerTitle="Pilih Emosi Maskot"
            value={config.emotion}
            options={emotionOptions}
            onValueChange={(val) => onPatch({ emotion: val })}
          />

          <TopperSelectField
            id="mascot-pose"
            label="Pose Tangan"
            drawerTitle="Pilih Pose Tangan Maskot"
            value={config.pose}
            options={handPoseOptions}
            onValueChange={(val) => onPatch({ pose: val })}
          />

          <TopperSelectField
            id="mascot-eye-style"
            label="Gaya Mata"
            drawerTitle="Pilih Gaya Mata Maskot"
            value={config.eyeStyle}
            options={eyeStyleOptions}
            onValueChange={(val) => onPatch({ eyeStyle: val })}
          />
        </GroupedListItem>

        <GroupedListItem flush className="space-y-3 p-3">
          <MascotColorSwatchGrid
            label="Warna Mata"
            presets={MASCOT_EYE_COLOR_PRESETS}
            value={config.eyeColor}
            allowCustomPicker
            onChange={(val) => onPatch({ eyeColor: val })}
          />

          <MascotColorSwatchGrid
            label="Cahaya Aura Mata"
            presets={MASCOT_EYE_GLOW_PRESETS}
            value={config.eyeGlowColor}
            allowCustomPicker
            onChange={(val) =>
              onPatch({
                eyeGlowColor: val,
                ...(val !== 'auto' ? { eyeGlowWhite: true } : {}),
              })
            }
          />
        </GroupedListItem>

        <GroupedListItem flush className="grid grid-cols-2 gap-2.5 p-3">
          <ScrubField
            label="Jarak Mata"
            value={config.eyeSpacing}
            min={MASCOT_SLIDER_BOUNDS.eyeSpacing.min}
            max={MASCOT_SLIDER_BOUNDS.eyeSpacing.max}
            step={MASCOT_SLIDER_BOUNDS.eyeSpacing.step}
            suffix={MASCOT_SLIDER_BOUNDS.eyeSpacing.suffix}
            onChange={(val) => onPatch({ eyeSpacing: val })}
          />
          <ScrubField
            label="Skala Mata"
            value={config.eyeScale}
            min={MASCOT_SLIDER_BOUNDS.eyeScale.min}
            max={MASCOT_SLIDER_BOUNDS.eyeScale.max}
            step={MASCOT_SLIDER_BOUNDS.eyeScale.step}
            suffix={MASCOT_SLIDER_BOUNDS.eyeScale.suffix}
            onChange={(val) => onPatch({ eyeScale: val })}
          />
          <ScrubField
            label="Glow Mata"
            value={config.glowIntensity}
            min={MASCOT_SLIDER_BOUNDS.glowIntensity.min}
            max={MASCOT_SLIDER_BOUNDS.glowIntensity.max}
            step={MASCOT_SLIDER_BOUNDS.glowIntensity.step}
            suffix={MASCOT_SLIDER_BOUNDS.glowIntensity.suffix}
            onChange={(val) => onPatch({ glowIntensity: val })}
          />
          <ScrubField
            label="Panjang Ekor Api"
            value={config.fireLength}
            min={MASCOT_SLIDER_BOUNDS.fireLength.min}
            max={MASCOT_SLIDER_BOUNDS.fireLength.max}
            step={MASCOT_SLIDER_BOUNDS.fireLength.step}
            suffix={MASCOT_SLIDER_BOUNDS.fireLength.suffix}
            onChange={(val) => onPatch({ fireLength: val })}
          />
          <ScrubField
            label="Panas Ekor Api"
            value={config.fireIntensity}
            min={MASCOT_SLIDER_BOUNDS.fireIntensity.min}
            max={MASCOT_SLIDER_BOUNDS.fireIntensity.max}
            step={MASCOT_SLIDER_BOUNDS.fireIntensity.step}
            suffix={MASCOT_SLIDER_BOUNDS.fireIntensity.suffix}
            onChange={(val) => onPatch({ fireIntensity: val })}
            className="col-span-2"
          />
        </GroupedListItem>

        <GroupedListItem flush className="space-y-1 p-1">
          <SettingToggleRow
            title="Cahaya Mata Putih"
            checked={config.eyeGlowWhite}
            onCheckedChange={(checked) => onPatch({ eyeGlowWhite: checked })}
          />
          <SettingToggleRow
            title="Api Ekor Mata"
            checked={config.eyeTailFire}
            onCheckedChange={(checked) => onPatch({ eyeTailFire: checked })}
          />
          <SettingToggleRow
            title="Tampilkan Mulut"
            checked={config.mouthEnabled}
            onCheckedChange={(checked) => onPatch({ mouthEnabled: checked })}
          />
          <SettingToggleRow
            title="Kedip Otomatis"
            checked={config.autoBlink}
            onCheckedChange={(checked) => onPatch({ autoBlink: checked })}
          />
          <SettingToggleRow
            title="Izinkan Angry & Dark di Mode Auto"
            checked={config.allowExtremeAutoEmotions}
            onCheckedChange={(checked) => onPatch({ allowExtremeAutoEmotions: checked })}
          />
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
