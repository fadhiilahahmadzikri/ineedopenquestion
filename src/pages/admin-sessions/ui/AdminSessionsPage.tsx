import Link from 'next/link';
import { DownloadIcon } from 'lucide-react';
import { listSessionsForAdmin } from '@/entities/session/server';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { formatSessionStatusLabel } from '@/shared/i18n';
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

export async function AdminSessionsPage() {
  const sessions = await listSessionsForAdmin({ limit: 100 });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Jawaban Masuk</h1>
          <p className="text-sm text-muted-foreground">
            Dengarkan rekaman suara, baca transkrip, atau unduh semua jawaban responden.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            render={<a href={`${API_ROUTES.ADMIN_EXPORT}?format=csv`} />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <DownloadIcon data-icon="inline-start" />
            Unduh Excel (CSV)
          </Button>
          <Button
            render={<a href={`${API_ROUTES.ADMIN_EXPORT}?format=json`} />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <DownloadIcon data-icon="inline-start" />
            Unduh Data (JSON)
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat Narasumber ({sessions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada jawaban wawancara yang masuk.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Wawancara</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jawaban Terisi</TableHead>
                  <TableHead>Waktu Mulai</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.interviewTitle}</TableCell>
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
    </div>
  );
}
