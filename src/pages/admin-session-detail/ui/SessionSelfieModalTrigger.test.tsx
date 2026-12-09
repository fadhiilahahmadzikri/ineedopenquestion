import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { SessionSelfieModalTrigger } from './SessionSelfieModalTrigger';

describe('SessionSelfieModalTrigger minimalist admin preview', () => {
  it('renders single icon trigger with tooltip and opens bare selfie modal when clicked', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <SessionSelfieModalTrigger
          selfieUrl="/api/admin/sessions/ses-1/selfie"
          alt="Selfie Budi"
        />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: /Lihat foto selfie narasumber/i });
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'Selfie Budi' });
    expect(img).toHaveAttribute('src', '/api/admin/sessions/ses-1/selfie');
    expect(screen.queryByText(/Dokumentasi Foto Selfie/i)).not.toBeInTheDocument();
  });
});
