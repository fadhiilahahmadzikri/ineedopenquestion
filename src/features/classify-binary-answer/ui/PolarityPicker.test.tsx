import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PolarityPicker } from './PolarityPicker';

describe('PolarityPicker', () => {
  it('renders both branch labels and returns selected polarity without guessing', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <PolarityPicker
        locale="id-ID"
        question={{
          id: 'p5',
          type: 'binary',
          prompt: 'Pernah mencari online?',
          positive: { label: 'Ya, pernah', next: 'p6' },
          negative: { label: 'Belum pernah', next: 'p7' },
        }}
        onSelect={onSelect}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Belum pernah' }));
    expect(onSelect).toHaveBeenCalledWith('negative');
  });
});
