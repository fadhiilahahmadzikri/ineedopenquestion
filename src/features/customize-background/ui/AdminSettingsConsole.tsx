'use client';

import { GroupedList, GroupedSection } from '@/shared/ui/grouped-list';
import { DitherSettingsRow } from './DitherSettingsRow';

/**
 * Standalone dashboard background settings section (used directly by tests).
 */
export function AdminSettingsConsole() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Pengaturan</h1>
        <p className="text-sm text-muted-foreground">
          Sesuaikan tampilan dashboard Admin yang tersimpan terpusat di database.
        </p>
      </div>

      <GroupedSection
        title="Tampilan"
        description="Konfigurasikan latar belakang pola OKLCH dithering untuk konten utama seluruh dashboard."
      >
        <GroupedList>
          <DitherSettingsRow />
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
