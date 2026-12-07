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

    expect(screen.getByText('Apakah jawaban kamu sudah benar?')).toBeInTheDocument();
    expect(screen.getByText('“Iya pernah cari di Google”')).toBeInTheDocument();
    expect(screen.getByText('Ya, pernah')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lihat selengkapnya' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ya, sudah benar' }));
    expect(onKeep).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Ganti jawaban' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('truncates long transcripts with ellipsis toggle and allows expanding to scroll and revise', async () => {
    const user = userEvent.setup();
    const longAnswer =
      'Saya sangat puas dengan pelayanan klinik saat ini karena sistem pendaftarannya cepat dan jelas. '.repeat(
        4,
      );

    render(
      <ConfirmAnswer
        locale="id-ID"
        transcript={longAnswer}
        polarity={null}
        polarityLabel={null}
        onKeep={vi.fn()}
        onChange={vi.fn()}
      />,
    );

    const expandBtn = screen.getByRole('button', { name: 'Lihat selengkapnya' });
    await user.click(expandBtn);

    expect(screen.getByRole('button', { name: 'Ringkas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ganti jawaban' })).toBeInTheDocument();
  });
});
