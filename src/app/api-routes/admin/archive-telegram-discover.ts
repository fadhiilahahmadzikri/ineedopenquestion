import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  discoverTelegramChatsUseCase,
  discoverTelegramSchema,
} from '@/features/archive-audio/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

export async function adminArchiveTelegramDiscoverHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, discoverTelegramSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await discoverTelegramChatsUseCase(parsed.value.botToken);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json({ chats: res.value });
}
