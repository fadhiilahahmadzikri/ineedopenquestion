import Link from 'next/link';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavigationProgressBar } from './navigation-progress-bar';
import { Spinner } from './spinner';

let mockPathname = '/';
let mockSearch = '';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

describe('Spinner & NavigationProgressBar', () => {
  afterEach(() => {
    mockPathname = '/';
    mockSearch = '';
    vi.useRealTimers();
  });

  it('renders the 12-blade iOS spinner with accessible status semantics', () => {
    render(<Spinner size="lg" />);
    const spinner = screen.getByRole('status', { name: 'Loading' });
    expect(spinner).toHaveClass('size-6');
    expect(spinner.querySelectorAll('.spinner-blade')).toHaveLength(12);
  });

  it('activates YouTube-style top loader on internal link navigation and completes when route commits', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(
      <>
        <NavigationProgressBar />
        <Link href="/admin">Ke Admin</Link>
      </>,
    );

    const bar = container.querySelector('[data-slot="navigation-progress-bar"]');
    expect(bar).toHaveClass('opacity-0');

    fireEvent.click(screen.getByRole('link', { name: 'Ke Admin' }));
    expect(bar).toHaveClass('opacity-100');

    mockPathname = '/admin';
    rerender(
      <>
        <NavigationProgressBar />
        <Link href="/admin">Ke Admin</Link>
      </>,
    );

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(bar).toHaveClass('opacity-0');
  });
});
