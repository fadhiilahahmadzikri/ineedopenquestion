import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PolarityPicker } from './PolarityPicker';

describe('PolarityPicker', () => {
  it('renders both backend choice labels cleanly and returns selected polarity directly', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <PolarityPicker
        locale="id-ID"
        question={{
          id: 'p5',
          type: 'binary',
          prompt: 'Pernah mencari online?',
          helper: 'Pilih salah satu opsi.',
          positive: { label: 'Ya, pernah', next: 'p6' },
          negative: { label: 'Belum pernah', next: 'p7' },
        }}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('Pilih jawaban Anda')).toBeInTheDocument();
    expect(screen.queryByText('Pilih salah satu opsi.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Belum pernah' }));
    expect(onSelect).toHaveBeenCalledWith('negative');
  });
});
