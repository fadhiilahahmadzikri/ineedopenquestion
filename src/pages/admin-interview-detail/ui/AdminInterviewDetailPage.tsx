import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getInterviewByIdForAdmin } from '@/entities/interview/server';
import { listSessionsForAdmin } from '@/entities/session/server';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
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

export async function AdminInterviewDetailPage({
  params,
}: {
  params: Promise<{ interviewId: string }>;
}) {
  const { interviewId } = await params;
  const interview = await getInterviewByIdForAdmin(interviewId);
  if (!interview) notFound();

  const sessions = await listSessionsForAdmin({ interviewId, limit: 100 });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={PAGE_ROUTES.ADMIN_HOME}
            className="text-xs text-muted-foreground underline underline-offset-4"
          >
            &lsaquo; Back to interviews
          </Link>
          <h1 className="mt-1 text-xl font-semibold">{interview.title}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono">{interview.slug}</span>
            {interview.latestVersion ? <Badge>v{interview.latestVersion}</Badge> : null}
          </div>
        </div>

        <Button
          render={<a href={`${API_ROUTES.ADMIN_EXPORT}?interviewId=${interview.id}&format=csv`} />}
          nativeButton={false}
          variant="outline"
          size="sm"
        >
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sessions ({sessions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Session ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Active Answers</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs">{s.id.slice(0, 8)}…</TableCell>
                  <TableCell>
                    <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>
                      {s.status}
                    </Badge>
                  </TableCell>
                  <TableCell>v{s.version}</TableCell>
                  <TableCell>{s.activeAnswerCount}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.startedAt.toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={PAGE_ROUTES.ADMIN_SESSION(s.id)}
                      className="text-xs underline underline-offset-4"
                    >
                      Open
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
