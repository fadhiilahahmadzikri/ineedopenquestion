import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listAllAnswersForSession } from '@/entities/answer/server';
import { findSessionWithVersionById } from '@/entities/session/server';
import { DeleteSessionButton } from '@/features/export-responses';
import {
  AUDIO_BUCKET_NAME,
  AUDIO_SIGNED_DOWNLOAD_TTL_SECONDS,
  PAGE_ROUTES,
} from '@/shared/config';
import { formatLocaleLabel, formatSessionStatusLabel } from '@/shared/i18n';
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';
import { Badge } from '@/shared/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { SessionTimeline } from '@/widgets/admin-session-viewer';

export async function AdminSessionDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const session = await findSessionWithVersionById(sessionId);
  if (!session) notFound();

  const attempts = await listAllAnswersForSession(sessionId);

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

  const respondentName =
    typeof session.metadata?.respondentName === 'string' && session.metadata.respondentName.trim()
      ? session.metadata.respondentName.trim()
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href={PAGE_ROUTES.ADMIN_SESSIONS} />}>
                  Jawaban Masuk
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink
                  render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW(session.interviewId)} />}
                  className="max-w-xs truncate"
                >
                  {session.definition.title}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Detail Jawaban</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-semibold tracking-tight">{session.definition.title}</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {respondentName ? <Badge variant="secondary">{respondentName}</Badge> : null}
            <Badge variant={session.status === 'completed' ? 'default' : 'secondary'}>
              {formatSessionStatusLabel(session.status)}
            </Badge>
            <Badge variant="outline">{formatLocaleLabel(session.locale)}</Badge>
            <span>Dimulai {session.startedAt.toLocaleString('id-ID')}</span>
          </div>
        </div>

        <DeleteSessionButton sessionId={session.id} />
      </div>

      <SessionTimeline definition={session.definition} attempts={attemptsWithAudio} />
    </div>
  );
}
