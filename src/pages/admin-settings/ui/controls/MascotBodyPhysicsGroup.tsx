'use client';

import { MASCOT_SLIDER_BOUNDS, type MascotStudioConfig } from '@/shared/config';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { ScrubField } from '@/shared/ui/scrub-field';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';

interface MascotBodyPhysicsGroupProps {
  config: MascotStudioConfig;
  onPatch: (partial: Partial<MascotStudioConfig>) => void;
}

export function MascotBodyPhysicsGroup({ config, onPatch }: MascotBodyPhysicsGroupProps) {
  return (
    <GroupedSection title="Tubuh, Kain & Fisika Pegas">
      <GroupedList>
        <GroupedListItem flush className="grid grid-cols-2 gap-2.5 p-3">
          <ScrubField
            label="Skala Maskot"
            value={config.scale}
            min={MASCOT_SLIDER_BOUNDS.scale.min}
            max={MASCOT_SLIDER_BOUNDS.scale.max}
            step={MASCOT_SLIDER_BOUNDS.scale.step}
            suffix={MASCOT_SLIDER_BOUNDS.scale.suffix}
            onChange={(val) => onPatch({ scale: val })}
          />
          <ScrubField
            label="Rentang Lengan"
            value={config.armReach}
            min={MASCOT_SLIDER_BOUNDS.armReach.min}
            max={MASCOT_SLIDER_BOUNDS.armReach.max}
            step={MASCOT_SLIDER_BOUNDS.armReach.step}
            suffix={MASCOT_SLIDER_BOUNDS.armReach.suffix}
            onChange={(val) => onPatch({ armReach: val })}
          />
          <ScrubField
            label="Amplitudo Melayang"
            value={config.floatAmp}
            min={MASCOT_SLIDER_BOUNDS.floatAmp.min}
            max={MASCOT_SLIDER_BOUNDS.floatAmp.max}
            step={MASCOT_SLIDER_BOUNDS.floatAmp.step}
            suffix={MASCOT_SLIDER_BOUNDS.floatAmp.suffix}
            onChange={(val) => onPatch({ floatAmp: val })}
          />
          <ScrubField
            label="Laju Melayang"
            value={config.floatSpeed}
            min={MASCOT_SLIDER_BOUNDS.floatSpeed.min}
            max={MASCOT_SLIDER_BOUNDS.floatSpeed.max}
            step={MASCOT_SLIDER_BOUNDS.floatSpeed.step}
            suffix={MASCOT_SLIDER_BOUNDS.floatSpeed.suffix}
            onChange={(val) => onPatch({ floatSpeed: val })}
          />
          <ScrubField
            label="Gelombang Kain"
            value={config.clothWave}
            min={MASCOT_SLIDER_BOUNDS.clothWave.min}
            max={MASCOT_SLIDER_BOUNDS.clothWave.max}
            step={MASCOT_SLIDER_BOUNDS.clothWave.step}
            suffix={MASCOT_SLIDER_BOUNDS.clothWave.suffix}
            onChange={(val) => onPatch({ clothWave: val })}
          />
          <ScrubField
            label="Laju Kibasan Kain"
            value={config.clothSpeed}
            min={MASCOT_SLIDER_BOUNDS.clothSpeed.min}
            max={MASCOT_SLIDER_BOUNDS.clothSpeed.max}
            step={MASCOT_SLIDER_BOUNDS.clothSpeed.step}
            suffix={MASCOT_SLIDER_BOUNDS.clothSpeed.suffix}
            onChange={(val) => onPatch({ clothSpeed: val })}
          />
          <ScrubField
            label="Seretan Ekor Kain"
            value={config.clothDrag}
            min={MASCOT_SLIDER_BOUNDS.clothDrag.min}
            max={MASCOT_SLIDER_BOUNDS.clothDrag.max}
            step={MASCOT_SLIDER_BOUNDS.clothDrag.step}
            suffix={MASCOT_SLIDER_BOUNDS.clothDrag.suffix}
            onChange={(val) => onPatch({ clothDrag: val })}
          />
          <ScrubField
            label="Kekakuan Pegas"
            value={config.stiffness}
            min={MASCOT_SLIDER_BOUNDS.stiffness.min}
            max={MASCOT_SLIDER_BOUNDS.stiffness.max}
            step={MASCOT_SLIDER_BOUNDS.stiffness.step}
            suffix={MASCOT_SLIDER_BOUNDS.stiffness.suffix}
            onChange={(val) => onPatch({ stiffness: val })}
          />
          <ScrubField
            label="Pantulan Kenyal"
            value={config.bounce}
            min={MASCOT_SLIDER_BOUNDS.bounce.min}
            max={MASCOT_SLIDER_BOUNDS.bounce.max}
            step={MASCOT_SLIDER_BOUNDS.bounce.step}
            onChange={(val) => onPatch({ bounce: val })}
          />
          <ScrubField
            label="Squash & Stretch"
            value={config.squash}
            min={MASCOT_SLIDER_BOUNDS.squash.min}
            max={MASCOT_SLIDER_BOUNDS.squash.max}
            step={MASCOT_SLIDER_BOUNDS.squash.step}
            suffix={MASCOT_SLIDER_BOUNDS.squash.suffix}
            onChange={(val) => onPatch({ squash: val })}
          />
          <ScrubField
            label="Kemiringan Gerak"
            value={config.tilt}
            min={MASCOT_SLIDER_BOUNDS.tilt.min}
            max={MASCOT_SLIDER_BOUNDS.tilt.max}
            step={MASCOT_SLIDER_BOUNDS.tilt.step}
            suffix={MASCOT_SLIDER_BOUNDS.tilt.suffix}
            onChange={(val) => onPatch({ tilt: val })}
          />
          <ScrubField
            label="Jejak Motion Blur"
            value={config.motionBlur}
            min={MASCOT_SLIDER_BOUNDS.motionBlur.min}
            max={MASCOT_SLIDER_BOUNDS.motionBlur.max}
            step={MASCOT_SLIDER_BOUNDS.motionBlur.step}
            suffix={MASCOT_SLIDER_BOUNDS.motionBlur.suffix}
            onChange={(val) => onPatch({ motionBlur: val })}
          />
        </GroupedListItem>

        <GroupedListItem flush className="space-y-1 p-1">
          <SettingToggleRow
            title="Kejar Kursor (Decoy)"
            checked={config.decoyEnabled}
            onCheckedChange={(checked) => onPatch({ decoyEnabled: checked })}
          />
          <SettingToggleRow
            title="Jelajah Otomatis (Auto Roam)"
            checked={config.autoRoam}
            onCheckedChange={(checked) => onPatch({ autoRoam: checked })}
          />
          <SettingToggleRow
            title="Efek Suara Retro"
            checked={config.soundEnabled}
            onCheckedChange={(checked) => onPatch({ soundEnabled: checked })}
          />
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
