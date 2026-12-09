import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  discoverTelegramChatsUseCase,
  discoverTelegramSchema,
} from '@/features/archive-audio/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

export async function adminArchiveTelegramDiscoverHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.WEBHOOKS_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, discoverTelegramSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await discoverTelegramChatsUseCase(parsed.value.botToken);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json({ chats: res.value });
}
