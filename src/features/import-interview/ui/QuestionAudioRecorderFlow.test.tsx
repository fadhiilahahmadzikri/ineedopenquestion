// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { BuilderSessionProviders } from './BuilderSessionProviders';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';
import { QuestionAudioField } from './QuestionAudioField';

const preprocessClientMock = vi.fn();
const uploadClientMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../api/interview.client', async () => {
  const actual = await vi.importActual<typeof import('../api/interview.client')>(
    '../api/interview.client',
  );
  return {
    ...actual,
    preprocessQuestionAudioClient: (...args: unknown[]) => preprocessClientMock(...args),
    uploadQuestionAudioToGoogleDriveClient: (...args: unknown[]) => uploadClientMock(...args),
  };
});

const HEALTHY_DRIVE: SelectableWebhookDestination = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Google Drive Wawancara',
  platform: 'google_drive',
  maskedTarget: 'Folder: open-question-backup',
  isEnabled: true,
  credentialHealthy: true,
};

function createDecodedAudioBufferMock(): AudioBuffer {
  const sampleRate = 16_000;
  const pcm = new Float32Array(sampleRate * 3);
  for (let i = Math.round(1.0 * sampleRate); i < Math.round(2.0 * sampleRate); i++) {
    pcm[i] = 0.4 * Math.sin((2 * Math.PI * 650 * i) / sampleRate);
  }
  return {
    duration: 3,
    length: pcm.length,
    numberOfChannels: 1,
    sampleRate,
    getChannelData: () => pcm,
  } as unknown as AudioBuffer;
}

describe('QuestionAudioField in-app recorder dock & Silero/spectral workbench flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ playable: true, previewUrl: 'https://openquestion.my.id/ok', transcriptReady: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );
    vi.stubGlobal(
      'AudioContext',
      class MockAudioContext {
        decodeAudioData = vi.fn().mockResolvedValue(createDecodedAudioBufferMock());
        close = vi.fn().mockResolvedValue(undefined);
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mounts recorder dock inside TTS panel with Tab/Mic switch, loads local file into auto-cut workbench, and sends MP3 to Drive', async () => {
    const onChangeMock = vi.fn();

    preprocessClientMock.mockResolvedValue({
      blob: new Blob([new Uint8Array([0x49, 0x44, 0x33, 0x04])], { type: 'audio/mpeg' }),
      filename: 'p1-trimmed.mp3',
      mimeType: 'audio/mpeg',
      durationMs: 1120,
    });

    uploadClientMock.mockResolvedValue({
      fileId: 'driveFileTrimmed1',
      shareUrl: 'https://drive.google.com/file/d/driveFileTrimmed1/view',
      fileName: 'p1-trimmed.mp3',
      folderName: 'wawancara',
      destinationId: HEALTHY_DRIVE.id,
      destinationName: HEALTHY_DRIVE.name,
    });

    render(
      <TooltipProvider>
        <BuilderSessionProviders destinations={[HEALTHY_DRIVE]}>
          <QuestionAudioField
            questionId="p1"
            interviewId="11111111-1111-4111-8111-111111111111"
            questionPrompt="Bagaimana keadaan hari ini?"
            value=""
            onChange={onChangeMock}
          />
        </BuilderSessionProviders>
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Buat audio lewat Google TTS' }));

    expect(screen.getByRole('button', { name: 'Audio Tab' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mikrofon' })).toBeTruthy();

    const localInput = screen.getByLabelText('Pilih file audio lokal untuk dipotong pada p1');
    const wavFile = new File([new Uint8Array([0x52, 0x49, 0x46, 0x46])], 'sample.wav', {
      type: 'audio/wav',
    });

    await act(async () => {
      fireEvent.change(localInput, { target: { files: [wavFile] } });
    });

    await waitFor(() => {
      expect(screen.getByText('Pra-Pemrosesan Audio')).toBeTruthy();
    });

    expect(screen.getByRole('button', { name: /Unduh MP3/i })).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Kirim ke Google Drive' }));
    });

    await waitFor(() => {
      expect(preprocessClientMock).toHaveBeenCalledTimes(1);
      expect(uploadClientMock).toHaveBeenCalledTimes(1);
      expect(onChangeMock).toHaveBeenCalledWith(
        'https://drive.google.com/file/d/driveFileTrimmed1/view',
      );
    });
  });
});
