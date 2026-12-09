import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShimmerImage } from './shimmer-image';
import { Skeleton } from './skeleton';

describe('Skeleton & ShimmerImage', () => {
  it('renders master Skeleton with GPU directional shimmer utility class', () => {
    const { container } = render(<Skeleton className="h-4 w-32" />);
    const el = container.querySelector('[data-slot="skeleton"]');
    expect(el).toHaveClass('skeleton-shimmer', 'h-4', 'w-32');
    expect(el).not.toHaveClass('animate-pulse');
  });

  it('preserves explicit aspectRatio contour with shimmer until image loads or errors', () => {
    const { container, rerender } = render(
      <ShimmerImage src="/img/sample-a.jpg" alt="Foto contoh" aspectRatio={16 / 9} />,
    );

    const frame = container.querySelector('[data-slot="shimmer-image-frame"]');
    expect(frame).toHaveStyle({ aspectRatio: String(16 / 9) });
    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();

    const img = screen.getByRole('img', { name: 'Foto contoh' });
    expect(img).toHaveClass('opacity-0');
    fireEvent.load(img);
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument();
    expect(img).toHaveClass('opacity-100');

    rerender(
      <ShimmerImage
        src="/img/sample-broken.jpg"
        alt="Foto rusak"
        aspectRatio={1}
        errorLabel="Foto tidak ditemukan"
      />,
    );
    const brokenImg = screen.getByRole('img', { name: 'Foto rusak' });
    fireEvent.error(brokenImg);
    expect(screen.getByText('Foto tidak ditemukan')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument();
  });
});
