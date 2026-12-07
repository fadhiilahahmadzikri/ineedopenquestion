import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    GOOGLE_OAUTH_CLIENT_ID: 'client-id.apps.googleusercontent.com',
    GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
  }),
}));

import { GoogleDriveTransport } from './google-drive.transport';

describe('GoogleDriveTransport', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('refreshes OAuth access token and uploads ZIP archive to Drive folder', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'fresh-token-123' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('drive/v3/files/folder-1')) {
        return new Response(JSON.stringify({ id: 'folder-1', trashed: false }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('upload/drive/v3/files')) {
        expect(init?.method).toBe('POST');
        expect((init?.headers as Record<string, string>)?.Authorization).toBe(
          'Bearer fresh-token-123',
        );
        return new Response(JSON.stringify({ id: 'uploaded-file-99' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('Not found', { status: 404 });
    });

    global.fetch = fetchMock as typeof fetch;

    const transport = new GoogleDriveTransport('refresh-tok', 'folder-1', 'open-question-backup');
    await transport.sendZipPart({
      filename: 'open-question-archive-part-01.zip',
      zipBytes: new Uint8Array([80, 75, 5, 6]),
      partIndex: 1,
      totalParts: 1,
      fileCount: 2,
      rawAudioBytes: 512,
      summaryText: 'Test archive summary',
      metadataJson: {},
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('surfaces clear Indonesian reconnect guidance when refresh token hits invalid_grant', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({ error: 'invalid_grant', error_description: 'Token revoked' }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      );
    });
    global.fetch = fetchMock as typeof fetch;

    const transport = new GoogleDriveTransport('expired-tok', 'folder-1', 'open-question-backup');
    await expect(transport.sendTestPing()).rejects.toThrow(/Hubungkan ulang Google/i);
  });
});
