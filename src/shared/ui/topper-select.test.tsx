import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GroupedList } from './grouped-list';
import {
  TopperSelectField,
  TopperSelectRow,
  type TopperSelectOption,
} from './topper-select';

const SAMPLE_OPTIONS: readonly TopperSelectOption<'a' | 'b' | 'c'>[] = [
  { value: 'a', label: 'Opsi Pertama', description: 'Keterangan opsi pertama.' },
  { value: 'b', label: 'Opsi Kedua', description: 'Keterangan opsi kedua.', badge: 'Rekomendasi' },
  { value: 'c', label: 'Opsi Ketiga', description: 'Keterangan opsi ketiga.' },
];

function SelectRowHarness() {
  const [val, setVal] = useState<'a' | 'b' | 'c'>('a');
  return (
    <GroupedList>
      <TopperSelectRow
        title="Pilih Mode"
        description="Deskripsi mode pilihan."
        drawerTitle="Daftar Pilihan Mode"
        drawerDescription="Pilih salah satu mode di bawah."
        value={val}
        options={SAMPLE_OPTIONS}
        onValueChange={setVal}
      />
    </GroupedList>
  );
}

function SelectFieldHarness() {
  const [val, setVal] = useState<'a' | 'b' | 'c'>('b');
  return (
    <TopperSelectField
      id="field-mode"
      label="Gaya Tampilan"
      drawerTitle="Pilih Gaya Tampilan"
      value={val}
      options={SAMPLE_OPTIONS}
      onValueChange={setVal}
    />
  );
}

describe('TopperSelectRow and TopperSelectField', () => {
  it('renders right-aligned value in row, opens vertical Topper record list, and selects option', async () => {
    const user = userEvent.setup();
    render(<SelectRowHarness />);

    const trigger = screen.getByRole('button', { name: 'Pilih Mode: Opsi Pertama' });
    expect(trigger).toBeInTheDocument();

    await user.click(trigger);

    const dialogGroup = await screen.findByRole('radiogroup', { name: 'Daftar Pilihan Mode' });
    expect(dialogGroup).toBeInTheDocument();
    expect(screen.getByText('Keterangan opsi kedua.')).toBeInTheDocument();

    const radioB = screen.getByRole('radio', { name: /Opsi Kedua/i });
    await user.click(radioB);

    await waitFor(() => {
      expect(screen.queryByRole('radiogroup', { name: 'Daftar Pilihan Mode' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Pilih Mode: Opsi Kedua' })).toBeInTheDocument();
  });

  it('renders TopperSelectField with inline label left + active value right and searchable list when > 8 items', async () => {
    const user = userEvent.setup();
    const manyOptions: TopperSelectOption[] = Array.from({ length: 10 }, (_, idx) => ({
      value: `item_${idx + 1}`,
      label: `Pilihan Nomor ${idx + 1}`,
    }));

    function SearchableHarness() {
      const [val, setVal] = useState('item_1');
      return (
        <TopperSelectField
          label="Target Panjang"
          drawerTitle="Daftar Panjang"
          value={val}
          options={manyOptions}
          onValueChange={setVal}
        />
      );
    }

    const { unmount } = render(<SelectFieldHarness />);
    expect(screen.getByRole('button', { name: 'Gaya Tampilan: Opsi Kedua' })).toBeInTheDocument();
    unmount();

    render(<SearchableHarness />);
    await user.click(screen.getByRole('button', { name: 'Target Panjang: Pilihan Nomor 1' }));

    const searchBox = await screen.findByRole('searchbox', { name: 'Cari Daftar Panjang' });
    await user.type(searchBox, 'Nomor 9');

    expect(screen.queryByRole('radio', { name: 'Pilihan Nomor 1' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Pilihan Nomor 9' }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Target Panjang: Pilihan Nomor 9' }),
      ).toBeInTheDocument();
    });
  });
});
