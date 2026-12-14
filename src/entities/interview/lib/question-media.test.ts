import { describe, expect, it } from 'vitest';
import {
  normalizePromptMediaConfig,
  resolveQuestionMediaPresentation,
  validateQuestionMediaUrl,
} from './question-media';

describe('question-media validator & presentation resolver', () => {
  it('validates Google Drive share links and blocks folder/non-HTTPS/private URLs', () => {
    const validDrive = validateQuestionMediaUrl(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view?usp=sharing',
    );
    expect(validDrive.ok).toBe(true);

    const folderDrive = validateQuestionMediaUrl(
      'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQr',
    );
    expect(folderDrive.ok).toBe(false);

    const insecureHttp = validateQuestionMediaUrl('http://example.com/video.mp4');
    expect(insecureHttp.ok).toBe(false);

    const loopback = validateQuestionMediaUrl('https://127.0.0.1/video.mp4');
    expect(loopback.ok).toBe(false);
  });

  it('resolves Google Drive videos, direct videos, YouTube, and images into agnostic player specs', () => {
    const driveVideo = resolveQuestionMediaPresentation(
      normalizePromptMediaConfig({
        url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view?usp=drive_link',
        orientation: 'landscape',
        autoRotate: true,
      }),
    );
    expect(driveVideo).toMatchObject({
      mode: 'embed',
      src: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/preview',
      providerLabel: 'Google Drive',
      orientation: 'landscape',
      autoRotate: true,
      supportsEndedEvent: false,
    });

    const driveImage = resolveQuestionMediaPresentation({
      url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
      kind: 'image',
    });
    expect(driveImage).toMatchObject({
      mode: 'image',
      src: 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQr&sz=w1600',
      providerLabel: 'Google Drive',
    });

    const directMp4 = resolveQuestionMediaPresentation({
      url: 'https://cdn.example.com/clips/intro-demo.mp4',
    });
    expect(directMp4).toMatchObject({
      mode: 'video',
      src: 'https://cdn.example.com/clips/intro-demo.mp4',
      supportsEndedEvent: true,
    });

    const youtube = resolveQuestionMediaPresentation({
      url: 'https://youtu.be/dQw4w9WgXcQ',
    });
    expect(youtube).toMatchObject({
      mode: 'embed',
      providerLabel: 'YouTube',
    });
    expect(youtube?.src).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });
});
