import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import { GROQ_STT_CONNECTOR_CONFIG, type SttFailureKind } from '@/shared/config';
import { decryptArchiveSecret, encryptArchiveSecret } from '@/shared/lib/crypto';
import { getDb, sttConnectors, tenantSttSettings } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { classifyGroqHttpError } from './groq-error';
import type {
  MaskedSttConnector,
  SttConnectorHealth,
  TenantSttConnectorsOverview,
} from './groq-types';

type SttConnectorRow = typeof sttConnectors.$inferSelect;

export interface GroqConnectivityTestResult {
  reachable: boolean;
  modelCount: number;
  latencyMs: number;
  statusCode: number;
  message: string;
  failureKind?: SttFailureKind;
  connector?: MaskedSttConnector;
}

export function maskGroqApiKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.length <= 8) {
    return `••••${trimmed.slice(-2)}`;
  }
  const prefix = trimmed.startsWith('gsk_') ? trimmed.slice(0, 4) : trimmed.slice(0, 3);
  return `${prefix}••••${trimmed.slice(-4)}`;
}

export function validateGroqApiKeyInput(rawKey: string): Result<string, AppError> {
  const trimmed = rawKey.trim();
  if (
    trimmed.length < GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN ||
    trimmed.length > GROQ_STT_CONNECTOR_CONFIG.API_KEY_MAX ||
    /\s/.test(trimmed)
  ) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Format API key Groq tidak valid (panjang ${GROQ_STT_CONNECTOR_CONFIG.API_KEY_MIN}-${GROQ_STT_CONNECTOR_CONFIG.API_KEY_MAX} karakter tanpa spasi).`,
        400,
      ),
    );
  }
  return ok(trimmed);
}

export function deriveConnectorHealth(
  row: Pick<
    SttConnectorRow,
    'isEnabled' | 'invalidKeyReason' | 'quotaExhaustedUntil' | 'cooldownUntil'
  >,
  now: Date = new Date(),
): SttConnectorHealth {
  if (!row.isEnabled) return 'disabled';
  if (row.invalidKeyReason) return 'invalid_key';
  if (row.quotaExhaustedUntil && row.quotaExhaustedUntil.getTime() > now.getTime()) {
    return 'quota_exhausted';
  }
  if (row.cooldownUntil && row.cooldownUntil.getTime() > now.getTime()) {
    return 'cooldown';
  }
  return 'ready';
}

export function mapMaskedSttConnector(
  row: SttConnectorRow,
  now: Date = new Date(),
): MaskedSttConnector {
  return {
    id: row.id,
    tenantId: row.tenantId,
    provider: row.provider,
    name: row.name,
    maskedKey: row.maskedKey,
    isEnabled: row.isEnabled,
    priority: row.priority,
    health: deriveConnectorHealth(row, now),
    cooldownUntil: row.cooldownUntil ? row.cooldownUntil.toISOString() : null,
    quotaExhaustedUntil: row.quotaExhaustedUntil ? row.quotaExhaustedUntil.toISOString() : null,
    invalidKeyReason: row.invalidKeyReason,
    lastErrorMessage: row.lastErrorMessage,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    usageCount: row.usageCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function decryptConnectorApiKey(
  row: Pick<SttConnectorRow, 'name' | 'encryptedApiKey'>,
): Result<string, AppError> {
  try {
    const plain = decryptArchiveSecret(row.encryptedApiKey).trim();
    if (!plain) {
      return err(
        appError(
          ERROR_CODES.STT_UNCONFIGURED,
          `Kredensial konektor Groq "${row.name}" kosong setelah didekripsi.`,
          503,
          { sttFailureKind: 'auth_invalid', reason: 'empty_decrypted_key' },
        ),
      );
    }
    return ok(plain);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'decrypt error';
    return err(
      appError(
        ERROR_CODES.STT_UNCONFIGURED,
        `Gagal mendekripsi API key Groq "${row.name}". Pastikan SESSION_TOKEN_PEPPER konsisten (${detail}).`,
        503,
        { sttFailureKind: 'auth_invalid', reason: 'decrypt_failed' },
      ),
    );
  }
}

export async function listTenantSttOverview(
  tenantId: string,
): Promise<TenantSttConnectorsOverview> {
  const db = getDb();
  const now = new Date();
  const [rows, settingsRows] = await Promise.all([
    db
      .select()
      .from(sttConnectors)
      .where(eq(sttConnectors.tenantId, tenantId))
      .orderBy(asc(sttConnectors.priority), asc(sttConnectors.createdAt)),
    db
      .select()
      .from(tenantSttSettings)
      .where(eq(tenantSttSettings.tenantId, tenantId))
      .limit(1),
  ]);

  const connections = rows.map((row) => mapMaskedSttConnector(row, now));
  const showRoundRobinToggle = connections.length >= 2;
  const rawRoundRobin = Boolean(settingsRows[0]?.roundRobinEnabled);

  return {
    tenantId,
    roundRobinEnabled: showRoundRobinToggle ? rawRoundRobin : false,
    showRoundRobinToggle,
    connections,
    activeCount: connections.filter((c) => c.isEnabled).length,
    healthyCount: connections.filter((c) => c.health === 'ready').length,
  };
}

export async function createSttConnector(input: {
  tenantId: string;
  adminUserId: string;
  name: string;
  apiKey: string;
  isEnabled?: boolean;
}): Promise<Result<MaskedSttConnector, AppError>> {
  const validKey = validateGroqApiKeyInput(input.apiKey);
  if (!validKey.ok) return validKey;

  const trimmedName = input.name.trim();
  if (!trimmedName || trimmedName.length > GROQ_STT_CONNECTOR_CONFIG.NAME_MAX) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Nama koneksi Groq harus 1-${GROQ_STT_CONNECTOR_CONFIG.NAME_MAX} karakter.`,
        400,
      ),
    );
  }

  const db = getDb();
  const encryptedApiKey = encryptArchiveSecret(validKey.value);
  const maskedKey = maskGroqApiKey(validKey.value);

  const created = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ priority: sttConnectors.priority })
      .from(sttConnectors)
      .where(eq(sttConnectors.tenantId, input.tenantId));

    if (existing.length >= GROQ_STT_CONNECTOR_CONFIG.MAX_PER_TENANT) {
      return null;
    }

    const nextPriority = existing.reduce((max, r) => Math.max(max, r.priority + 1), 0);
    const [row] = await tx
      .insert(sttConnectors)
      .values({
        tenantId: input.tenantId,
        provider: GROQ_STT_CONNECTOR_CONFIG.PROVIDER_ID,
        name: trimmedName,
        encryptedApiKey,
        maskedKey,
        isEnabled: input.isEnabled ?? true,
        priority: nextPriority,
        createdByClerkUserId: input.adminUserId,
      })
      .returning();

    return row ?? null;
  });

  if (!created) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Maksimal ${GROQ_STT_CONNECTOR_CONFIG.MAX_PER_TENANT} koneksi Groq per organisasi.`,
        400,
      ),
    );
  }

  return ok(mapMaskedSttConnector(created));
}

export async function updateSttConnector(input: {
  tenantId: string;
  connectorId: string;
  name?: string;
  apiKey?: string;
  isEnabled?: boolean;
  priority?: number;
  resetHealth?: boolean;
}): Promise<Result<MaskedSttConnector, AppError>> {
  const patch: Partial<typeof sttConnectors.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed || trimmed.length > GROQ_STT_CONNECTOR_CONFIG.NAME_MAX) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          `Nama koneksi Groq harus 1-${GROQ_STT_CONNECTOR_CONFIG.NAME_MAX} karakter.`,
          400,
        ),
      );
    }
    patch.name = trimmed;
  }

  if (input.apiKey !== undefined) {
    const validKey = validateGroqApiKeyInput(input.apiKey);
    if (!validKey.ok) return validKey;
    patch.encryptedApiKey = encryptArchiveSecret(validKey.value);
    patch.maskedKey = maskGroqApiKey(validKey.value);
    patch.invalidKeyReason = null;
    patch.cooldownUntil = null;
    patch.quotaExhaustedUntil = null;
    patch.lastErrorMessage = null;
  }

  if (input.isEnabled !== undefined) {
    patch.isEnabled = input.isEnabled;
  }

  if (input.priority !== undefined) {
    patch.priority = Math.max(0, Math.floor(input.priority));
  }

  if (input.resetHealth) {
    patch.invalidKeyReason = null;
    patch.cooldownUntil = null;
    patch.quotaExhaustedUntil = null;
    patch.lastErrorMessage = null;
  }

  const db = getDb();
  const [updated] = await db
    .update(sttConnectors)
    .set(patch)
    .where(and(eq(sttConnectors.id, input.connectorId), eq(sttConnectors.tenantId, input.tenantId)))
    .returning();

  if (!updated) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Koneksi Groq tidak ditemukan.', 404));
  }

  return ok(mapMaskedSttConnector(updated));
}

export async function deleteSttConnector(
  tenantId: string,
  connectorId: string,
): Promise<Result<{ id: string }, AppError>> {
  const db = getDb();
  const deleted = await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(sttConnectors)
      .where(and(eq(sttConnectors.id, connectorId), eq(sttConnectors.tenantId, tenantId)))
      .returning({ id: sttConnectors.id });

    if (!row) return null;

    const [countRow] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(sttConnectors)
      .where(eq(sttConnectors.tenantId, tenantId));

    if ((countRow?.total ?? 0) < 2) {
      await tx
        .update(tenantSttSettings)
        .set({ roundRobinEnabled: false, updatedAt: new Date() })
        .where(eq(tenantSttSettings.tenantId, tenantId));
    }

    return row;
  });

  if (!deleted) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Koneksi Groq tidak ditemukan.', 404));
  }

  return ok({ id: deleted.id });
}

export async function updateTenantSttSettings(
  tenantId: string,
  input: { roundRobinEnabled: boolean },
): Promise<Result<{ roundRobinEnabled: boolean }, AppError>> {
  const db = getDb();
  const now = new Date();

  if (input.roundRobinEnabled) {
    const [countRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(sttConnectors)
      .where(eq(sttConnectors.tenantId, tenantId));

    if ((countRow?.total ?? 0) < 2) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          'Tambahkan minimal 2 API key Groq untuk mengaktifkan mode Round Robin.',
          400,
        ),
      );
    }
  }

  await db
    .insert(tenantSttSettings)
    .values({
      tenantId,
      roundRobinEnabled: input.roundRobinEnabled,
      rrCursor: 0,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: tenantSttSettings.tenantId,
      set: {
        roundRobinEnabled: input.roundRobinEnabled,
        updatedAt: now,
      },
    });

  return ok({ roundRobinEnabled: input.roundRobinEnabled });
}

export async function testGroqApiKeyConnectivity(
  apiKey: string,
  signal?: AbortSignal,
): Promise<GroqConnectivityTestResult> {
  const t0 = Date.now();
  const timeoutSignal = AbortSignal.timeout(GROQ_STT_CONNECTOR_CONFIG.TEST_TIMEOUT_MS);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  try {
    const response = await fetch(GROQ_STT_CONNECTOR_CONFIG.MODELS_URL, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: combinedSignal,
    });
    const latencyMs = Date.now() - t0;

    if (response.ok) {
      const payload = (await response.json().catch(() => null)) as { data?: unknown[] } | null;
      const modelCount = Array.isArray(payload?.data) ? payload.data.length : 0;
      return {
        reachable: true,
        modelCount,
        latencyMs,
        statusCode: response.status,
        message: `Terhubung ke Groq API (${modelCount} model tersedia, ${latencyMs} ms).`,
      };
    }

    const body = await response.json().catch(() => null);
    const retryAfterHeader = response.headers.get('retry-after');
    const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : null;
    const classified = classifyGroqHttpError(
      response.status,
      body,
      Number.isFinite(retryAfterSec) ? retryAfterSec : null,
    );

    return {
      reachable: false,
      modelCount: 0,
      latencyMs,
      statusCode: response.status,
      message: classified.appError.message,
      failureKind: classified.kind,
    };
  } catch (error) {
    return {
      reachable: false,
      modelCount: 0,
      latencyMs: Date.now() - t0,
      statusCode: 0,
      message: error instanceof Error ? error.message : 'Gagal menghubungi server Groq API.',
      failureKind: 'item_error',
    };
  }
}

export async function testSavedSttConnector(
  tenantId: string,
  connectorId: string,
): Promise<Result<GroqConnectivityTestResult, AppError>> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(sttConnectors)
    .where(and(eq(sttConnectors.id, connectorId), eq(sttConnectors.tenantId, tenantId)))
    .limit(1);

  if (!row) {
    return err(appError(ERROR_CODES.AUDIO_NOT_FOUND, 'Koneksi Groq tidak ditemukan.', 404));
  }

  const decrypted = decryptConnectorApiKey(row);
  if (!decrypted.ok) {
    return decrypted;
  }

  const probe = await testGroqApiKeyConnectivity(decrypted.value);
  const now = new Date();
  const healthPatch: Partial<typeof sttConnectors.$inferInsert> = probe.reachable
    ? {
        invalidKeyReason: null,
        cooldownUntil: null,
        quotaExhaustedUntil: null,
        lastErrorMessage: null,
        updatedAt: now,
      }
    : probe.failureKind === 'auth_invalid'
      ? {
          invalidKeyReason: `HTTP_${probe.statusCode}`,
          lastErrorMessage: probe.message,
          updatedAt: now,
        }
      : probe.failureKind === 'quota_exhausted'
        ? {
            quotaExhaustedUntil: new Date(
              now.getTime() + GROQ_STT_CONNECTOR_CONFIG.QUOTA_EXHAUSTION_COOLDOWN_MS,
            ),
            lastErrorMessage: probe.message,
            updatedAt: now,
          }
        : probe.failureKind === 'rate_limit'
          ? {
              cooldownUntil: new Date(
                now.getTime() + GROQ_STT_CONNECTOR_CONFIG.DEFAULT_RATE_LIMIT_COOLDOWN_SEC * 1000,
              ),
              lastErrorMessage: probe.message,
              updatedAt: now,
            }
          : {
              lastErrorMessage: probe.message,
              updatedAt: now,
            };

  const [updated] = await db
    .update(sttConnectors)
    .set(healthPatch)
    .where(eq(sttConnectors.id, row.id))
    .returning();

  return ok({
    ...probe,
    connector: mapMaskedSttConnector(updated ?? row, now),
  });
}
