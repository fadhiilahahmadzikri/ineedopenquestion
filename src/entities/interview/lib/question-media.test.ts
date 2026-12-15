import { describe, expect, it } from 'vitest';
import { makePostMediaAudioId, parsePostMediaAudioId } from '../model/media-node';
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

    const youtubeNocookie = resolveQuestionMediaPresentation({
      url: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    });
    expect(youtubeNocookie).toMatchObject({
      mode: 'embed',
      providerLabel: 'YouTube',
    });
    expect(youtubeNocookie?.src).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const youtubeMusic = resolveQuestionMediaPresentation({
      url: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    expect(youtubeMusic).toMatchObject({
      mode: 'embed',
      providerLabel: 'YouTube',
    });
    expect(youtubeMusic?.src).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const youtubeAsImage = resolveQuestionMediaPresentation({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      kind: 'image',
    });
    expect(youtubeAsImage).toMatchObject({
      mode: 'image',
      src: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      providerLabel: 'YouTube',
    });
  });

  it('normalizes post-media closing audio config, strips orphan SRT when audio removed, and parses composite IDs', () => {
    const composite = makePostMediaAudioId('p1');
    expect(composite).toBe('p1__post_media');
    expect(parsePostMediaAudioId(composite)).toEqual({ questionId: 'p1', isPostMedia: true });
    expect(parsePostMediaAudioId('p1')).toEqual({ questionId: 'p1', isPostMedia: false });

    const withClosingAudio = normalizePromptMediaConfig({
      url: 'https://cdn.example.com/chart.png',
      kind: 'image',
      postMediaAudioUrl: '  https://cdn.example.com/closing.mp3 ',
      postMediaAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nNah, bagaimana pendapatmu?',
      revealQuestionAfterMedia: true,
    });
    expect(withClosingAudio).toMatchObject({
      postMediaAudioUrl: 'https://cdn.example.com/closing.mp3',
      revealQuestionAfterMedia: true,
    });
    expect(resolveQuestionMediaPresentation(withClosingAudio)).toMatchObject({
      mode: 'image',
      hasPostMediaAudio: true,
      revealQuestionAfterMedia: true,
    });

    const clearedClosing = normalizePromptMediaConfig({
      url: 'https://cdn.example.com/chart.png',
      postMediaAudioUrl: '   ',
      postMediaAudioSrt: 'orphaned srt',
      postMediaAudioCacheKey: 'stale-key',
    });
    expect(clearedClosing?.postMediaAudioUrl).toBeUndefined();
    expect(clearedClosing?.postMediaAudioSrt).toBeUndefined();
    expect(clearedClosing?.postMediaAudioCacheKey).toBeUndefined();
  });

  it('resolves Google Drive videos to backend Range stream video mode with embed fallback when streaming context is present', () => {
    const publicSpec = resolveQuestionMediaPresentation(
      { url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view' },
      { publicInterviewSlug: 'wawancara-produk', questionId: 'q2' },
    );
    expect(publicSpec).toMatchObject({
      mode: 'video',
      src: '/api/media/question-media?slug=wawancara-produk&questionId=q2',
      fallbackEmbedSrc: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/preview',
      supportsEndedEvent: true,
    });

    const adminSpec = resolveQuestionMediaPresentation(
      { url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view' },
      { adminPreview: true },
    );
    expect(adminSpec).toMatchObject({
      mode: 'video',
      fallbackEmbedSrc: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/preview',
      supportsEndedEvent: true,
    });
    expect(adminSpec?.src).toContain('/api/admin/media/question-media/preview?url=');
  });
});
