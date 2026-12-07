import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listAllAnswersForSession } from '@/entities/answer/server';
import {
  findSessionWithVersionById,
  listSessionEventsForAdmin,
} from '@/entities/session/server';
import { DeleteSessionButton } from '@/features/export-responses';
import {
  AUDIO_BUCKET_NAME,
  AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
  PAGE_ROUTES,
} from '@/shared/config';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { SessionTimeline } from '@/widgets/admin-session-viewer';

export async function AdminSessionDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const session = await findSessionWithVersionById(sessionId);
  if (!session) notFound();

  const [attempts, events] = await Promise.all([
    listAllAnswersForSession(sessionId),
    listSessionEventsForAdmin(sessionId),
  ]);

  const supabase = getSupabaseSecretClient();
  const attemptsWithAudio = await Promise.all(
    attempts.map(async (attempt) => {
      let signedAudioUrl: string | null = null;
      if (attempt.audioPath) {
        const { data } = await supabase.storage
          .from(AUDIO_BUCKET_NAME)
          .createSignedUrl(attempt.audioPath, AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS);
        signedAudioUrl = data?.signedUrl ?? null;
      }
      return { ...attempt, signedAudioUrl };
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={PAGE_ROUTES.ADMIN_INTERVIEW(session.interviewId)}
            className="text-xs text-muted-foreground underline underline-offset-4"
          >
            &lsaquo; Back to interview
          </Link>
          <h1 className="mt-1 text-xl font-semibold">{session.definition.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono">{session.id}</span>
            <Badge variant={session.status === 'completed' ? 'default' : 'secondary'}>
              {session.status}
            </Badge>
            <Badge variant="outline">{session.locale}</Badge>
          </div>
        </div>

        <DeleteSessionButton sessionId={session.id} />
      </div>

      <Tabs defaultValue="answers">
        <TabsList>
          <TabsTrigger value="answers">Answers ({attemptsWithAudio.length})</TabsTrigger>
          <TabsTrigger value="events">Events ({events.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="answers" className="pt-4">
          <SessionTimeline definition={session.definition} attempts={attemptsWithAudio} />
        </TabsContent>

        <TabsContent value="events" className="pt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Audit &amp; Funnel Events</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                >
                  <span className="font-mono font-medium">{ev.type}</span>
                  <span className="text-muted-foreground">{ev.occurredAt.toLocaleString()}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
