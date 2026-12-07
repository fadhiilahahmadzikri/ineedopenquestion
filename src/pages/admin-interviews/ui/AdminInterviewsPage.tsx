import Link from 'next/link';
import { ArchiveIcon, DownloadIcon } from 'lucide-react';
import { getAudioStorageStats } from '@/entities/answer/server';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { listSessionsForAdmin } from '@/entities/session/server';
import { ImportInterviewForm } from '@/features/import-interview';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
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
  const [interviews, sessions, storageStats] = await Promise.all([
    listInterviewsForAdmin(),
    listSessionsForAdmin({ limit: 30 }),
    getAudioStorageStats(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Interviews &amp; Sessions</h1>
          <p className="text-sm text-muted-foreground">
            Manage published interview versions and review recorded sessions.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            render={<a href={`${API_ROUTES.ADMIN_EXPORT}?format=csv`} />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <DownloadIcon data-icon="inline-start" />
            Export CSV
          </Button>
          <Button
            render={<a href={`${API_ROUTES.ADMIN_EXPORT}?format=json`} />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <DownloadIcon data-icon="inline-start" />
            Export JSON
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-3 text-sm">
            <ArchiveIcon className="size-4 text-muted-foreground" />
            <span>
              Audio tersimpan di Supabase Storage:{' '}
              <strong>
                {storageStats.storedFileCount} file ({formatBytes(storageStats.storedTotalBytes)})
              </strong>{' '}
              · Siap diarsipkan:{' '}
              <strong>
                {storageStats.unarchivedCompletedCount} file (
                {formatBytes(storageStats.unarchivedCompletedBytes)})
              </strong>
            </span>
          </div>
          <Button
            render={<Link href={PAGE_ROUTES.ADMIN_ARCHIVE} />}
            nativeButton={false}
            variant="secondary"
            size="sm"
          >
            Kelola Backup Webhook &amp; Purge
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Published Interviews</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Completed</TableHead>
                <TableHead>Link</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {interviews.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <Link
                      href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                      className="underline underline-offset-4"
                    >
                      {item.title}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{item.slug}</TableCell>
                  <TableCell>
                    {item.publishedVersion ? <Badge>v{item.publishedVersion}</Badge> : '-'}
                  </TableCell>
                  <TableCell>{item.sessionCount}</TableCell>
                  <TableCell>{item.completedCount}</TableCell>
                  <TableCell>
                    <Link
                      href={PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}
                      className="text-xs text-muted-foreground underline underline-offset-4"
                    >
                      Open respondent link
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Interview</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Answers</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Inspect</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{s.interviewTitle}</TableCell>
                  <TableCell>
                    <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>
                      {s.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{s.activeAnswerCount}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.startedAt.toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
                      className="text-xs underline underline-offset-4"
                    >
                      View detail
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ImportInterviewForm />
    </div>
  );
}
