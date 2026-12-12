'use client';

import { MASCOT_SLIDER_BOUNDS, type MascotStudioConfig } from '@/shared/config';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { ScrubField } from '@/shared/ui/scrub-field';

interface MascotAuraFxGroupProps {
  config: MascotStudioConfig;
  onPatch: (partial: Partial<MascotStudioConfig>) => void;
}

export function MascotAuraFxGroup({ config, onPatch }: MascotAuraFxGroupProps) {
  return (
    <GroupedSection title="Aura, Kabut & Kelelawar">
      <GroupedList>
        <GroupedListItem flush className="grid grid-cols-2 gap-2.5 p-3">
          <ScrubField
            label="Intensitas Aura"
            value={config.auraHeat}
            min={MASCOT_SLIDER_BOUNDS.auraHeat.min}
            max={MASCOT_SLIDER_BOUNDS.auraHeat.max}
            step={MASCOT_SLIDER_BOUNDS.auraHeat.step}
            suffix={MASCOT_SLIDER_BOUNDS.auraHeat.suffix}
            onChange={(val) => onPatch({ auraHeat: val })}
          />
          <ScrubField
            label="Kepadatan Kabut"
            value={config.mistDensity}
            min={MASCOT_SLIDER_BOUNDS.mistDensity.min}
            max={MASCOT_SLIDER_BOUNDS.mistDensity.max}
            step={MASCOT_SLIDER_BOUNDS.mistDensity.step}
            suffix={MASCOT_SLIDER_BOUNDS.mistDensity.suffix}
            onChange={(val) => onPatch({ mistDensity: val })}
          />
          <ScrubField
            label="Jumlah Kelelawar"
            value={config.batCount}
            min={MASCOT_SLIDER_BOUNDS.batCount.min}
            max={MASCOT_SLIDER_BOUNDS.batCount.max}
            step={MASCOT_SLIDER_BOUNDS.batCount.step}
            onChange={(val) => onPatch({ batCount: Math.round(val) })}
          />
          <ScrubField
            label="Laju Kelelawar"
            value={config.batSpeed}
            min={MASCOT_SLIDER_BOUNDS.batSpeed.min}
            max={MASCOT_SLIDER_BOUNDS.batSpeed.max}
            step={MASCOT_SLIDER_BOUNDS.batSpeed.step}
            suffix={MASCOT_SLIDER_BOUNDS.batSpeed.suffix}
            onChange={(val) => onPatch({ batSpeed: val })}
          />
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
