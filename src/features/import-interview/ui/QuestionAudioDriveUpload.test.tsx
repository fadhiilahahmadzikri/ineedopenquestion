// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { TooltipProvider } from '@/shared/ui/tooltip';

const toastSuccessMock = vi.fn();
const uploadClientMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: vi.fn(),
  },
}));

vi.mock('../api/interview.client', async () => {
  const actual = await vi.importActual<typeof import('../api/interview.client')>(
    '../api/interview.client',
  );
  return {
    ...actual,
    uploadQuestionAudioToGoogleDriveClient: (...args: unknown[]) => uploadClientMock(...args),
  };
});

import { BuilderDestinationsProvider } from './BuilderDestinationsContext';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';
import { QuestionAudioField } from './QuestionAudioField';

const HEALTHY_DRIVE: SelectableWebhookDestination = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Google Drive Wawancara',
  platform: 'google_drive',
  maskedTarget: 'Folder: open-question-backup',
  isEnabled: true,
  credentialHealthy: true,
  meta: {
    folderName: 'open-question-backup',
    accountEmail: 'admin@example.com',
  },
};

function stubVerifyAudioOk() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          playable: true,
          previewUrl: 'https://openquestion.my.id/api/admin/media/question-audio?url=ok',
          contentType: 'audio/mpeg',
          transcriptReady: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  );
}

describe('QuestionAudioField Google Drive upload & OAuth consent flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubVerifyAudioOk();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows OAuth consent strip when Google Drive is unconnected and opens consent popup', async () => {
    const windowOpenSpy = vi.spyOn(window, 'open').mockReturnValue({} as Window);

    render(
      <TooltipProvider>
        <BuilderDestinationsProvider destinations={[]}>
          <QuestionAudioField
            questionId="p1"
            questionPrompt="Bagaimana keluhan Anda?"
            value=""
            onChange={vi.fn()}
          />
        </BuilderDestinationsProvider>
      </TooltipProvider>,
    );

    const triggerBtn = screen.getByRole('button', {
      name: 'Hubungkan Google Drive untuk unggah audio',
    });
    fireEvent.click(triggerBtn);

    const consentStrip = screen.getByText('Google Drive belum terhubung');
    expect(consentStrip).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Hubungkan Google Drive' }));

    expect(windowOpenSpy).toHaveBeenCalledTimes(1);
    const openedUrl = String(windowOpenSpy.mock.calls[0]?.[0] ?? '');
    expect(openedUrl).toContain('/api/admin/archive/google-drive/auth');
    expect(openedUrl).toContain('popup=1');
    expect(openedUrl).toContain(`folderName=${QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_FOLDER}`);
    windowOpenSpy.mockRestore();
  });

  it('updates connected state live via OAuth postMessage without resetting builder state', async () => {
    const windowOpenSpy = vi.spyOn(window, 'open').mockReturnValue({} as Window);

    render(
      <TooltipProvider>
        <BuilderDestinationsProvider destinations={[]}>
          <QuestionAudioField
            questionId="p1"
            questionPrompt="Bagaimana keluhan Anda?"
            value=""
            onChange={vi.fn()}
          />
        </BuilderDestinationsProvider>
      </TooltipProvider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Hubungkan Google Drive untuk unggah audio' }),
    );

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: {
            type: QUESTION_AUDIO_CONFIG.GDRIVE_OAUTH_MESSAGE_TYPE,
            ok: true,
            destination: HEALTHY_DRIVE,
          },
        }),
      );
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Unggah file audio ke Google Drive' }),
      ).toBeTruthy();
    });
    expect(toastSuccessMock).toHaveBeenCalledWith('Google Drive berhasil terhubung.');
    windowOpenSpy.mockRestore();
  });

  it('renders unwrapped bare round emerald granular indicator with right ambient glow during upload and auto-pastes share link', async () => {
    const onChangeMock = vi.fn();

    let resolveUpload!: (val: {
      fileId: string;
      shareUrl: string;
      fileName: string;
      folderName: string;
      destinationId: string;
      destinationName: string;
    }) => void;

    uploadClientMock.mockImplementation(
      (
        _input: unknown,
        options?: { onProgress?: (stage: string, message: string) => void },
      ) => {
        options?.onProgress?.(
          'ensuring_folder',
          "Menyiapkan folder 'wawancara' di Google Drive...",
        );
        return new Promise((resolve) => {
          resolveUpload = resolve;
        });
      },
    );

    const { container } = render(
      <TooltipProvider>
        <BuilderDestinationsProvider destinations={[HEALTHY_DRIVE]}>
          <QuestionAudioField
            questionId="p1"
            interviewId="11111111-1111-4111-8111-111111111111"
            questionPrompt="Bagaimana keluhan Anda?"
            value=""
            onChange={onChangeMock}
          />
        </BuilderDestinationsProvider>
      </TooltipProvider>,
    );

    const fileInput = screen.getByLabelText('Pilih file audio Google Drive untuk p1');
    const sampleFile = new File([new Uint8Array([0x49, 0x44, 0x33, 0x03])], 'suara.mp3', {
      type: 'audio/mpeg',
    });

    fireEvent.change(fileInput, { target: { files: [sampleFile] } });

    await waitFor(() => {
      expect(
        container.querySelector('[data-slot="question-drive-upload-progress"]'),
      ).toBeTruthy();
    });

    const progressStrip = container.querySelector('[data-slot="question-drive-upload-progress"]');
    expect(progressStrip?.getAttribute('data-shader-corner')).toBe('right');
    const shelter = container.querySelector('[data-slot="granular-shelter"]');
    expect(shelter?.getAttribute('data-shelter')).toBe('none');
    expect(container.querySelector('[data-slot="granular-corner-shader"]')).toBeNull();
    const matrix = container.querySelector('[data-slot="granular-matrix"]');
    expect(matrix?.getAttribute('data-shape')).toBe('round');
    expect(matrix?.querySelectorAll('.opacity-0').length).toBe(12);
    expect(container.textContent).toContain("Menyiapkan folder 'wawancara' di Google Drive...");

    act(() => {
      resolveUpload({
        fileId: 'driveFile999',
        shareUrl: 'https://drive.google.com/file/d/driveFile999/view',
        fileName: 'p1-123.mp3',
        folderName: 'wawancara',
        destinationId: HEALTHY_DRIVE.id,
        destinationName: HEALTHY_DRIVE.name,
      });
    });

    await waitFor(() => {
      expect(onChangeMock).toHaveBeenCalledWith(
        'https://drive.google.com/file/d/driveFile999/view',
      );
    });
  });

  it('prompts before replacing an existing audio URL and supports keeping it in Google Drive only', async () => {
    const onChangeMock = vi.fn();
    uploadClientMock.mockResolvedValue({
      fileId: 'driveFileNew55',
      shareUrl: 'https://drive.google.com/file/d/driveFileNew55/view',
      fileName: 'p1-baru.mp3',
      folderName: 'wawancara',
      destinationId: HEALTHY_DRIVE.id,
      destinationName: HEALTHY_DRIVE.name,
    });

    const { rerender } = render(
      <TooltipProvider>
        <BuilderDestinationsProvider destinations={[HEALTHY_DRIVE]}>
          <QuestionAudioField
            questionId="p1"
            interviewId="11111111-1111-4111-8111-111111111111"
            questionPrompt="Bagaimana keluhan Anda?"
            value="https://drive.google.com/file/d/existingOld1/view"
            onChange={onChangeMock}
          />
        </BuilderDestinationsProvider>
      </TooltipProvider>,
    );

    const fileInput = screen.getByLabelText('Pilih file audio Google Drive untuk p1');
    const sampleFile = new File([new Uint8Array([0x49, 0x44, 0x33, 0x03])], 'baru.mp3', {
      type: 'audio/mpeg',
    });

    fireEvent.change(fileInput, { target: { files: [sampleFile] } });

    expect(await screen.findByText('Ganti audio pertanyaan yang sekarang?')).toBeInTheDocument();
    expect(onChangeMock).not.toHaveBeenCalled();

    // Decline replace -> keeps old question audio and leaves uploaded file safely in Google Drive
    fireEvent.click(screen.getByRole('button', { name: 'Biarkan di Drive Saja' }));
    await waitFor(() => {
      expect(screen.queryByText('Ganti audio pertanyaan yang sekarang?')).not.toBeInTheDocument();
    });
    expect(onChangeMock).not.toHaveBeenCalled();

    // Upload again and confirm replace -> replaces question field URL cleanly
    rerender(
      <TooltipProvider>
        <BuilderDestinationsProvider destinations={[HEALTHY_DRIVE]}>
          <QuestionAudioField
            questionId="p1"
            interviewId="11111111-1111-4111-8111-111111111111"
            questionPrompt="Bagaimana keluhan Anda?"
            value="https://drive.google.com/file/d/existingOld1/view"
            onChange={onChangeMock}
          />
        </BuilderDestinationsProvider>
      </TooltipProvider>,
    );

    fireEvent.change(fileInput, { target: { files: [sampleFile] } });
    expect(await screen.findByText('Ganti audio pertanyaan yang sekarang?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Ganti Audio' }));

    await waitFor(() => {
      expect(onChangeMock).toHaveBeenCalledWith(
        'https://drive.google.com/file/d/driveFileNew55/view',
      );
    });
  });
});
