import Link from 'next/link';
import { PlusIcon } from 'lucide-react';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { InterviewRowActions } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel } from '@/shared/i18n';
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
        <CardHeader>
          <CardTitle className="text-base">Semua Proyek ({interviews.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {interviews.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <p className="text-sm text-muted-foreground">
                Belum ada wawancara dibuat. Klik tombol di atas untuk mulai membuat pertanyaan.
              </p>
              <Button
                render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} />}
                nativeButton={false}
                variant="outline"
                size="sm"
              >
                <PlusIcon data-icon="inline-start" />
                Buat Wawancara Pertama
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Judul Wawancara</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pertanyaan &amp; Durasi</TableHead>
                  <TableHead>Webhook</TableHead>
                  <TableHead>Jawaban</TableHead>
                  <TableHead className="text-right">Pengaturan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {interviews.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <Link
                          href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {item.title}
                        </Link>
                        {item.description ? (
                          <span className="max-w-xs truncate text-xs text-muted-foreground">
                            {item.description}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={item.status === 'published' ? 'default' : 'secondary'}>
                          {formatInterviewStatusLabel(item.status)}
                        </Badge>
                        {item.publishedVersion ? (
                          <Badge variant="outline">Versi {item.publishedVersion}</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.questionCount} soal · ~{item.estimatedMinutes} menit
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.activeWebhookCount > 0 ? 'secondary' : 'outline'}>
                        {item.activeWebhookCount} aktif
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.completedCount} selesai / {item.sessionCount} masuk
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <InterviewRowActions
                          interviewId={item.id}
                          slug={item.slug}
                          status={item.status}
                          sessionCount={item.sessionCount}
                        />
                        <Button
                          render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)} />}
                          nativeButton={false}
                          variant="outline"
                          size="sm"
                        >
                          Kelola
                        </Button>
                      </div>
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
