import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import type {
  CreateSttConnectorInput,
  MaskedSttConnector,
  TenantSttConnectorsOverview,
  UpdateSttConnectorInput,
  UpdateTenantSttSettingsInput,
} from '@/shared/lib/stt';

const maskedSttConnectorSchema: z.ZodType<MaskedSttConnector> = z.object({
  id: z.string(),
  tenantId: z.string(),
  provider: z.literal('groq'),
  name: z.string(),
  maskedKey: z.string(),
  isEnabled: z.boolean(),
  priority: z.number(),
  health: z.enum(['ready', 'disabled', 'cooldown', 'quota_exhausted', 'invalid_key']),
  cooldownUntil: z.string().nullable(),
  quotaExhaustedUntil: z.string().nullable(),
  invalidKeyReason: z.string().nullable(),
  lastErrorMessage: z.string().nullable(),
  lastUsedAt: z.string().nullable(),
  usageCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const tenantSttOverviewSchema: z.ZodType<TenantSttConnectorsOverview> = z.object({
  tenantId: z.string(),
  roundRobinEnabled: z.boolean(),
  showRoundRobinToggle: z.boolean(),
  connections: z.array(maskedSttConnectorSchema),
  activeCount: z.number(),
  healthyCount: z.number(),
});

const connectorTestResultSchema = z.object({
  reachable: z.boolean(),
  modelCount: z.number(),
  latencyMs: z.number(),
  statusCode: z.number(),
  message: z.string(),
  failureKind: z.enum(['rate_limit', 'quota_exhausted', 'auth_invalid', 'item_error']).optional(),
  connector: maskedSttConnectorSchema.optional(),
});

export type ClientConnectorTestResult = z.infer<typeof connectorTestResultSchema>;

function withTenantQuery(path: string, tenantId?: string): string {
  if (!tenantId) return path;
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}tenantId=${encodeURIComponent(tenantId)}`;
}

export async function fetchSttConnectorsOverviewClient(
  tenantId?: string,
): Promise<TenantSttConnectorsOverview> {
  return fetchJson(
    withTenantQuery(API_ROUTES.ADMIN_STT_CONNECTORS, tenantId),
    tenantSttOverviewSchema,
    { cache: 'no-store' },
  );
}

export async function createSttConnectorClient(
  input: CreateSttConnectorInput,
  tenantId?: string,
): Promise<MaskedSttConnector> {
  return fetchJson(
    withTenantQuery(API_ROUTES.ADMIN_STT_CONNECTORS, tenantId),
    maskedSttConnectorSchema,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
}

export async function updateSttConnectorClient(
  connectorId: string,
  input: UpdateSttConnectorInput,
  tenantId?: string,
): Promise<MaskedSttConnector> {
  return fetchJson(
    withTenantQuery(API_ROUTES.ADMIN_STT_CONNECTOR(connectorId), tenantId),
    maskedSttConnectorSchema,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
}

export async function deleteSttConnectorClient(
  connectorId: string,
  tenantId?: string,
): Promise<void> {
  await fetchJson(
    withTenantQuery(API_ROUTES.ADMIN_STT_CONNECTOR(connectorId), tenantId),
    z.undefined(),
    { method: 'DELETE' },
  );
}

export async function testSttConnectorClient(
  connectorId: string,
  tenantId?: string,
): Promise<ClientConnectorTestResult> {
  return fetchJson(
    withTenantQuery(API_ROUTES.ADMIN_STT_CONNECTOR_TEST(connectorId), tenantId),
    connectorTestResultSchema,
    { method: 'POST' },
  );
}

export async function updateTenantSttSettingsClient(
  input: UpdateTenantSttSettingsInput,
  tenantId?: string,
): Promise<{ roundRobinEnabled: boolean }> {
  return fetchJson(
    withTenantQuery(API_ROUTES.ADMIN_STT_CONNECTOR_SETTINGS, tenantId),
    z.object({ roundRobinEnabled: z.boolean() }),
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
}
