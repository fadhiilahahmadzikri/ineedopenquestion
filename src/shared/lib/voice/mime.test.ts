import { describe, expect, it } from 'vitest';
import { canonicalizeAudioMime, detectAudioMimeFromBytes, extensionForMime } from './mime';

describe('canonicalizeAudioMime & extensionForMime', () => {
  it('normalizes legacy and alias MIME types to canonical base MIME values', () => {
    expect(canonicalizeAudioMime('audio/mp3; charset=utf-8')).toBe('audio/mpeg');
    expect(canonicalizeAudioMime('audio/x-wav')).toBe('audio/wav');
    expect(canonicalizeAudioMime('audio/m4a')).toBe('audio/mp4');
    expect(canonicalizeAudioMime('application/ogg')).toBe('audio/ogg');
    expect(canonicalizeAudioMime('audio/x-flac')).toBe('audio/flac');
    expect(extensionForMime('audio/m4a')).toBe('m4a');
    expect(extensionForMime('audio/x-wav')).toBe('wav');
    expect(extensionForMime('audio/flac')).toBe('flac');
  });
});

describe('detectAudioMimeFromBytes', () => {
  it('identifies WAV (RIFF/WAVE) bytes accurately', () => {
    const wav = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
    ]);
    expect(detectAudioMimeFromBytes(wav)).toBe('audio/wav');
  });

  it('identifies MP3 via ID3 header and raw MPEG frame sync bytes', () => {
    const id3 = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00]);
    const sync = new Uint8Array([0xff, 0xfb, 0x90, 0x64]);
    expect(detectAudioMimeFromBytes(id3)).toBe('audio/mpeg');
    expect(detectAudioMimeFromBytes(sync)).toBe('audio/mpeg');
  });

  it('identifies OGG, WebM EBML, and M4A/MP4 ftyp signatures', () => {
    const ogg = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0x00, 0x02]);
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f]);
    const m4a = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20,
    ]);
    const flac = new Uint8Array([0x66, 0x4c, 0x61, 0x43, 0x00, 0x00]);

    expect(detectAudioMimeFromBytes(ogg)).toBe('audio/ogg');
    expect(detectAudioMimeFromBytes(webm)).toBe('audio/webm');
    expect(detectAudioMimeFromBytes(m4a)).toBe('audio/mp4');
    expect(detectAudioMimeFromBytes(flac)).toBe('audio/flac');
  });

  it('rejects empty buffers and non-audio payloads such as HTML or PNG', () => {
    const html = new TextEncoder().encode('<!DOCTYPE html><html></html>');
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect(detectAudioMimeFromBytes(new Uint8Array())).toBeNull();
    expect(detectAudioMimeFromBytes(new Uint8Array([0x52, 0x49]))).toBeNull();
    expect(detectAudioMimeFromBytes(html)).toBeNull();
    expect(detectAudioMimeFromBytes(png)).toBeNull();
  });
});
