import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { deleteSessionAndAudioUseCase } from '@/features/export-responses/server';
import { getRequestId, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function adminDeleteSessionHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { sessionId } = await context.params;
  await deleteSessionAndAudioUseCase(sessionId);
  return new NextResponse(null, { status: 204 });
}
