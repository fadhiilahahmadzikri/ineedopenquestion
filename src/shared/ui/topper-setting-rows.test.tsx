import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GroupedList } from './grouped-list';
import { Input } from './input';
import { ScrubField } from './scrub-field';
import { TopperSelectRow } from './topper-select';
import {
  SettingToggleRow,
  TopperAdjustRow,
  TopperToggleAdjustRow,
} from './topper-setting-rows';

function SettingsHarness() {
  const [simpleEnabled, setSimpleEnabled] = useState(false);
  const [selectedLang, setSelectedLang] = useState<'id' | 'en'>('id');
  const [manualEnabled, setManualEnabled] = useState(false);
  const [manualMinutes, setManualMinutes] = useState(5);
  const [stagedMinutes, setStagedMinutes] = useState(5);
  const [maxSeconds, setMaxSeconds] = useState(90);
  const [stagedMaxSeconds, setStagedMaxSeconds] = useState(90);

  return (
    <GroupedList>
      <SettingToggleRow
        title="Opsi Langsung"
        description="Aktifkan tanpa input tambahan."
        checked={simpleEnabled}
        onCheckedChange={setSimpleEnabled}
      />

      <TopperToggleAdjustRow
        title="Durasi Manual"
        description={
          manualEnabled ? `Diset ke ${manualMinutes} menit.` : 'Nonaktif, otomatis ~3 menit.'
        }
        checked={manualEnabled}
        valueLabel={`${manualMinutes} mnt`}
        drawerTitle="Atur Durasi Manual"
        drawerDescription="Sesuaikan durasi tampilan."
        onPrepareOpen={() => setStagedMinutes(manualMinutes)}
        onDisable={() => setManualEnabled(false)}
        onConfirmSave={() => {
          setManualMinutes(stagedMinutes);
          setManualEnabled(true);
        }}
      >
        <ScrubField
          id="test-manual-min"
          label="Durasi"
          suffix="mnt"
          value={stagedMinutes}
          min={1}
          max={180}
          step={1}
          onChange={setStagedMinutes}
        />
      </TopperToggleAdjustRow>

      <TopperSelectRow
        title="Bahasa Pilihan"
        description="Pilih bahasa wawancara."
        drawerTitle="Bahasa Pilihan"
        value={selectedLang}
        options={[
          { value: 'id', label: 'Indonesia' },
          { value: 'en', label: 'English' },
        ]}
        onValueChange={setSelectedLang}
      />

      <TopperAdjustRow
        title="Batas Rekam"
        description="Maksimal detik per pertanyaan."
        valueLabel={`${maxSeconds} detik`}
        drawerTitle="Atur Batas Rekam"
        onPrepareOpen={() => setStagedMaxSeconds(maxSeconds)}
        onSave={() => setMaxSeconds(stagedMaxSeconds)}
      >
        <ScrubField
          id="test-max-sec"
          label="Batas"
          suffix="dtk"
          value={stagedMaxSeconds}
          min={10}
          max={600}
          step={1}
          onChange={setStagedMaxSeconds}
        />
      </TopperAdjustRow>
    </GroupedList>
  );
}

describe('topper-setting-rows primitives', () => {
  it('handles direct toggle, toggle-with-adjust Topper cancel/save/edit/disable, and adjust row', async () => {
    const user = userEvent.setup();
    const { container } = render(<SettingsHarness />);

    const groupedItems = container.querySelectorAll('[data-slot="grouped-list-item"]');
    expect(groupedItems).toHaveLength(4);
    for (const item of groupedItems) {
      const paddedElements = item.className.includes('py-3.5')
        ? [item]
        : item.querySelectorAll('[class*="py-3.5"]');
      expect(paddedElements).toHaveLength(1);
      expect(item.querySelector('[class*="min-h-[4.25rem]"]') ?? item).toHaveClass('min-h-[4.25rem]');
    }

    // 1. Direct toggle without adjustment
    const directSwitch = screen.getByRole('switch', { name: 'Opsi Langsung' });
    expect(directSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(directSwitch);
    expect(directSwitch).toHaveAttribute('aria-checked', 'true');

    // 2. Toggle-with-adjust: Switch ON opens Topper; Cancel keeps switch OFF
    const manualSwitch = screen.getByRole('switch', { name: 'Durasi Manual' });
    expect(manualSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Nonaktif, otomatis ~3 menit.')).toBeInTheDocument();

    await user.click(manualSwitch);
    expect(await screen.findByText('Atur Durasi Manual')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Batal' }));

    await waitFor(() => {
      expect(screen.queryByText('Atur Durasi Manual')).not.toBeInTheDocument();
    });
    expect(manualSwitch).toHaveAttribute('aria-checked', 'false');

    // 3. Switch ON again, adjust value, Save -> switch becomes ON and subtitle updates
    await user.click(manualSwitch);
    const minSpin = await screen.findByRole('spinbutton', { name: 'Durasi' });
    fireEvent.focus(minSpin);
    fireEvent.change(minSpin, { target: { value: '12' } });
    fireEvent.blur(minSpin);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(manualSwitch).toHaveAttribute('aria-checked', 'true');
    });
    expect(screen.getByText('Diset ke 12 menit.')).toBeInTheDocument();

    // 4. Click row while ON to re-adjust
    await user.click(screen.getByRole('button', { name: 'Durasi Manual: 12 mnt. Ubah' }));
    const minSpinAgain = await screen.findByRole('spinbutton', { name: 'Durasi' });
    fireEvent.focus(minSpinAgain);
    fireEvent.change(minSpinAgain, { target: { value: '8' } });
    fireEvent.blur(minSpinAgain);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(screen.getByText('Diset ke 8 menit.')).toBeInTheDocument();
    });

    // 5. Switch OFF disables directly without opening drawer
    await user.click(manualSwitch);
    expect(manualSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByText('Atur Durasi Manual')).not.toBeInTheDocument();
    expect(screen.getByText('Nonaktif, otomatis ~3 menit.')).toBeInTheDocument();

    // 6. TopperAdjustRow updates right-aligned value on Save
    await user.click(screen.getByRole('button', { name: 'Batas Rekam: 90 detik' }));
    const secSpin = await screen.findByRole('spinbutton', { name: 'Batas' });
    fireEvent.focus(secSpin);
    fireEvent.change(secSpin, { target: { value: '120' } });
    fireEvent.blur(secSpin);
    await user.click(screen.getByRole('button', { name: 'Simpan' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Batas Rekam: 120 detik' })).toBeInTheDocument();
    });
  });

  it('styles Input with subtle unfocused placeholder text color that activates on focus', () => {
    render(<Input aria-label="Nama Klinik" placeholder="Contoh: Klinik Amanah" />);
    const input = screen.getByRole('textbox', { name: 'Nama Klinik' });
    expect(input).toHaveClass('text-placeholder', 'focus:text-foreground');
  });
});
