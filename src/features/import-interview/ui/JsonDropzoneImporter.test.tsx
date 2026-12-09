import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyBuilderDraft } from '../model/builder';
import { buildStarterJsonTemplate } from '../model/json-template';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';

describe('JsonDropzoneImporter', () => {
  it('opens split template popover, validates uploaded .json files, and triggers load/publish via MoreVert menu', async () => {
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
    expect(screen.getByRole('button', { name: /Kode Diagram \(\.puml\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy AI Prompt/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Starter Lengkap/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Template Patch Audio/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Panduan Format & Skema/i })).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const validJson = JSON.stringify(buildStarterJsonTemplate(), null, 2);
    const validFile = new File([validJson], 'riset.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(screen.getByText('riset.json')).toBeInTheDocument();
    });
    expect(screen.getByText(/Siap \(4 pertanyaan/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu aksi hasil impor' }));
    await user.click(await screen.findByText('Buka di Editor Visual'));
    expect(onLoadToVisual).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Menu aksi hasil impor' }));
    await user.click(await screen.findByText('Terbitkan Wawancara'));
    expect(onPublishJson).toHaveBeenCalledTimes(1);
  });

  it('opens manual paste modal with inline validation and supports partial field patching & PUML upload reconciliation', async () => {
    const user = userEvent.setup();
    const draft = createEmptyBuilderDraft();
    draft.questions[0]!.promptAudioUrl = 'https://drive.google.com/file/d/KEEP_AUDIO/view';
    const onApplyPartialPatch = vi.fn();

    const { container } = render(
      <JsonDropzoneImporter
        currentDraft={draft}
        submitting={false}
        onLoadToVisual={vi.fn()}
        onApplyPartialPatch={onApplyPartialPatch}
        onPublishJson={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Tempel Kode Manual/i }));
    const textarea = await screen.findByLabelText('Konten teks kode wawancara');
    fireEvent.change(textarea, { target: { value: '{"schemaVersion": 1}' } });
    fireEvent.blur(textarea);

    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    const inlineError = await screen.findByRole('alert');
    expect(inlineError.textContent).toMatch(/Wajib diisi|slug/i);

    fireEvent.change(textarea, {
      target: { value: JSON.stringify(buildStarterJsonTemplate(), null, 2) },
    });
    await user.click(screen.getByRole('button', { name: /Periksa & Muat/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Ekspor \/ Patch Field/i }));
    expect(await screen.findByText(/Ekspor Selektif & Patch JSON Parsial/i)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Terapkan Patch JSON' }));
    const patchTextarea = await screen.findByLabelText('Tempel JSON patch parsial');
    fireEvent.change(patchTextarea, {
      target: {
        value: JSON.stringify([{ id: 'p1', prompt: 'Pertanyaan diperbarui via patch!' }]),
      },
    });
    await user.click(screen.getByRole('button', { name: 'Terapkan ke Draf' }));
    expect(onApplyPartialPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        questions: expect.arrayContaining([
          expect.objectContaining({ id: 'p1', prompt: 'Pertanyaan diperbarui via patch!' }),
        ]),
      }),
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pumlText = `@startuml
[*] --> p1
state "Pertanyaan pertama diperbarui" as p1 <<open>>
state "Pertanyaan kedua tetap" as p2 <<open>>
state "Pertanyaan baru dari AI" as p3_ai <<open>>
p1 --> p2
p2 --> p3_ai
p3_ai --> [*]
@enduml`;
    const pumlFile = new File([pumlText], 'revisi.puml', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [pumlFile] } });

    await waitFor(() => {
      expect(screen.getByText('revisi.puml')).toBeInTheDocument();
    });
    expect(screen.getByText('+1 baru')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menu aksi hasil impor' }));
    await user.click(await screen.findByText('Terapkan Rekonsiliasi PUML'));
    expect(onApplyPartialPatch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        questions: expect.arrayContaining([
          expect.objectContaining({
            id: 'p1',
            prompt: 'Pertanyaan pertama diperbarui',
            promptAudioUrl: 'https://drive.google.com/file/d/KEEP_AUDIO/view',
          }),
          expect.objectContaining({ id: 'p3_ai', prompt: 'Pertanyaan baru dari AI' }),
        ]),
      }),
    );
  });
});
