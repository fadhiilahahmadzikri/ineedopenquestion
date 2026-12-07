import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { ExportResponsesPopover } from './ExportResponsesPopover';

describe('ExportResponsesPopover', () => {
  it('opens a popover with scoped CSV and JSON export links when clicked', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <ExportResponsesPopover interviewId="11111111-1111-4111-8111-111111111111" />
      </TooltipProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Unduh data jawaban' });
    await user.click(trigger);

    const csvLink = screen.getByRole('link', { name: /Excel \(\.csv\)/i });
    const jsonLink = screen.getByRole('link', { name: /Data Mentah \(\.json\)/i });

    expect(csvLink).toHaveAttribute(
      'href',
      '/api/admin/export?interviewId=11111111-1111-4111-8111-111111111111&format=csv',
    );
    expect(jsonLink).toHaveAttribute(
      'href',
      '/api/admin/export?interviewId=11111111-1111-4111-8111-111111111111&format=json',
    );
  });
});
