import 'server-only';
import { buildGoogleDriveShareViewUrl } from '@/entities/interview';
import {
  ARCHIVE_EXTERNAL_HOSTS,
  ARCHIVE_LIMITS,
  HTTP_HEADERS,
  MIME_TYPES,
  QUESTION_AUDIO_CONFIG,
} from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import { postWithRetry } from './http-retry';
import type { ArchiveTransport, ZipPartPayload } from './transport.interface';

export type GoogleDriveAudioUploadStage =
  | 'authenticating'
  | 'ensuring_folder'
  | 'uploading_file'
  | 'creating_public_link';

export interface GoogleDriveUploadAudioResult {
  fileId: string;
  shareUrl: string;
  fileName: string;
  folderName: string;
}

interface TokenResponseBody {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface DriveFileResponse {
  id?: string;
  name?: string;
  trashed?: boolean;
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';

function buildDriveMultipartBody(
  metadata: Record<string, unknown>,
  contentType: string,
  bytes: Uint8Array,
): { body: Blob; multipartHeader: string } {
  const boundary = `oq_drive_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const metaPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${contentType}\r\n\r\n`;
  const closingPart = `\r\n--${boundary}--`;

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);

  return {
    body: new Blob([metaPart, copy, closingPart]),
    multipartHeader: `multipart/related; boundary=${boundary}`,
  };
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentFolderId?: string,
): Promise<string> {
  const safeName =
    folderName.trim().replace(/'/g, "\\'") || QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_FOLDER;
  const parentFilter = parentFolderId
    ? ` and '${parentFolderId.replace(/'/g, "\\'")}' in parents`
    : '';
  const query = `mimeType='${FOLDER_MIME}' and name='${safeName}'${parentFilter} and trashed=false`;
  const listUrl = `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&pageSize=1`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
  });
  if (listRes.ok) {
    const body = (await listRes.json()) as { files?: Array<{ id?: string }> };
    const existingId = body.files?.[0]?.id;
    if (existingId) return existingId;
  }

  const createRes = await fetch(`${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/files?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      [HTTP_HEADERS.CONTENT_TYPE]: MIME_TYPES.JSON,
    },
    body: JSON.stringify({
      name: folderName.trim() || QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_FOLDER,
      mimeType: FOLDER_MIME,
      ...(parentFolderId ? { parents: [parentFolderId] } : {}),
    }),
    signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Gagal membuat folder Google Drive (${createRes.status}): ${errText.slice(0, 160)}`);
  }

  const created = (await createRes.json()) as DriveFileResponse;
  if (!created.id) {
    throw new Error('Google Drive tidak mengembalikan ID folder baru.');
  }
  return created.id;
}

export class GoogleDriveTransport implements ArchiveTransport {
  readonly platform = 'google_drive' as const;
  readonly maxPartBytes = ARCHIVE_LIMITS.PLATFORMS.google_drive.maxPartBytes;

  constructor(
    private readonly refreshToken: string,
    private readonly folderId: string,
    private readonly folderName: string,
  ) {}

  private async fetchAccessToken(): Promise<string> {
    const env = getServerEnv();
    if (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
      throw new Error(
        'GOOGLE_OAUTH_CLIENT_ID dan GOOGLE_OAUTH_CLIENT_SECRET belum dikonfigurasi di environment server.',
      );
    }

    const res = await fetch(ARCHIVE_EXTERNAL_HOSTS.GOOGLE_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { [HTTP_HEADERS.CONTENT_TYPE]: 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_OAUTH_CLIENT_ID,
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
        refresh_token: this.refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
      signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
    });

    const body = (await res.json().catch(() => ({}))) as TokenResponseBody;
    if (!res.ok || !body.access_token) {
      if (body.error === 'invalid_grant') {
        throw new Error(
          'Izin OAuth Google Drive telah kadaluarsa atau dicabut (mode Testing 7 hari). Buka menu saluran lalu pilih Hubungkan ulang Google.',
        );
      }
      throw new Error(
        `OAuth Google Drive gagal (${res.status}): ${body.error_description ?? body.error ?? 'Token ditolak'}`,
      );
    }

    return body.access_token;
  }

  private async resolveActiveFolderId(accessToken: string): Promise<string> {
    if (this.folderId) {
      const checkRes = await fetch(
        `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(this.folderId)}?fields=id,trashed`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
        },
      );
      if (checkRes.ok) {
        const meta = (await checkRes.json().catch(() => ({}))) as DriveFileResponse;
        if (meta.id && !meta.trashed) {
          return meta.id;
        }
      }
    }

    return findOrCreateDriveFolder(accessToken, this.folderName);
  }

  async sendTestPing(): Promise<void> {
    const accessToken = await this.fetchAccessToken();
    const targetFolderId = await this.resolveActiveFolderId(accessToken);

    const payloadBytes = new TextEncoder().encode(`${ARCHIVE_LIMITS.TEST_PING_TEXT}\n`);
    const { body, multipartHeader } = buildDriveMultipartBody(
      {
        name: `open-question-ping-${Date.now()}.txt`,
        parents: [targetFolderId],
      },
      'text/plain; charset=utf-8',
      payloadBytes,
    );

    const uploadRes = await fetch(
      `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          [HTTP_HEADERS.CONTENT_TYPE]: multipartHeader,
        },
        body,
        signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
      },
    );

    if (!uploadRes.ok) {
      const text = await uploadRes.text().catch(() => '');
      throw new Error(`Tes upload Google Drive gagal (${uploadRes.status}): ${text.slice(0, 180)}`);
    }

    const uploaded = (await uploadRes.json().catch(() => ({}))) as DriveFileResponse;
    if (uploaded.id) {
      await fetch(
        `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(uploaded.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
        },
      ).catch(() => undefined);
    }
  }

  async sendZipPart(part: ZipPartPayload): Promise<void> {
    const accessToken = await this.fetchAccessToken();
    const targetFolderId = await this.resolveActiveFolderId(accessToken);
    const url = `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id`;

    await postWithRetry(url, () => {
      const { body, multipartHeader } = buildDriveMultipartBody(
        {
          name: part.filename,
          parents: [targetFolderId],
          description: part.summaryText.slice(0, 1000),
        },
        MIME_TYPES.ZIP,
        part.zipBytes,
      );
      return {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          [HTTP_HEADERS.CONTENT_TYPE]: multipartHeader,
        },
        body,
      };
    });
  }

  private async deleteOrphanFile(accessToken: string, fileId: string): Promise<void> {
    await fetch(
      `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
      },
    ).catch(() => undefined);
  }

  async uploadFileAndSetPublicShare(input: {
    filename: string;
    contentType: string;
    bytes: Uint8Array;
    subfolderName?: string;
    onProgress?: (stage: GoogleDriveAudioUploadStage, message: string) => void;
  }): Promise<GoogleDriveUploadAudioResult> {
    input.onProgress?.('authenticating', 'Menghubungkan ke akun Google Drive...');
    const accessToken = await this.fetchAccessToken();
    const rootFolderId = await this.resolveActiveFolderId(accessToken);

    const requestedSubfolder = input.subfolderName?.trim();
    let targetParentId = rootFolderId;
    let resolvedFolderLabel = this.folderName;
    if (requestedSubfolder) {
      input.onProgress?.(
        'ensuring_folder',
        `Menyiapkan folder '${requestedSubfolder}' di Google Drive...`,
      );
      targetParentId = await findOrCreateDriveFolder(accessToken, requestedSubfolder, rootFolderId);
      resolvedFolderLabel = requestedSubfolder;
    }

    input.onProgress?.('uploading_file', 'Mengunggah audio ke Google Drive...');
    const { body, multipartHeader } = buildDriveMultipartBody(
      {
        name: input.filename,
        parents: [targetParentId],
      },
      input.contentType,
      input.bytes,
    );

    const uploadRes = await fetch(
      `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,name`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          [HTTP_HEADERS.CONTENT_TYPE]: multipartHeader,
        },
        body,
        signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
      },
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      throw new Error(
        `Gagal mengunggah audio ke Google Drive (${uploadRes.status}): ${errText.slice(0, 180)}`,
      );
    }

    const uploaded = (await uploadRes.json().catch(() => ({}))) as DriveFileResponse;
    if (!uploaded.id) {
      throw new Error('Google Drive tidak mengembalikan ID file hasil unggahan.');
    }

    input.onProgress?.('creating_public_link', 'Membuka akses tautan publik...');
    const permRes = await fetch(
      `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(uploaded.id)}/permissions?fields=id`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          [HTTP_HEADERS.CONTENT_TYPE]: MIME_TYPES.JSON,
        },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
          allowFileDiscovery: false,
        }),
        signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
      },
    );

    if (!permRes.ok) {
      await this.deleteOrphanFile(accessToken, uploaded.id);
      const errText = await permRes.text().catch(() => '');
      if (permRes.status === 403 || permRes.status === 400) {
        throw new Error(
          'Kebijakan Google Drive menolak pembagian tautan publik ("Siapa saja yang memiliki link"). Izinkan pembagian eksternal atau gunakan akun Drive lain.',
        );
      }
      throw new Error(
        `Gagal mengatur izin publik file Google Drive (${permRes.status}): ${errText.slice(0, 160)}`,
      );
    }

    return {
      fileId: uploaded.id,
      shareUrl: buildGoogleDriveShareViewUrl(uploaded.id),
      fileName: uploaded.name ?? input.filename,
      folderName: resolvedFolderLabel,
    };
  }
}
