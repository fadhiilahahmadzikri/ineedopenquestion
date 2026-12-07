import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildStarterJsonTemplate } from '../model/json-template';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';

describe('JsonDropzoneImporter', () => {
  it('opens template popover, validates uploaded .json files, and triggers load/publish', async () => {
    const user = userEvent.setup();
    const onLoadToVisual = vi.fn();
    const onPublishJson = vi.fn(async () => {});

    const { container } = render(
      <JsonDropzoneImporter
        submitting={false}
        onLoadToVisual={onLoadToVisual}
        onPublishJson={onPublishJson}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Unduh Template/i }));
    expect(screen.getByRole('button', { name: /Panduan Format & Skema/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Contoh Template JSON/i })).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const validJson = JSON.stringify(buildStarterJsonTemplate(), null, 2);
    const validFile = new File([validJson], 'riset.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByText('Contoh Survei Pengalaman Pengguna')).toBeInTheDocument();
    });
    expect(screen.getByText('riset.json')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Buka di Editor Visual/i }));
    expect(onLoadToVisual).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Terbitkan Wawancara/i }));
    expect(onPublishJson).toHaveBeenCalledTimes(1);
  });

  it('shows inline field validation error below JSON editor on blur and clears cleanly when valid', async () => {
    const user = userEvent.setup();
    render(
      <JsonDropzoneImporter
        submitting={false}
        onLoadToVisual={vi.fn()}
        onPublishJson={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Tempel teks JSON secara manual/i }));
    const textarea = screen.getByPlaceholderText('{"schemaVersion": 1, ...}');
    fireEvent.change(textarea, { target: { value: '{"schemaVersion": 1}' } });
    fireEvent.blur(textarea);

    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    const inlineError = await screen.findByRole('alert');
    expect(inlineError.textContent).toMatch(/Wajib diisi|slug/i);

    fireEvent.change(textarea, {
      target: { value: JSON.stringify(buildStarterJsonTemplate(), null, 2) },
    });
    expect(textarea).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Periksa Teks JSON' }));
    expect(screen.getByText('Contoh Survei Pengalaman Pengguna')).toBeInTheDocument();
  });
});
