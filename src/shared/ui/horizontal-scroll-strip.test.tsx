import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HorizontalScrollStrip } from './horizontal-scroll-strip';

describe('HorizontalScrollStrip', () => {
  it('renders scrollbar-free horizontal strip and animated left/right chevron cues on overflow', async () => {
    const user = userEvent.setup();
    const scrollByMock = vi.fn();

    const { container } = render(
      <HorizontalScrollStrip
        fadeSurface="card"
        stripSlotName="test-scroll-strip"
        leftCueAriaLabel="Geser filter ke kiri"
        rightCueAriaLabel="Geser filter ke kanan"
      >
        <div className="flex w-max flex-nowrap gap-2">
          <button type="button" aria-pressed="true">
            Semua
          </button>
          <button type="button" aria-pressed="false">
            Posisi &amp; Layout
          </button>
          <button type="button" aria-pressed="false">
            Node &amp; Jalur
          </button>
        </div>
      </HorizontalScrollStrip>,
    );

    const strip = container.querySelector('[data-slot="test-scroll-strip"]') as HTMLElement;
    expect(strip).not.toBeNull();
    expect(strip.className).toContain('no-scrollbar');
    expect(strip.className).toContain('overflow-x-auto');

    let currentScrollLeft = 0;
    Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 240 });
    Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 520 });
    Object.defineProperty(strip, 'scrollLeft', {
      configurable: true,
      get: () => currentScrollLeft,
      set: (val: number) => {
        currentScrollLeft = val;
      },
    });
    strip.scrollBy = scrollByMock;

    fireEvent.scroll(strip);

    const rightBtn = await screen.findByRole('button', { name: 'Geser filter ke kanan' });
    await user.click(rightBtn);
    expect(scrollByMock).toHaveBeenCalledWith({ left: 160, behavior: 'smooth' });

    currentScrollLeft = 100;
    fireEvent.scroll(strip);

    const leftBtn = await screen.findByRole('button', { name: 'Geser filter ke kiri' });
    await user.click(leftBtn);
    expect(scrollByMock).toHaveBeenCalledWith({ left: -160, behavior: 'smooth' });
  });
});
