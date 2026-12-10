import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KpiRadialTile } from './kpi-radial-tile';

describe('KpiRadialTile', () => {
  it('renders Recharts radial gauge percentage, completed/total counter, and branch note', () => {
    const { container } = render(
      <KpiRadialTile
        label="Progres Jawaban"
        completed={20}
        total={31}
        unitLabel="jawaban"
        detailNote="Jalur cabang selesai · bank 31 soal"
      />,
    );

    expect(screen.getByText('Progres Jawaban')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByText('20 / 31')).toBeInTheDocument();
    expect(screen.getByText('jawaban')).toBeInTheDocument();
    expect(screen.getByText('Jalur cabang selesai · bank 31 soal')).toBeInTheDocument();
    expect(container.querySelector('.recharts-surface')).not.toBeNull();
  });

  it('clamps completion above 100% and safely handles zero targets', () => {
    const { rerender } = render(
      <KpiRadialTile label="Progres Jawaban" completed={12} total={10} />,
    );
    expect(screen.getByText('100%')).toBeInTheDocument();

    rerender(<KpiRadialTile label="Progres Jawaban" completed={0} total={0} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
  });
});
