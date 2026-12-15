import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InterviewHeader } from './InterviewHeader';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('InterviewHeader', () => {
  it('renders YouTube-style top-edge progress bar fixed above the navbar', () => {
    const { container } = render(
      <InterviewHeader
        slug="demo"
        locale="id-ID"
        percent={64}
        previousQuestionId="q1"
        currentQuestionId="q2"
        visitedQuestions={[
          { id: 'q1', prompt: 'Pertanyaan 1', answered: true },
          { id: 'q2', prompt: 'Pertanyaan 2', answered: false },
        ]}
        isEditing={false}
        onGoBack={vi.fn()}
        onSelectQuestion={vi.fn()}
      />,
    );

    const progress = screen.getByRole('progressbar');
    expect(progress).toHaveAttribute('aria-valuenow', '64');
    expect(progress.className).toContain('fixed');
    expect(progress.className).toContain('top-0');

    const header = container.querySelector('header');
    expect(header?.firstElementChild).toBe(progress);
  });
});
