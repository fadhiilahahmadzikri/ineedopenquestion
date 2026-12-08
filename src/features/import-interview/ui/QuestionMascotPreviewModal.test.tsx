import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QuestionMascotPreviewModal } from './QuestionMascotPreviewModal';

describe('QuestionMascotPreviewModal', () => {
  it('mounts mascot inside container-positioned stage inside dialog so it never shifts bottom-right', () => {
    render(
      <QuestionMascotPreviewModal
        open
        onOpenChange={() => {}}
        audioUrl="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view"
        srt="1\n00:00:00,000 --> 00:00:02,000\nHalo, apa kabar Anda hari ini?"
        fallbackPrompt="Halo, apa kabar Anda hari ini?"
      />,
    );

    const stage = document.querySelector('[data-slot="retro-ghost-stage"]');
    expect(stage).not.toBeNull();
    expect(stage).toHaveClass('relative');

    const sprite = screen.getByRole('img', { name: 'Pratinjau maskot membacakan pertanyaan' });
    expect(sprite).toHaveClass('absolute');
    expect(sprite).not.toHaveClass('fixed');
    expect(screen.getByText('Halo,')).toBeInTheDocument();
    expect(screen.getByText('ini?')).toBeInTheDocument();
  });
});
