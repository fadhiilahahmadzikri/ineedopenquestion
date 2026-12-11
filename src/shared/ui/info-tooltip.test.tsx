import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { InfoTooltip } from './info-tooltip';

describe('InfoTooltip shared primitive', () => {
  it('opens and toggles concise tooltip content on tap/click with accessible button label', async () => {
    const user = userEvent.setup();
    render(
      <InfoTooltip
        label="Info batas ZIP"
        content="Batas ukuran tiap bagian ZIP adalah 9.00 MB."
      />,
    );

    expect(screen.queryByText('Batas ukuran tiap bagian ZIP adalah 9.00 MB.')).not.toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: 'Info batas ZIP' });
    await user.click(trigger);

    expect(
      await screen.findByText('Batas ukuran tiap bagian ZIP adalah 9.00 MB.'),
    ).toBeInTheDocument();
  });
});
