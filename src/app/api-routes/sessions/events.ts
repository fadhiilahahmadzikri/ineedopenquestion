import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { appendSessionEvents } from '@/entities/session/server';
import { EVENTS_BATCH_LIMIT, RATE_LIMIT_WINDOWS } from '@/shared/config';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireRespondentSession,
} from '../_lib/handler';

const eventsBodySchema = z.strictObject({
  events: z
    .array(
      z.strictObject({
        type: z.string().min(1).max(80),
        payload: z.record(z.string(), z.unknown()).default({}),
        at: z.string().datetime().optional(),
      }),
    )
    .max(EVENTS_BATCH_LIMIT),
});

export async function sessionEventsHandler(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const requestId = getRequestId(request);
  const { sessionId } = await context.params;
  const auth = await requireRespondentSession(request, sessionId, {
    checkOrigin: true,
    rateLimit: RATE_LIMIT_WINDOWS.EVENTS_PER_MIN,
  });
  if (!auth.ok) return problemResponse(auth.error, requestId);

  const parsed = await parseJsonBody(request, eventsBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  await appendSessionEvents(
    auth.value.id,
    parsed.value.events.map((e) => ({
      type: e.type,
      payload: e.payload,
      occurredAt: e.at ? new Date(e.at) : undefined,
    })),
  );

  return new NextResponse(null, { status: 204 });
}
