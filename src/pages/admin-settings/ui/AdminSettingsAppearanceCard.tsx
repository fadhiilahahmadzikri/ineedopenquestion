'use client';

import { DitherSettingsRow } from '@/features/customize-background';
import { QrSettingsRow } from '@/widgets/interview-qr';
import { GroupedList, GroupedSection } from '@/shared/ui/grouped-list';
import { MascotSettingsRow } from './MascotSettingsRow';

export function AdminSettingsAppearanceCard() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Pengaturan</h1>
        <p className="text-sm text-muted-foreground">
          Sesuaikan latar belakang dashboard dan karakter maskot yang berlaku seragam di seluruh akun.
        </p>
      </div>

      <GroupedSection
        title="Tampilan"
        description="Konfigurasikan latar belakang OKLCH dithering serta karakter maskot retro dari satu tempat."
      >
        <GroupedList>
          <DitherSettingsRow />
          <MascotSettingsRow />
          <QrSettingsRow />
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
