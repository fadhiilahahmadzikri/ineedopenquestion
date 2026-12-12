import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_MASCOT_CONFIG } from '@/shared/config';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { MascotStudioWorkspace } from './MascotStudioWorkspace';

describe('MascotStudioWorkspace', () => {
  it('renders Lego tabs, ScrubFields without raw range sliders, and emits Angry color patches', () => {
    const onPatch = vi.fn();
    const onSave = vi.fn();

    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent flush showCloseButton={false}>
          <MascotStudioWorkspace
            draft={DEFAULT_MASCOT_CONFIG}
            isDirty
            isSaving={false}
            onPatch={onPatch}
            onRevert={vi.fn()}
            onResetDefault={vi.fn()}
            onSave={onSave}
            onImportJson={vi.fn()}
            onExportJson={vi.fn()}
            onRequestClose={vi.fn()}
          />
        </DialogContent>
      </Dialog>,
    );

    expect(document.querySelectorAll('input[type="range"]')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Tint Tubuh Angry: Crimson Fury' }));
    expect(onPatch).toHaveBeenCalledWith({ angryBodyColor: '#EF4444' });

    fireEvent.click(screen.getByRole('tab', { name: 'Suara & Uji' }));
    expect(screen.getByRole('button', { name: 'Vanish Warp' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mic Live' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Simpan & Terapkan/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('applies curated starter preset payloads cleanly when clicked', () => {
    const onPatch = vi.fn();

    render(
      <Dialog open onOpenChange={vi.fn()}>
        <DialogContent flush showCloseButton={false}>
          <MascotStudioWorkspace
            draft={DEFAULT_MASCOT_CONFIG}
            isDirty={false}
            isSaving={false}
            onPatch={onPatch}
            onRevert={vi.fn()}
            onResetDefault={vi.fn()}
            onSave={vi.fn()}
            onImportJson={vi.fn()}
            onExportJson={vi.fn()}
            onRequestClose={vi.fn()}
          />
        </DialogContent>
      </Dialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Crimson Inferno/i }));
    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        emotion: 'angry',
        angryBodyColor: '#EF4444',
        angryBubbleColor: '#FFE4E6',
      }),
    );
  });
});
