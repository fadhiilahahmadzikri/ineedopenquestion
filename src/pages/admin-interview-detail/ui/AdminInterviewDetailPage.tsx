import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeftIcon, DownloadIcon, ExternalLinkIcon } from 'lucide-react';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import { listSessionsForAdmin } from '@/entities/session/server';
import {
  listAllInterviewDestinationLinks,
  listMaskedDestinations,
} from '@/features/archive-audio/server';
import { InterviewBuilderForm, InterviewRowActions } from '@/features/import-interview';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel, formatSessionStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';

export async function AdminInterviewDetailPage({
  params,
}: {
  params: Promise<{ interviewId: string }>;
}) {
  const { interviewId } = await params;
  const [interview, sessions, destinations, links] = await Promise.all([
    getInterviewByIdForAdmin(interviewId),
    listSessionsForAdmin({ interviewId, limit: 100 }),
    listMaskedDestinations(),
    listAllInterviewDestinationLinks(),
  ]);

  if (!interview) notFound();

  const linkedDestinationIds = links
    .filter((link) => link.interviewId === interview.id && link.isActive)
    .map((link) => link.destinationId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Button
            render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}
            nativeButton={false}
            variant="ghost"
            size="sm"
            className="w-fit"
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Kembali ke Daftar Wawancara
          </Button>
          <h1 className="text-xl font-semibold tracking-tight">{interview.title}</h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant={interview.status === 'published' ? 'default' : 'secondary'}>
              {formatInterviewStatusLabel(interview.status)}
            </Badge>
            {interview.latestVersion ? (
              <Badge variant="outline">Versi {interview.latestVersion}</Badge>
            ) : null}
            <Badge variant="outline">{linkedDestinationIds.length} webhook aktif</Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InterviewRowActions
            interviewId={interview.id}
            slug={interview.slug}
            status={interview.status}
            sessionCount={sessions.length}
          />
          {interview.status === 'published' ? (
            <Button
              render={<Link href={PAGE_ROUTES.INTERVIEW_LANDING(interview.slug)} target="_blank" />}
              nativeButton={false}
              variant="outline"
              size="sm"
            >
              <ExternalLinkIcon data-icon="inline-start" />
              Buka Tautan Narasumber
            </Button>
          ) : null}
        </div>
      </div>

      <Tabs defaultValue="responses">
        <TabsList>
          <TabsTrigger value="responses">Jawaban Masuk ({sessions.length})</TabsTrigger>
          <TabsTrigger value="builder">Ubah Pertanyaan &amp; Webhook</TabsTrigger>
        </TabsList>

        <TabsContent value="responses" className="pt-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">Daftar Narasumber ({sessions.length})</CardTitle>
              <div className="flex flex-wrap gap-2">
                <Button
                  render={
                    <a href={`${API_ROUTES.ADMIN_EXPORT}?interviewId=${interview.id}&format=csv`} />
                  }
                  nativeButton={false}
                  variant="outline"
                  size="sm"
                >
                  <DownloadIcon data-icon="inline-start" />
                  Unduh Excel (CSV)
                </Button>
                <Button
                  render={
                    <a
                      href={`${API_ROUTES.ADMIN_EXPORT}?interviewId=${interview.id}&format=json`}
                    />
                  }
                  nativeButton={false}
                  variant="outline"
                  size="sm"
                >
                  <DownloadIcon data-icon="inline-start" />
                  Unduh Data (JSON)
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada responden yang mengisi wawancara ini.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Status</TableHead>
                      <TableHead>Jawaban Terisi</TableHead>
                      <TableHead>Waktu Mulai</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sessions.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>
                            {formatSessionStatusLabel(s.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>{s.activeAnswerCount} pertanyaan</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {s.startedAt.toLocaleString('id-ID')}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            render={<Link href={PAGE_ROUTES.ADMIN_SESSION(s.id)} />}
                            nativeButton={false}
                            variant="outline"
                            size="sm"
                          >
                            Lihat Jawaban
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="builder" className="pt-4">
          <InterviewBuilderForm
            initialDefinition={interview.definition}
            availableDestinations={destinations}
            initialLinkedDestinationIds={linkedDestinationIds}
            lockSlug={Boolean(interview.latestVersion)}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
