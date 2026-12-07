'use client';

import { formatArchiveStatusLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import type { ArchiveBatchSummary } from '../model/types';

export function ArchiveBatchHistory({ batches }: { batches: ArchiveBatchSummary[] }) {
  if (batches.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Riwayat Pengiriman Arsip</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">Waktu</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Audio</TableHead>
              <TableHead className="hidden sm:table-cell">Ukuran</TableHead>
              <TableHead className="hidden md:table-cell">Bagian ZIP</TableHead>
              <TableHead>Dihapus</TableHead>
              <TableHead className="hidden lg:table-cell pr-6">Catatan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batches.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="pl-6 text-xs text-muted-foreground">
                  {new Date(b.createdAt).toLocaleString('id-ID')}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      b.status === 'failed'
                        ? 'destructive'
                        : b.status === 'completed'
                          ? 'default'
                          : 'secondary'
                    }
                  >
                    {formatArchiveStatusLabel(b.status)}
                  </Badge>
                </TableCell>
                <TableCell>{b.fileCount}</TableCell>
                <TableCell className="hidden sm:table-cell">
                  {formatBytes(b.totalAudioBytes)}
                </TableCell>
                <TableCell className="hidden md:table-cell">{b.zipPartCount}</TableCell>
                <TableCell>
                  <Badge variant={b.deletedFromStorage ? 'default' : 'outline'}>
                    {b.deletedFromStorage ? 'Ya' : 'Tidak'}
                  </Badge>
                </TableCell>
                <TableCell className="hidden max-w-xs truncate pr-6 text-xs text-muted-foreground lg:table-cell">
                  {b.errorMessage ?? '-'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
