import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { SessionSelfieModalTrigger } from './SessionSelfieModalTrigger';

describe('SessionSelfieModalTrigger minimalist admin preview', () => {
  it('opens immediately at final aspect-ratio contour with shimmer skeleton until loaded', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <SessionSelfieModalTrigger
          selfieUrl="/api/admin/sessions/ses-1/selfie"
          downloadUrl="/api/admin/sessions/ses-1/selfie?download=1"
          alt="Selfie Budi"
          aspectRatio={0.75}
        />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: /Lihat foto selfie narasumber/i });
    expect(trigger).toHaveClass('size-10', 'max-md:size-11');
    expect(trigger.className).not.toContain('md:size-9');
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const frame = dialog.querySelector('[data-slot="shimmer-image-frame"]');
    expect(frame).toHaveStyle({ aspectRatio: '0.75' });
    expect(dialog.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();

    const img = screen.getByRole('img', { name: 'Selfie Budi' });
    expect(img).toHaveAttribute('src', '/api/admin/sessions/ses-1/selfie');
    expect(img).toHaveClass('opacity-0');

    fireEvent.load(img);
    expect(dialog.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument();
    expect(img).toHaveClass('opacity-100');

    const downloadLink = screen.getByRole('link', { name: /Unduh Foto/i });
    expect(downloadLink).toHaveAttribute('href', '/api/admin/sessions/ses-1/selfie?download=1');
    expect(downloadLink).toHaveAttribute('download');
  });
});
