import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  API_ROUTES,
  ARCHIVE_EXTERNAL_HOSTS,
  ARCHIVE_LIMITS,
  HTTP_HEADERS,
  QUESTION_AUDIO_CONFIG,
} from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { MaskedDestination } from '../model/types';
import { listDecryptedDestinationsByIds, upsertGoogleDriveDestinationUseCase } from './destinations.server';
import { findOrCreateDriveFolder } from './transports/google-drive.transport';

export const GDRIVE_OAUTH_STATE_COOKIE = 'oq_gdrive_oauth_state';

interface OAuthStatePayload {
  nonce: string;
  tenantId: string;
  scopedRedirect?: boolean;
  popup?: boolean;
  returnTo?: string;
  adminUserId: string;
  name: string;
  folderName: string;
  reconnectDestinationId?: string;
  interviewIds?: string[];
  redirectUri: string;
  exp: number;
}

export function sanitizeSafeAdminReturnTo(raw?: string | null): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  if (!trimmed.startsWith('/admin') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return undefined;
  }
  return trimmed;
}

export function inspectOAuthStatePopupFlag(signedCookieValue?: string): boolean {
  const env = getServerEnv();
  const state = verifySignedState(signedCookieValue, env.SESSION_TOKEN_PEPPER);
  return Boolean(state?.popup);
}

function signState(payload: OAuthStatePayload, pepper: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', pepper).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedState(token: string | undefined, pepper: string): OAuthStatePayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = createHmac('sha256', pepper).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
    if (!parsed.nonce || !parsed.tenantId || !parsed.adminUserId || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function beginGoogleDriveOAuthUseCase(input: {
  requestOrigin: string;
  tenantId: string;
  scopedRedirect?: boolean;
  popup?: boolean;
  returnTo?: string;
  adminUserId: string;
  name?: string;
  folderName?: string;
  reconnectDestinationId?: string;
  interviewIds?: string[];
}): Promise<Result<{ authUrl: string; signedCookieValue: string }, AppError>> {
  const env = getServerEnv();
  if (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'GOOGLE_OAUTH_CLIENT_ID dan GOOGLE_OAUTH_CLIENT_SECRET belum diisi di server.',
        400,
      ),
    );
  }

  let resolvedName = input.name?.trim() || QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_NAME;
  let resolvedFolder =
    input.folderName?.trim() || QUESTION_AUDIO_CONFIG.GDRIVE_DEFAULT_CONNECTOR_FOLDER;
  const safeReturnTo = sanitizeSafeAdminReturnTo(input.returnTo);

  if (input.reconnectDestinationId) {
    const existing = await listDecryptedDestinationsByIds(
      [input.reconnectDestinationId],
      input.tenantId,
    );
    const target = existing[0];
    if (!target || target.config.platform !== 'google_drive') {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Saluran Google Drive tidak ditemukan.', 404),
      );
    }
    resolvedName = target.name;
    resolvedFolder = target.config.folderName;
  }

  const redirectUri = `${input.requestOrigin}${API_ROUTES.ADMIN_ARCHIVE_GDRIVE_CALLBACK}`;
  const nonce = randomBytes(16).toString('base64url');
  const payload: OAuthStatePayload = {
    nonce,
    tenantId: input.tenantId,
    ...(input.scopedRedirect ? { scopedRedirect: true } : {}),
    ...(input.popup ? { popup: true } : {}),
    ...(safeReturnTo ? { returnTo: safeReturnTo } : {}),
    adminUserId: input.adminUserId,
    name: resolvedName.slice(0, 80),
    folderName: resolvedFolder.slice(0, 80),
    ...(input.reconnectDestinationId
      ? { reconnectDestinationId: input.reconnectDestinationId }
      : {}),
    ...(input.interviewIds && input.interviewIds.length > 0
      ? { interviewIds: input.interviewIds }
      : {}),
    redirectUri,
    exp: Date.now() + 10 * 60 * 1000,
  };

  const signedCookieValue = signState(payload, env.SESSION_TOKEN_PEPPER);
  const authUrl = new URL(ARCHIVE_EXTERNAL_HOSTS.GOOGLE_AUTH_URL);
  authUrl.searchParams.set('client_id', env.GOOGLE_OAUTH_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_SCOPE);
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('include_granted_scopes', 'true');
  authUrl.searchParams.set('state', nonce);

  return ok({ authUrl: authUrl.toString(), signedCookieValue });
}

export async function completeGoogleDriveOAuthUseCase(input: {
  tenantId: string;
  isMasterAdmin?: boolean;
  adminUserId: string;
  code: string;
  stateParam: string;
  signedCookieValue: string | undefined;
}): Promise<
  Result<
    {
      destinationName: string;
      destination: MaskedDestination;
      tenantId: string;
      scopedRedirect: boolean;
      popup: boolean;
      returnTo?: string;
    },
    AppError
  >
> {
  const env = getServerEnv();
  if (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Google OAuth belum dikonfigurasi.', 400));
  }

  const state = verifySignedState(input.signedCookieValue, env.SESSION_TOKEN_PEPPER);
  if (
    !state ||
    state.nonce !== input.stateParam ||
    state.adminUserId !== input.adminUserId ||
    (!input.isMasterAdmin && state.tenantId !== input.tenantId)
  ) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Sesi OAuth Google Drive tidak valid atau kadaluarsa.', 400),
    );
  }

  const tokenRes = await fetch(ARCHIVE_EXTERNAL_HOSTS.GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { [HTTP_HEADERS.CONTENT_TYPE]: 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: input.code,
      client_id: env.GOOGLE_OAUTH_CLIENT_ID,
      client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
      redirect_uri: state.redirectUri,
      grant_type: 'authorization_code',
    }).toString(),
    signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
  });

  const tokenBody = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    error_description?: string;
    error?: string;
  };

  if (!tokenRes.ok || !tokenBody.access_token || !tokenBody.refresh_token) {
    return err(
      appError(
        ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
        tokenBody.error_description ??
          tokenBody.error ??
          'Google tidak mengembalikan refresh_token. Ulangi persetujuan akses Drive.',
        400,
      ),
    );
  }

  const folderId = await findOrCreateDriveFolder(tokenBody.access_token, state.folderName);

  let accountEmail: string | undefined;
  try {
    const aboutRes = await fetch(
      `${ARCHIVE_EXTERNAL_HOSTS.GOOGLE_DRIVE_API_BASE}/about?fields=user(emailAddress)`,
      {
        headers: { Authorization: `Bearer ${tokenBody.access_token}` },
        signal: AbortSignal.timeout(ARCHIVE_LIMITS.FETCH_TIMEOUT_MS),
      },
    );
    if (aboutRes.ok) {
      const aboutBody = (await aboutRes.json()) as { user?: { emailAddress?: string } };
      accountEmail = aboutBody.user?.emailAddress;
    }
  } catch {
    accountEmail = undefined;
  }

  const saved = await upsertGoogleDriveDestinationUseCase({
    tenantId: state.tenantId,
    adminUserId: input.adminUserId,
    name: state.name,
    folderName: state.folderName,
    folderId,
    refreshToken: tokenBody.refresh_token,
    accountEmail,
    reconnectDestinationId: state.reconnectDestinationId,
    interviewIds: state.interviewIds,
  });

  if (!saved.ok) return saved;
  return ok({
    destinationName: saved.value.name,
    destination: saved.value,
    tenantId: state.tenantId,
    scopedRedirect: Boolean(state.scopedRedirect),
    popup: Boolean(state.popup),
    returnTo: sanitizeSafeAdminReturnTo(state.returnTo),
  });
}
