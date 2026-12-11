import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TopperMultiSelectRow, type TopperMultiSelectOption } from './topper-multi-select';

const SAMPLE_OPTIONS: readonly TopperMultiSelectOption[] = [
  { value: 'opt-1', label: 'Survei Rawat Jalan', description: '/rawat-jalan' },
  { value: 'opt-2', label: 'Survei Farmasi', description: '/farmasi' },
  { value: 'opt-3', label: 'Survei IGD', description: '/igd' },
  { value: 'opt-4', label: 'Survei Rawat Inap', description: '/rawat-inap' },
];

function MultiSelectHarness({ initialValues = [] }: { initialValues?: string[] }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialValues));

  return (
    <TopperMultiSelectRow
      label="Cakupan wawancara"
      drawerTitle="Cakupan Wawancara"
      infoTooltip="Centang wawancara tertentu, atau kosongkan untuk memilih semua."
      infoTooltipLabel="Informasi cakupan wawancara"
      values={selected}
      options={SAMPLE_OPTIONS}
      emptySummary="Semua wawancara"
      formatSummary={(items) => {
        if (items.length === 0) return 'Semua wawancara';
        if (items.length === 1) return items[0]?.label ?? '1 wawancara';
        return `${items.length} wawancara`;
      }}
      monoDescription
      onToggleValue={(value, nextChecked) => {
        setSelected((prev) => {
          const next = new Set(prev);
          if (nextChecked) next.add(value);
          else next.delete(value);
          return next;
        });
      }}
    />
  );
}

describe('TopperMultiSelectRow and TopperMultiSelectDrawer', () => {
  it('shows right-aligned summary, opens Topper with vertical records, info tooltip, search, and done button', async () => {
    const user = userEvent.setup();
    render(<MultiSelectHarness />);

    const trigger = screen.getByRole('button', { name: 'Cakupan wawancara: Semua wawancara' });
    expect(trigger).toBeInTheDocument();

    await user.click(trigger);

    expect(await screen.findByRole('heading', { name: 'Cakupan Wawancara' })).toBeInTheDocument();
    expect(
      screen.queryByText('Centang wawancara tertentu, atau kosongkan untuk memilih semua.'),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Informasi cakupan wawancara' }));
    expect(
      await screen.findByText('Centang wawancara tertentu, atau kosongkan untuk memilih semua.'),
    ).toBeInTheDocument();

    const record1 = screen.getByRole('checkbox', { name: /Survei Rawat Jalan/i });
    const record2 = screen.getByRole('checkbox', { name: /Survei Farmasi/i });
    await user.click(record1);
    await user.click(record2);

    expect(record1).toHaveAttribute('aria-checked', 'true');
    expect(record2).toHaveAttribute('aria-checked', 'true');

    const searchInput = screen.getByRole('searchbox', { name: 'Cari Cakupan Wawancara' });
    await user.type(searchInput, 'IGD');
    expect(screen.queryByRole('checkbox', { name: /Survei Farmasi/i })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Survei IGD/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Selesai' }));

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Cakupan Wawancara' })).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: 'Cakupan wawancara: 2 wawancara' }),
    ).toBeInTheDocument();
  });
});
