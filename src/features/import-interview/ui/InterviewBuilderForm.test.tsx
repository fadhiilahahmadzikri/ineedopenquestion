import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildStarterJsonTemplate } from '../model/json-template';
import { InterviewBuilderForm } from './InterviewBuilderForm';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const publishMock = vi.fn(async () => ({
  interviewId: '00000000-0000-4000-8000-000000000111',
  slug: 'survei-uji',
  status: 'published',
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('../api/interview.client', () => ({
  publishInterviewClient: (...args: unknown[]) => publishMock(...(args as [])),
}));

describe('InterviewBuilderForm real-time Zod pipeline and AlertDialog', () => {
  it('validates on blur cleanly, removes bottom Simpan Perubahan button, and confirms save via AlertDialog', async () => {
    const user = userEvent.setup();
    const initial = buildStarterJsonTemplate();

    render(
      <InterviewBuilderForm
        interviewId="00000000-0000-4000-8000-000000000111"
        initialDefinition={initial}
        availableDestinations={[]}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Simpan Perubahan' })).not.toBeInTheDocument();
    const topSaveBtn = screen.getByRole('button', { name: 'Simpan' });
    expect(topSaveBtn).toBeInTheDocument();

    const descInput = screen.getByLabelText(/Deskripsi Singkat/i);
    fireEvent.change(descInput, { target: { value: 'a'.repeat(350) } });
    fireEvent.blur(descInput);
    expect(descInput).not.toHaveAttribute('aria-invalid', 'true');

    const titleInput = screen.getByLabelText(/Judul Wawancara/i);
    await user.clear(titleInput);
    expect(screen.queryByText('Judul wawancara wajib diisi.')).not.toBeInTheDocument();

    fireEvent.blur(titleInput);
    expect(await screen.findByText('Judul wawancara wajib diisi.')).toBeInTheDocument();
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');

    await user.type(titleInput, 'Survei Uji Baru');
    expect(screen.queryByText('Judul wawancara wajib diisi.')).not.toBeInTheDocument();

    await user.click(topSaveBtn);
    expect(publishMock).not.toHaveBeenCalled();
    expect(await screen.findByText('Simpan perubahan?')).toBeInTheDocument();

    const dialogButtons = screen.getAllByRole('button', { name: 'Simpan' });
    const confirmButton = dialogButtons[dialogButtons.length - 1]!;
    await user.click(confirmButton);

    expect(publishMock).toHaveBeenCalledTimes(1);
  });
});
