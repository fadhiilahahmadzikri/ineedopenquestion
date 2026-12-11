import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './empty';

describe('Empty shared component', () => {
  it('renders ambient backdrop glow and ForgedEmblem orb when EmptyMedia variant="emblem"', () => {
    const { container } = render(
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="emblem" emblemLabel="Emblem kosong" />
          <EmptyTitle>Belum ada wawancara</EmptyTitle>
          <EmptyDescription>Tambahkan wawancara pertama Anda.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <button type="button">Buat Wawancara</button>
        </EmptyContent>
      </Empty>,
    );

    expect(container.querySelector('[data-slot="empty-ambient"]')).toBeInTheDocument();
    const emblem = screen.getByRole('img', { name: 'Emblem kosong' });
    expect(emblem).toHaveAttribute('data-object', 'orb');
    expect(emblem).toHaveStyle({ width: '96px', height: '96px' });
    expect(screen.getByText('Belum ada wawancara')).toBeInTheDocument();
  });

  it('supports disabling ambient glow and overriding emblem object to aperture', () => {
    const { container } = render(
      <Empty ambient={false}>
        <EmptyHeader>
          <EmptyMedia
            variant="emblem"
            emblemObject="aperture"
            emblemSize="sm"
            emblemLabel="Emblem aperture"
          />
          <EmptyTitle>Kosong</EmptyTitle>
        </EmptyHeader>
      </Empty>,
    );

    expect(container.querySelector('[data-slot="empty-ambient"]')).toBeNull();
    const emblem = screen.getByRole('img', { name: 'Emblem aperture' });
    expect(emblem).toHaveAttribute('data-object', 'aperture');
    expect(emblem).toHaveStyle({ width: '60px', height: '60px' });
  });
});
