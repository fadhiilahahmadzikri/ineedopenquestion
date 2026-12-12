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

  it('creates or reuses wawancara subfolder, uploads audio, opens public link, and emits stages', async () => {
    const stages: string[] = [];
    const fetchMock = vi
      .fn()
      // 1. OAuth access token exchange
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'tok-live', expires_in: 3600 }), {
          status: 200,
        }),
      )
      // 2. Verify configured root folder exists
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'folder-1',
            name: 'open-question-backup',
            mimeType: 'application/vnd.google-apps.folder',
            trashed: false,
          }),
          { status: 200 },
        ),
      )
      // 3. List children for 'wawancara' subfolder -> empty
      .mockResolvedValueOnce(new Response(JSON.stringify({ files: [] }), { status: 200 }))
      // 4. Create 'wawancara' subfolder
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'sub-wawancara', name: 'wawancara' }), { status: 200 }),
      )
      // 5. Upload audio multipart
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'file-audio-1', name: 'p1.mp3' }), { status: 200 }),
      )
      // 6. Grant public anyone:reader permission
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'anyoneWithLink' }), { status: 200 }));

    global.fetch = fetchMock as typeof fetch;

    const transport = new GoogleDriveTransport('ref-tok', 'folder-1', 'open-question-backup');
    const res = await transport.uploadFileAndSetPublicShare({
      filename: 'p1.mp3',
      contentType: 'audio/mpeg',
      bytes: new Uint8Array([0x49, 0x44, 0x33]),
      subfolderName: 'wawancara',
      onProgress: (stage) => stages.push(stage),
    });

    expect(stages).toEqual([
      'authenticating',
      'ensuring_folder',
      'uploading_file',
      'creating_public_link',
    ]);
    expect(res).toEqual({
      fileId: 'file-audio-1',
      fileName: 'p1.mp3',
      folderName: 'wawancara',
      shareUrl: 'https://drive.google.com/file/d/file-audio-1/view',
    });

    const permCall = fetchMock.mock.calls[5];
    expect(permCall?.[0]).toContain('/files/file-audio-1/permissions');
    const permInit = permCall?.[1] as RequestInit;
    expect(JSON.parse(String(permInit.body))).toEqual({
      role: 'reader',
      type: 'anyone',
      allowFileDiscovery: false,
    });
  });

  it('deletes the uploaded orphan file when setting anyone permission fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'tok-live', expires_in: 3600 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'folder-1',
            name: 'open-question-backup',
            mimeType: 'application/vnd.google-apps.folder',
            trashed: false,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ files: [{ id: 'sub-wawancara', name: 'wawancara' }] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'orphan-file-77', name: 'p1.mp3' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'Sharing restricted by domain' } }), {
          status: 403,
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    global.fetch = fetchMock as typeof fetch;

    const transport = new GoogleDriveTransport('ref-tok', 'folder-1', 'open-question-backup');
    await expect(
      transport.uploadFileAndSetPublicShare({
        filename: 'p1.mp3',
        contentType: 'audio/mpeg',
        bytes: new Uint8Array([0x49, 0x44, 0x33]),
        subfolderName: 'wawancara',
      }),
    ).rejects.toThrow(/pembagian tautan publik/i);

    const deleteCall = fetchMock.mock.calls[5];
    expect(deleteCall?.[0]).toContain('/files/orphan-file-77');
    expect((deleteCall?.[1] as RequestInit)?.method).toBe('DELETE');
  });
});
