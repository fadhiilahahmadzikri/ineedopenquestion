import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog';
import { ConfirmActionDialog } from './confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog';

describe('Clerk nested tray-and-card Dialog & AlertDialog shell', () => {
  it('wraps body content inside a full-rounded inner card above the outer tray DialogFooter', () => {
    render(
      <Dialog open>
        <DialogContent flush>
          <DialogHeader>
            <DialogTitle>Edit Pertanyaan</DialogTitle>
            <DialogDescription>Deskripsi</DialogDescription>
          </DialogHeader>
          <div>Konten Utama</div>
          <DialogFooter>
            <button type="button">Selesai</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    const tray = document.querySelector('[data-slot="dialog-content"]');
    const card = document.querySelector('[data-slot="dialog-card"]');
    const footer = document.querySelector('[data-slot="dialog-footer"]');

    expect(tray).toHaveClass('bg-surface-tray', 'rounded-2xl', 'p-1.5');
    expect(card).toHaveClass('bg-card', 'rounded-xl');
    expect(card?.textContent).toContain('Konten Utama');
    expect(card?.contains(footer)).toBe(false);
    expect(tray?.contains(footer)).toBe(true);
    expect(screen.getByRole('button', { name: 'Selesai' })).toBeInTheDocument();
  });

  it('preserves form wrappers around both the inner rounded card and DialogFooter', () => {
    render(
      <Dialog open>
        <DialogContent flush>
          <form aria-label="Form Modal">
            <DialogHeader>
              <DialogTitle>Form Title</DialogTitle>
            </DialogHeader>
            <DialogFooter>
              <button type="submit">Simpan</button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>,
    );

    const form = screen.getByRole('form', { name: 'Form Modal' });
    const card = document.querySelector('[data-slot="dialog-card"]');
    const footer = document.querySelector('[data-slot="dialog-footer"]');

    expect(form.contains(card)).toBe(true);
    expect(form.contains(footer)).toBe(true);
    expect(card?.contains(footer)).toBe(false);
  });

  it('renders AlertDialogContent with inner rounded card hovering over outer tray AlertDialogFooter', () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi</AlertDialogTitle>
            <AlertDialogDescription>Lanjutkan?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );

    const tray = document.querySelector('[data-slot="alert-dialog-content"]');
    const card = document.querySelector('[data-slot="alert-dialog-card"]');
    const footer = document.querySelector('[data-slot="alert-dialog-footer"]');

    expect(tray).toHaveClass('bg-surface-tray', 'rounded-2xl', 'p-1.5');
    expect(card).toHaveClass('bg-card', 'rounded-xl');
    expect(card?.contains(footer)).toBe(false);
    expect(tray?.contains(footer)).toBe(true);
  });

  it('hugs content width and allows wrapping for multi-button ConfirmActionDialog with backupAction', () => {
    render(
      <ConfirmActionDialog
        open
        onOpenChange={() => {}}
        title='Hapus permanen sesi "Sumanto"?'
        description="Semua data akan dihapus permanen."
        confirmLabel="Hapus Permanen"
        variant="destructive"
        backupAction={{
          label: 'Backup & Hapus',
          onConfirmWithBackup: () => {},
        }}
        onConfirm={() => {}}
      />,
    );

    const tray = document.querySelector('[data-slot="alert-dialog-content"]');
    const footer = document.querySelector('[data-slot="alert-dialog-footer"]');

    expect(tray).toHaveAttribute('data-size', 'default');
    expect(tray).toHaveClass('w-fit');
    expect(footer).toHaveClass('sm:flex-wrap');
    expect(screen.getByRole('button', { name: 'Batal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Backup & Hapus' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus Permanen' })).toBeInTheDocument();
  });
});
