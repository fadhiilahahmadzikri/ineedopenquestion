import Link from 'next/link';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnsavedNavigationProvider } from '@/shared/model';
import { useBuilderUnsavedGuard } from './use-builder-unsaved-guard';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/admin/interviews/iv-1',
}));

function GuardHarness({
  unsavedChangesCount,
  onSaveNow,
}: {
  unsavedChangesCount: number;
  onSaveNow: () => Promise<boolean>;
}) {
  const guard = useBuilderUnsavedGuard({ unsavedChangesCount, onSaveNow });

  return (
    <div>
      <Link href="/admin">Kembali ke Daftar</Link>
      {guard.leavePromptOpen ? (
        <div role="alertdialog" aria-label="Simpan perubahan sekarang?">
          <button type="button" onClick={() => void guard.confirmSaveAndContinue()}>
            Simpan &amp; Lanjutkan
          </button>
          <button type="button" onClick={guard.confirmLeaveWithoutSaving}>
            Keluar Tanpa Simpan
          </button>
          <button type="button" onClick={guard.cancelLeavePrompt}>
            Tetap di Halaman Ini
          </button>
        </div>
      ) : null}
    </div>
  );
}

describe('useBuilderUnsavedGuard + UnsavedNavigationProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows normal navigation when unsavedChangesCount is 0 and prompts Save confirmation when dirty', async () => {
    const onSaveNow = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <UnsavedNavigationProvider>
        <GuardHarness unsavedChangesCount={0} onSaveNow={onSaveNow} />
      </UnsavedNavigationProvider>,
    );

    const link = screen.getByRole('link', { name: 'Kembali ke Daftar' });
    fireEvent.click(link);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    rerender(
      <UnsavedNavigationProvider>
        <GuardHarness unsavedChangesCount={3} onSaveNow={onSaveNow} />
      </UnsavedNavigationProvider>,
    );

    fireEvent.click(link);
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Simpan & Lanjutkan' }));
    await waitFor(() => {
      expect(onSaveNow).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith('/admin');
    });
  });

  it('intercepts Ctrl+R / F5 only when unsavedChangesCount > 0 and lets user leave without saving', async () => {
    const onSaveNow = vi.fn().mockResolvedValue(true);

    render(
      <UnsavedNavigationProvider>
        <GuardHarness unsavedChangesCount={1} onSaveNow={onSaveNow} />
      </UnsavedNavigationProvider>,
    );

    const keyEvent = new KeyboardEvent('keydown', { key: 'F5', cancelable: true, bubbles: true });
    window.dispatchEvent(keyEvent);

    expect(keyEvent.defaultPrevented).toBe(true);
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tetap di Halaman Ini' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onSaveNow).not.toHaveBeenCalled();
  });
});
