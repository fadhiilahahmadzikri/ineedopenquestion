import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './button';
import {
  BulkSelectionTopper,
  ExpandableTopperTitle,
  Topper,
  TopperBody,
  TopperContent,
  TopperHeader,
  TopperTitle,
} from './topper';

describe('Topper master primitive', () => {
  it('renders an inverted top-down drawer with swipeDirection="up" and handle', () => {
    render(
      <Topper open>
        <TopperContent>
          <TopperHeader>
            <TopperTitle>Navigasi Milestone</TopperTitle>
          </TopperHeader>
          <TopperBody>
            <p>Isi jalur milestone vertikal.</p>
          </TopperBody>
        </TopperContent>
      </Topper>,
    );

    const popup = document.querySelector('[data-slot="topper-content"]');
    expect(popup).toHaveAttribute('data-swipe-direction', 'up');
    expect(popup?.className).toContain('rounded-b-2xl');
    expect(document.querySelector('[data-slot="drawer-swipe-handle"]')).toBeInTheDocument();
    expect(screen.getByText('Isi jalur milestone vertikal.')).toBeInTheDocument();
  });

  it('opens full wrapped title in Topper when clicking an ExpandableTopperTitle', async () => {
    const user = userEvent.setup();
    const longTitle = 'Evaluasi Pengalaman Layanan Kesehatan Primer dan Rawat Jalan 2026';

    render(<ExpandableTopperTitle title={longTitle} subtitle="/i/evaluasi-klinik" />);

    const trigger = screen.getByRole('button', { name: `Lihat judul lengkap: ${longTitle}` });
    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByText('/i/evaluasi-klinik')).toBeInTheDocument();
    });
    expect(screen.getAllByText(longTitle).length).toBeGreaterThanOrEqual(2);
  });

  it('renders non-blocking BulkSelectionTopper with toggle select-all alongside footer actions', async () => {
    const user = userEvent.setup();
    const onToggleSelectAll = vi.fn();
    const onCancel = vi.fn();

    const { rerender } = render(
      <BulkSelectionTopper
        open
        summaryLabel="2 pertanyaan dipilih"
        allSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        onCancel={onCancel}
      >
        <Button type="button" variant="secondary">
          Ubah ke Nonaktif
        </Button>
      </BulkSelectionTopper>,
    );

    expect(document.querySelector('[data-slot="drawer-overlay"]')).not.toBeInTheDocument();
    expect(screen.getByText('2 pertanyaan dipilih')).toBeInTheDocument();

    const footerActions = document.querySelector('[data-slot="bulk-selection-actions"]')!;
    expect(footerActions).toBeInTheDocument();
    expect(footerActions).toHaveClass('flex', 'flex-col');
    expect(footerActions).toContainElement(screen.getByRole('button', { name: 'Ubah ke Nonaktif' }));
    const selectAllBtn = screen.getByRole('button', { name: 'Pilih Semua' });
    const cancelBtn = screen.getByRole('button', { name: 'Batalkan' });
    expect(footerActions).toContainElement(selectAllBtn);
    expect(footerActions).toContainElement(cancelBtn);
    const renderedButtons = Array.from(footerActions.querySelectorAll('button'));
    expect(renderedButtons[renderedButtons.length - 1]).toBe(cancelBtn);

    await user.click(selectAllBtn);
    expect(onToggleSelectAll).toHaveBeenCalledTimes(1);

    await user.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(
      <BulkSelectionTopper
        open
        summaryLabel="2 pertanyaan dipilih"
        allSelected
        onToggleSelectAll={onToggleSelectAll}
        onCancel={onCancel}
      >
        <Button type="button" variant="secondary">
          Ubah ke Nonaktif
        </Button>
      </BulkSelectionTopper>,
    );

    expect(footerActions).toContainElement(screen.getByRole('button', { name: 'Lepas Semua' }));
  });
});
