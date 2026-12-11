import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GroupedList } from './grouped-list';
import { ScrubField } from './scrub-field';
import {
  SettingToggleRow,
  TopperAdjustRow,
  TopperToggleAdjustRow,
} from './topper-setting-rows';

function SettingsHarness() {
  const [simpleEnabled, setSimpleEnabled] = useState(false);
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
    render(<SettingsHarness />);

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
});
