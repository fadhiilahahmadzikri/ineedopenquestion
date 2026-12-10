import Link from 'next/link';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SnackBar, SnackBarAction, SnackBarDivider } from './snack-bar';

describe('SnackBar master toolbar', () => {
  it('renders Clerk tray-and-card dock with nav, secondary, filled primary action, and divider', async () => {
    const user = userEvent.setup();
    const onPrev = vi.fn();
    const onEdit = vi.fn();
    const onShare = vi.fn();
    const onNext = vi.fn();

    render(
      <SnackBar visibility="compact" aria-label="Navigasi bagian wawancara">
        <SnackBarAction variant="nav" aria-label="Bagian sebelumnya" disabled onClick={onPrev}>
          {'<'}
        </SnackBarAction>
        <SnackBarAction variant="secondary" aria-label="Impor & Patch Massal" onClick={onEdit}>
          Edit
        </SnackBarAction>
        <SnackBarDivider />
        <SnackBarAction variant="primary" fill onClick={onShare}>
          Bagikan
        </SnackBarAction>
        <SnackBarAction variant="nav" aria-label="Bagian berikutnya" onClick={onNext}>
          {'>'}
        </SnackBarAction>
      </SnackBar>,
    );

    const shell = document.querySelector('[data-slot="snack-bar"]');
    expect(shell).toHaveClass('bg-surface-tray/95', 'lg:hidden', 'fixed');
    expect(screen.getByRole('toolbar', { name: 'Navigasi bagian wawancara' })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="snack-bar-divider"]')).toBeInTheDocument();

    const prevBtn = screen.getByRole('button', { name: 'Bagian sebelumnya' });
    expect(prevBtn).toBeDisabled();

    const shareBtn = screen.getByRole('button', { name: 'Bagikan' });
    expect(shareBtn).toHaveClass('flex-1', 'h-11', 'bg-primary');

    await user.click(screen.getByRole('button', { name: 'Impor & Patch Massal' }));
    await user.click(shareBtn);
    await user.click(screen.getByRole('button', { name: 'Bagian berikutnya' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrev).not.toHaveBeenCalled();
  });

  it('supports custom anchor rendering and above-bar vertical offset', () => {
    render(
      <SnackBar visibility="always" offsetBottom="above-bar">
        <SnackBarAction
          variant="primary"
          fill
          render={<Link href="/admin/interviews/new" />}
        >
          Buat Baru
        </SnackBarAction>
      </SnackBar>,
    );

    const shell = document.querySelector('[data-slot="snack-bar"]');
    expect(shell?.className).toContain('bottom-[calc(4.75rem');
    expect(screen.getByRole('link', { name: 'Buat Baru' })).toHaveAttribute(
      'href',
      '/admin/interviews/new',
    );
  });
});
