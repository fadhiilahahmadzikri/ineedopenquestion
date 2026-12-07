import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLinkIcon } from 'lucide-react';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import { listSessionsForAdmin } from '@/entities/session/server';
import {
  listAllInterviewDestinationLinks,
  listMaskedDestinations,
} from '@/features/archive-audio/server';
import { ExportResponsesPopover } from '@/features/export-responses';
import { InterviewBuilderForm, InterviewRowActions } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/shared/ui/breadcrumb';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { AdminSessionsTable } from '@/widgets/admin-sessions-table';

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
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href={PAGE_ROUTES.ADMIN_HOME} />}>
                  Wawancara
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="max-w-xs truncate">{interview.title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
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
            showManageLink={false}
          />
          {interview.status === 'published' ? (
            <Button
              render={<Link href={PAGE_ROUTES.INTERVIEW_LANDING(interview.slug)} target="_blank" />}
              nativeButton={false}
              variant="outline"
              size="sm"
            >
              <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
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
            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/60">
              <CardTitle className="text-base">Daftar Narasumber ({sessions.length})</CardTitle>
              <ExportResponsesPopover interviewId={interview.id} />
            </CardHeader>
            <CardContent className="p-0">
              <AdminSessionsTable
                sessions={sessions}
                showInterviewColumn={false}
                emptyMessage="Belum ada responden yang mengisi wawancara ini."
              />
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
