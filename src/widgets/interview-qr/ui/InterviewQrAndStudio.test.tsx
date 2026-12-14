import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_QR_STUDIO_CONFIG } from '@/shared/config';
import { InterviewQrPosterCard } from './InterviewQrPosterCard';
import { QrStudioWorkspace } from './QrStudioWorkspace';

vi.mock('@/shared/ui/fluid-ambient-wave', () => ({
  FluidAmbientWave: ({ curveMode }: { curveMode?: string }) => (
    <div data-testid="fluid-ambient-wave" data-curve-mode={curveMode} />
  ),
}));

vi.mock('@/shared/ui/retro-ghost', async () => {
  const actual = await vi.importActual<typeof import('@/shared/ui/retro-ghost')>(
    '@/shared/ui/retro-ghost',
  );
  return {
    ...actual,
    RetroGhostMascot: () => <div data-testid="flying-ghost-mascot" />,
    RetroGhostMiniAvatar: () => <div data-testid="mini-ghost-avatar" />,
  };
});

vi.mock('@/features/customize-background', async () => {
  const actual = await vi.importActual<typeof import('@/features/customize-background')>(
    '@/features/customize-background',
  );
  return {
    ...actual,
    DitherBackground: () => <div data-testid="dither-background" />,
  };
});

describe('InterviewQrPosterCard & QrStudioWorkspace', () => {
  it('renders transparent rounded-dot SVG over Flame Fluid backdrop with mascot, title, and Download QR CTA', () => {
    const { container } = render(
      <InterviewQrPosterCard
        interviewTitle="Wawancara Pasien Rawat Jalan"
        slug="survei-pasien"
        qrConfig={DEFAULT_QR_STUDIO_CONFIG}
        targetUrl="https://openquestion.my.id/i/survei-pasien"
      />,
    );

    expect(screen.getByTestId('fluid-ambient-wave')).toBeInTheDocument();
    expect(screen.getByTestId('flying-ghost-mascot')).toBeInTheDocument();
    expect(screen.getByText('Wawancara Pasien Rawat Jalan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download QR/i })).toBeInTheDocument();

    const svg = container.querySelector('svg[role="img"]');
    expect(svg).not.toBeNull();
    expect(svg?.querySelectorAll('circle').length).toBeGreaterThan(20);
    expect(container.querySelector('[data-qr-ecc="H"]')).not.toBeNull();
    const brandImg = container.querySelector('img[alt]');
    expect(brandImg).not.toBeNull();
    expect(brandImg).toHaveAttribute('src', '/images/ghost-mascot.png');
    expect(container.querySelector('[data-qr-variant="page"]')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Wawancara Pasien Rawat Jalan' })).toBeInTheDocument();
  });

  it('switches poster backdrop cleanly to OKLCH Dithering mode when configured', () => {
    render(
      <InterviewQrPosterCard
        interviewTitle="Survei Klinik Utama"
        slug="klinik-utama"
        qrConfig={{
          ...DEFAULT_QR_STUDIO_CONFIG,
          backgroundType: 'dither',
        }}
        targetUrl="https://openquestion.my.id/i/klinik-utama"
      />,
    );

    expect(screen.getByTestId('dither-background')).toBeInTheDocument();
    expect(screen.queryByTestId('fluid-ambient-wave')).not.toBeInTheDocument();
  });

  it('lets admin toggle QR background & style inside QrStudioWorkspace and save changes', async () => {
    const user = userEvent.setup();
    const onPatch = vi.fn();
    const onSave = vi.fn();

    render(
      <QrStudioWorkspace
        draft={DEFAULT_QR_STUDIO_CONFIG}
        isDirty
        isSaving={false}
        onPatch={onPatch}
        onRevert={vi.fn()}
        onResetDefault={vi.fn()}
        onSave={onSave}
        onRequestClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/Kontras \d+\.\d:1/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dithering OKLCH' }));
    expect(onPatch).toHaveBeenCalledWith({ backgroundType: 'dither' });

    await user.click(screen.getByRole('button', { name: 'Kotak' }));
    expect(onPatch).toHaveBeenCalledWith({ dotStyle: 'square' });

    await user.click(screen.getByRole('button', { name: /Simpan & Terapkan/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
