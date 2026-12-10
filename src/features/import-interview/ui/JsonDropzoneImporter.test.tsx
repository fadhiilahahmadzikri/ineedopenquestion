import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyBuilderDraft } from '../model/builder';
import { buildStarterJsonTemplate } from '../model/json-template';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';

describe('JsonDropzoneImporter', () => {
  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });
  });

  it('starts with an empty dropzone, opens template popover, validates uploaded .json, and offers direct Muat ke Draf Editor without publish/copy clutter', async () => {
    const user = userEvent.setup();
    const draft = createEmptyBuilderDraft();
    const onLoadToVisual = vi.fn();

    const { container } = render(
      <JsonDropzoneImporter
        currentDraft={draft}
        submitting={false}
        onLoadToVisual={onLoadToVisual}
        onApplyPartialPatch={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Siap dimuat/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Terbitkan Wawancara')).not.toBeInTheDocument();
    expect(screen.queryByText('Salin Teks JSON')).not.toBeInTheDocument();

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
    expect(screen.getByText(/Siap dimuat \(4 pertanyaan/i)).toBeInTheDocument();
    expect(screen.queryByText('Terbitkan Wawancara')).not.toBeInTheDocument();
    expect(screen.queryByText('Salin Teks JSON')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Muat ke Draf Editor' }));
    expect(onLoadToVisual).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Bersihkan' }));
    expect(screen.queryByText('riset.json')).not.toBeInTheDocument();
  });

  it('folds top import actions inside a mobile Morpher menu on Android and supports patch + PUML reconciliation', async () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 390,
    });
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
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Opsi impor, patch & template' }));
    expect(await screen.findByRole('menuitem', { name: 'Ekspor / Patch Field' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Tempel Kode Manual' }));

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

    await user.click(screen.getByRole('button', { name: 'Opsi impor, patch & template' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Ekspor / Patch Field' }));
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
    await user.click(screen.getByRole('button', { name: /Ringkasan Perubahan/i }));
    expect(screen.getByText('+1 baru')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Terapkan Perubahan PUML' }));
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
