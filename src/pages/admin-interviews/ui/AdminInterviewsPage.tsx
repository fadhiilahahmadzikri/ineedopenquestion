import Link from 'next/link';
import { ClipboardListIcon, PlusIcon } from 'lucide-react';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { InterviewRowActions } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';

export async function AdminInterviewsPage() {
  const interviews = await listInterviewsForAdmin();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Daftar Wawancara</h1>
          <p className="text-sm text-muted-foreground">
            Buat proyek wawancara baru, atur pertanyaan, dan kelola status penayangan.
          </p>
        </div>
        <Button render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} />} nativeButton={false}>
          <PlusIcon data-icon="inline-start" />
          Buat Wawancara
        </Button>
      </div>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="text-base">Semua Proyek ({interviews.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {interviews.length === 0 ? (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardListIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Belum ada wawancara</EmptyTitle>
                <EmptyDescription>
                  Buat proyek wawancara pertama Anda untuk mulai mengumpulkan jawaban narasumber.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} />}
                  nativeButton={false}
                  variant="outline"
                  size="sm"
                >
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  Buat Wawancara Pertama
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Judul Wawancara</TableHead>
                  <TableHead className="hidden sm:table-cell">Status</TableHead>
                  <TableHead className="hidden md:table-cell">Pertanyaan &amp; Durasi</TableHead>
                  <TableHead className="hidden lg:table-cell">Webhook</TableHead>
                  <TableHead className="hidden md:table-cell">Jawaban</TableHead>
                  <TableHead className="sticky right-0 z-10 border-l border-border/60 bg-card pr-6 text-right">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {interviews.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="max-w-sm pl-6">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <Link
                          href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                          className="truncate font-medium underline-offset-4 hover:underline"
                        >
                          {item.title}
                        </Link>
                        <code className="w-fit rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          /i/{item.slug}
                        </code>
                        {item.description ? (
                          <span className="truncate text-xs text-muted-foreground">
                            {item.description}
                          </span>
                        ) : null}
                        <span className="text-xs text-muted-foreground md:hidden">
                          {formatInterviewStatusLabel(item.status)} · {item.questionCount} soal · ~
                          {item.estimatedMinutes} menit · {item.completedCount}/{item.sessionCount}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={item.status === 'published' ? 'default' : 'secondary'}>
                          {formatInterviewStatusLabel(item.status)}
                        </Badge>
                        {item.publishedVersion ? (
                          <Badge variant="outline">Versi {item.publishedVersion}</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {item.questionCount} soal · ~{item.estimatedMinutes} menit
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Badge variant={item.activeWebhookCount > 0 ? 'secondary' : 'outline'}>
                        {item.activeWebhookCount} aktif
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {item.completedCount} selesai / {item.sessionCount} masuk
                    </TableCell>
                    <TableCell className="sticky right-0 z-10 border-l border-border/60 bg-card pr-6 text-right">
                      <InterviewRowActions
                        interviewId={item.id}
                        slug={item.slug}
                        status={item.status}
                        sessionCount={item.sessionCount}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
