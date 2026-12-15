import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntentTransitionProvider } from '@/shared/ui/intent-transition';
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

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: width < 768,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe('ConsentForm', () => {
  const baseProps = {
    slug: 'riset-uji',
    title: 'Survei Layanan',
    locale: 'id-ID',
    consent: { version: 'v1', title: 'Persetujuan Perekaman', body: 'Setuju direkam.' },
  };

  afterEach(() => {
    setViewportWidth(1024);
  });

  it('renders a card-free Lego layout with header at top, mascot spacer in middle, and floating-label input above Start at bottom', () => {
    const { container } = render(
      <ConsentForm
        {...baseProps}
        description="Deskripsi singkat wawancara"
        estimatedMinutes={5}
        collectRespondentName={true}
      />,
    );

    expect(container.querySelector('[data-slot="card"]')).toBeNull();

    const header = container.querySelector('[data-slot="onboarding-header"]');
    const mascotStage = container.querySelector('[data-slot="mascot-stage"]');
    const actionDock = container.querySelector('[data-slot="onboarding-action-dock"]');
    expect(header).toBeInTheDocument();
    expect(mascotStage).toBeInTheDocument();
    expect(actionDock).toBeInTheDocument();

    const mascot = screen.getByRole('img', { name: 'Maskot hantu retro' });
    expect(mascotStage).toContainElement(mascot);
    expect(container.querySelector('[data-ghost-ui="true"]')).toBeNull();

    expect(header?.compareDocumentPosition(mascotStage!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(mascotStage?.compareDocumentPosition(actionDock!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    expect(screen.getByRole('heading', { name: 'Survei Layanan' })).toBeInTheDocument();
    expect(screen.getByText('Deskripsi singkat wawancara')).toBeInTheDocument();
    expect(screen.getByText('Perkiraan waktu: 5 menit')).toBeInTheDocument();

    const input = screen.getByLabelText('Nama panggilan (opsional)');
    const startButton = screen.getByRole('button', { name: 'Mulai' });
    expect(input).toHaveAttribute('placeholder', ' ');
    expect(actionDock).toContainElement(input);
    expect(actionDock).toContainElement(startButton);
    expect(input.compareDocumentPosition(startButton)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('keeps onboarding compact and intercepts Start with a modal on desktop viewports', async () => {
    setViewportWidth(1280);
    const user = userEvent.setup();
    startSessionMock.mockClear();
    pushMock.mockClear();

    render(<ConsentForm {...baseProps} collectRespondentName={true} />);

    // Consent body and checkbox must NOT crowd initial onboarding card
    expect(screen.queryByText('Setuju direkam.')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Nama panggilan (opsional)'), 'Sari');
    await user.click(screen.getByRole('button', { name: 'Mulai' }));

    // Intercepted by desktop Dialog modal
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Persetujuan Perekaman')).toBeInTheDocument();
    expect(screen.getByText('Setuju direkam.')).toBeInTheDocument();
    expect(startSessionMock).not.toHaveBeenCalled();

    const confirmBtn = screen.getByRole('button', { name: 'Setuju & Mulai' });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole('checkbox'));
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    expect(startSessionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'riset-uji',
        consent: { version: 'v1' },
        metadata: { respondentName: 'Sari' },
      }),
    );
    expect(pushMock).toHaveBeenCalledWith('/i/riset-uji/run');
  });

  it('intercepts Start with a bottom Drawer on mobile/Android viewports', async () => {
    setViewportWidth(390);
    const user = userEvent.setup();
    startSessionMock.mockClear();
    pushMock.mockClear();

    render(<ConsentForm {...baseProps} />);

    expect(screen.queryByText('Setuju direkam.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mulai' }));

    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument();
    expect(screen.getByText('Persetujuan Perekaman')).toBeInTheDocument();
    expect(screen.getByText('Setuju direkam.')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Setuju & Mulai' }));

    expect(startSessionMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith('/i/riset-uji/run');
  });

  it('closes the mobile consent Drawer when clicking outside on the overlay', async () => {
    setViewportWidth(390);
    const user = userEvent.setup();
    render(<ConsentForm {...baseProps} />);

    await user.click(screen.getByRole('button', { name: 'Mulai' }));
    expect(await screen.findByText('Persetujuan Perekaman')).toBeInTheDocument();

    const viewport = document.querySelector('[data-slot="drawer-viewport"]');
    expect(viewport).toHaveClass('pointer-events-none');
    expect(viewport).not.toHaveClass('data-[modal=true]:pointer-events-auto');

    const overlay = document.querySelector('[data-slot="drawer-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay!);

    await waitFor(() => {
      expect(screen.queryByText('Persetujuan Perekaman')).not.toBeInTheDocument();
    });
  });

  it('blocks consent overlay and shows inline Zod FieldError when respondent name exceeds 80 chars', async () => {
    const user = userEvent.setup();
    render(<ConsentForm {...baseProps} collectRespondentName={true} />);

    const input = screen.getByLabelText('Nama panggilan (opsional)');
    fireEvent.change(input, { target: { value: 'a'.repeat(85) } });
    fireEvent.blur(input);

    expect(await screen.findByText('Nama panggilan maksimal 80 karakter.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mulai' }));
    expect(screen.queryByText('Persetujuan Perekaman')).not.toBeInTheDocument();
  });

  it('highlights Resume without rendering competing Start button until explicitly expanded', async () => {
    const user = userEvent.setup();
    render(<ConsentForm {...baseProps} existingSessionState="in_progress" />);

    expect(screen.getByRole('button', { name: 'Lanjutkan Wawancara' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mulai' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Isi sesi baru dari awal' }));
    expect(screen.getByRole('button', { name: 'Mulai' })).toBeInTheDocument();
  });

  it('shows completion summary notice initially with Buat wawancara mu sendiri drawer, and hides them when starting fresh', async () => {
    const user = userEvent.setup();
    render(<ConsentForm {...baseProps} existingSessionState="completed" />);

    expect(screen.getByText('Wawancara sudah diselesaikan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lihat Halaman Selesai' })).toHaveAttribute(
      'href',
      '/i/riset-uji/done',
    );
    const createOwnBtn = screen.getByRole('button', { name: 'Buat wawancara mu sendiri' });
    expect(createOwnBtn).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mulai' })).not.toBeInTheDocument();

    await user.click(createOwnBtn);
    const createAccountLink = await screen.findByRole('button', { name: 'Buat akun' });
    expect(createAccountLink).toHaveAttribute(
      'href',
      '/sign-up?redirect_url=%2Fadmin%2Finterviews%2Fnew',
    );
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Buat akun' })).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Isi sesi baru dari awal' }));

    expect(screen.queryByText('Wawancara sudah diselesaikan')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lihat Halaman Selesai' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buat wawancara mu sendiri' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mulai' })).toBeInTheDocument();
  });

  it('renders optional numeric age field with tahun suffix, validates 1..120 bounds, and sends integer respondentAge', async () => {
    setViewportWidth(1280);
    const user = userEvent.setup();
    startSessionMock.mockClear();
    pushMock.mockClear();

    render(
      <ConsentForm
        {...baseProps}
        collectRespondentName={true}
        collectRespondentAge={true}
      />,
    );

    expect(screen.getByText('tahun')).toBeInTheDocument();
    const ageInput = screen.getByLabelText('Umur (opsional)');
    expect(ageInput).toHaveAttribute('inputmode', 'numeric');

    await user.type(ageInput, '0');
    fireEvent.blur(ageInput);
    expect(await screen.findByText('Umur harus antara 1 hingga 120 tahun.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mulai' }));
    expect(screen.queryByText('Persetujuan Perekaman')).not.toBeInTheDocument();

    await user.clear(ageInput);
    await user.type(ageInput, '23a');
    expect(ageInput).toHaveValue('23');

    await user.type(screen.getByLabelText('Nama panggilan (opsional)'), 'Dina');
    await user.click(screen.getByRole('button', { name: 'Mulai' }));
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Setuju & Mulai' }));

    expect(startSessionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { respondentName: 'Dina', respondentAge: 23 },
      }),
    );
  });

  it('defers respondent route navigation until transition midpoint when intentTransitionEnabled is true', async () => {
    vi.useFakeTimers();
    startSessionMock.mockClear();
    pushMock.mockClear();

    render(
      <IntentTransitionProvider>
        <ConsentForm {...baseProps} existingSessionState="in_progress" intentTransitionEnabled={true} />
      </IntentTransitionProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lanjutkan Wawancara' }));

    const curtain = document.querySelector('[data-slot="intent-transition-curtain"]');
    expect(curtain).toHaveAttribute('data-active', 'true');
    expect(pushMock).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(850);
    });
    expect(pushMock).toHaveBeenCalledWith('/i/riset-uji/run');

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(curtain).toHaveAttribute('data-active', 'false');
    vi.useRealTimers();
  });
});
