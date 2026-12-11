import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  Table,
  TableActionsCell,
  TableActionsHead,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

describe('Sliding TableActionsHead & TableActionsCell', () => {
  it('hides actions off the right edge by default, slides right-to-left on hover/focus, and supports forceVisible', () => {
    const { container, rerender } = render(
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableActionsHead>
                <button type="button">Pilih Semua</button>
              </TableActionsHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Budi</TableCell>
              <TableActionsCell>
                <button type="button">Hapus</button>
              </TableActionsCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableCard>,
    );

    const card = container.querySelector('[data-slot="table-card"]');
    expect(card).toHaveClass('group/table');

    const headDrawer = container.querySelector(
      '[data-slot="table-actions-head"] [data-slot="table-actions-drawer"]',
    );
    expect(headDrawer).toHaveClass(
      'translate-x-full',
      'opacity-0',
      'group-hover/table:translate-x-0',
      'group-hover/table:opacity-100',
    );
    expect(screen.getByRole('button', { name: 'Pilih Semua' })).toBeInTheDocument();

    const rowDrawer = container.querySelector(
      '[data-slot="table-actions-cell"] [data-slot="table-actions-drawer"]',
    );
    expect(rowDrawer).toHaveClass(
      'translate-x-full',
      'opacity-0',
      'group-hover/table-row:translate-x-0',
      'group-hover/table-row:opacity-100',
    );

    rerender(
      <TableCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableActionsHead forceVisible>
                <button type="button">Pilih Semua</button>
              </TableActionsHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Budi</TableCell>
              <TableActionsCell forceVisible>
                <button type="button">Hapus</button>
              </TableActionsCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableCard>,
    );

    expect(
      container.querySelector('[data-slot="table-actions-head"] [data-slot="table-actions-drawer"]'),
    ).toHaveClass('translate-x-0', 'opacity-100');
  });
});
