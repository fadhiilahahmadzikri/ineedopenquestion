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
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Riwayat Pengiriman Arsip</CardTitle>
      </CardHeader>
      <CardContent>
        {batches.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Belum ada paket arsip yang dikirim.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Jumlah Audio</TableHead>
                <TableHead>Ukuran</TableHead>
                <TableHead>Bagian ZIP</TableHead>
                <TableHead>Audio Dihapus</TableHead>
                <TableHead>Catatan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="text-xs text-muted-foreground">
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
                  <TableCell>{formatBytes(b.totalAudioBytes)}</TableCell>
                  <TableCell>{b.zipPartCount}</TableCell>
                  <TableCell>
                    <Badge variant={b.deletedFromStorage ? 'default' : 'outline'}>
                      {b.deletedFromStorage ? 'Ya' : 'Tidak'}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                    {b.errorMessage ?? '-'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
