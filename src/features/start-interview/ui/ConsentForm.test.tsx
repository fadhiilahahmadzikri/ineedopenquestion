import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConsentForm } from './ConsentForm';

const pushMock = vi.fn();
const startSessionMock = vi.fn<(payload: unknown) => Promise<{ sessionId: string }>>(async () => ({
  sessionId: 'sess-123',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('../api/start.client', () => ({
  startSessionClient: (payload: unknown) => startSessionMock(payload),
}));

describe('ConsentForm', () => {
  const baseProps = {
    slug: 'riset-uji',
    title: 'Survei Layanan',
    locale: 'id-ID',
    consent: { version: 'v1', title: 'Persetujuan', body: 'Setuju direkam.' },
  };

  it('collects optional respondent name when enabled and submits metadata cleanly', async () => {
    const user = userEvent.setup();
    startSessionMock.mockClear();
    pushMock.mockClear();

    render(<ConsentForm {...baseProps} collectRespondentName={true} />);

    await user.type(screen.getByLabelText('Nama panggilan (opsional)'), 'Sari');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Mulai' }));

    expect(startSessionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'riset-uji',
        consent: { version: 'v1' },
        metadata: { respondentName: 'Sari' },
      }),
    );
    expect(pushMock).toHaveBeenCalledWith('/i/riset-uji/run');
  });

  it('highlights Resume without rendering competing Start button until explicitly expanded', async () => {
    const user = userEvent.setup();
    render(<ConsentForm {...baseProps} existingSessionState="in_progress" />);

    expect(screen.getByRole('button', { name: 'Lanjutkan Wawancara' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mulai' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Isi sesi baru dari awal' }));
    expect(screen.getByRole('button', { name: 'Mulai' })).toBeInTheDocument();
  });

  it('shows completion summary notice when browser already completed the interview', () => {
    render(<ConsentForm {...baseProps} existingSessionState="completed" />);

    expect(screen.getByText('Wawancara sudah diselesaikan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lihat Halaman Selesai' })).toHaveAttribute(
      'href',
      '/i/riset-uji/done',
    );
    expect(screen.queryByRole('button', { name: 'Mulai' })).not.toBeInTheDocument();
  });
});
