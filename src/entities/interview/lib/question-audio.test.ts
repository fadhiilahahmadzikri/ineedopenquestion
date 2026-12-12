import { describe, expect, it } from 'vitest';
import {
  buildGoogleDriveDirectDownloadUrl,
  buildGoogleDriveShareViewUrl,
  extractGoogleDriveFileId,
  inferAudioContentType,
  resolveBackendQuestionAudioSrc,
  validateQuestionAudioUrl,
} from './question-audio';

describe('question-audio helper', () => {
  it('extracts Google Drive file IDs from share, open, uc, and usercontent links', () => {
    expect(
      extractGoogleDriveFileId(
        'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing',
      ),
    ).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz');

    expect(
      extractGoogleDriveFileId('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz'),
    ).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz');

    expect(
      extractGoogleDriveFileId(
        'https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOpQrStUvWxYz&export=download',
      ),
    ).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz');
  });

  it('rejects insecure, localhost, or Drive folder URLs lacking a file ID', () => {
    expect(validateQuestionAudioUrl('http://cdn.example.com/q1.mp3').ok).toBe(false);
    expect(validateQuestionAudioUrl('https://localhost/q1.mp3').ok).toBe(false);
    expect(validateQuestionAudioUrl('https://drive.google.com/drive/folders/1AbCdEfGhIjK').ok).toBe(
      false,
    );
    expect(validateQuestionAudioUrl('https://cdn.example.com/audio/q1.mp3').ok).toBe(true);
  });

  it('resolves Google Drive URLs to the internal streaming proxy while passing direct CDN URLs through', () => {
    const driveSrc = resolveBackendQuestionAudioSrc(
      'survei-klinik',
      'p1',
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing',
    );
    expect(driveSrc).toBe('/api/media/question-audio?slug=survei-klinik&questionId=p1');

    const directSrc = resolveBackendQuestionAudioSrc(
      'survei-klinik',
      'p2',
      'https://cdn.example.com/audio/p2.m4a',
    );
    expect(directSrc).toBe('https://cdn.example.com/audio/p2.m4a');
    expect(buildGoogleDriveDirectDownloadUrl('1AbCdEfGhIjKlMnOpQrStUvWxYz')).toBe(
      'https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOpQrStUvWxYz&export=download&confirm=t',
    );
  });

  it('infers exact audio MIME from Content-Disposition when upstream sends application/octet-stream', () => {
    expect(
      inferAudioContentType(
        'application/octet-stream',
        'attachment; filename="nama kamu siapa.webm"',
      ),
    ).toBe('audio/webm');
    expect(
      inferAudioContentType('application/octet-stream', 'attachment; filename="intro.m4a"'),
    ).toBe('audio/mp4');
    expect(inferAudioContentType('audio/mpeg', 'attachment; filename="intro.webm"')).toBe(
      'audio/mpeg',
    );
  });

  it('builds canonical Google Drive viewer links safely', () => {
    expect(buildGoogleDriveShareViewUrl(' 1AbCdEfGhIjKlMnOpQrStUvWxYz ')).toBe(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view',
    );
  });
});
