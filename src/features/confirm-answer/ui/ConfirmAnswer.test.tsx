import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmAnswer } from './ConfirmAnswer';

describe('ConfirmAnswer', () => {
  it('displays quoted transcript, understood polarity badge, and calls handlers', async () => {
    const user = userEvent.setup();
    const onKeep = vi.fn();
    const onChange = vi.fn();

    render(
      <ConfirmAnswer
        locale="id-ID"
        transcript="Iya pernah cari di Google"
        polarity="positive"
        polarityLabel="Ya, pernah"
        onKeep={onKeep}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Apakah Anda ingin mengubah jawaban?')).toBeInTheDocument();
    expect(screen.getByText('“Iya pernah cari di Google”')).toBeInTheDocument();
    expect(screen.getByText('Ya, pernah')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tidak, simpan' }));
    expect(onKeep).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Ya, ubah' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
