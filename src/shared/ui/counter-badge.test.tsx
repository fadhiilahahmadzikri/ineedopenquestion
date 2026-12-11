import { ArchiveIcon } from 'lucide-react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CounterBadge, CounterBadgeAnchor } from './counter-badge';

describe('CounterBadge & CounterBadgeAnchor', () => {
  it('renders nothing when count is zero or negative', () => {
    const { container } = render(
      <CounterBadgeAnchor count={0}>
        <button type="button" aria-label="Arsip Wawancara">
          <ArchiveIcon aria-hidden="true" />
        </button>
      </CounterBadgeAnchor>,
    );

    expect(container.querySelector('[data-slot="counter-badge"]')).toBeNull();
  });

  it('renders single/double digit counts and WhatsApp 99+ cap cleanly', () => {
    const { rerender, container } = render(
      <CounterBadgeAnchor count={7}>
        <button type="button" aria-label="Arsip Wawancara (7)">
          <ArchiveIcon aria-hidden="true" />
        </button>
      </CounterBadgeAnchor>,
    );

    const badge = container.querySelector('[data-slot="counter-badge"]');
    expect(badge).not.toBeNull();
    expect(badge).toHaveTextContent('7');
    expect(badge).toHaveAttribute('aria-hidden', 'true');
    expect(badge).not.toHaveAttribute('data-capped');

    rerender(
      <CounterBadgeAnchor count={100}>
        <button type="button" aria-label="Arsip Wawancara (99+)">
          <ArchiveIcon aria-hidden="true" />
        </button>
      </CounterBadgeAnchor>,
    );

    const cappedBadge = container.querySelector('[data-slot="counter-badge"]');
    expect(cappedBadge).toHaveTextContent('99+');
    expect(cappedBadge).toHaveAttribute('data-capped', 'true');
  });

  it('supports non-decorative inline mode', () => {
    render(<CounterBadge count={14} position="inline" tone="neutral" decorative={false} />);
    expect(screen.getByText('14')).not.toHaveAttribute('aria-hidden', 'true');
  });
});
