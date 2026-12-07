'use client';

import Link from 'next/link';
import { EyeIcon, MessageSquareTextIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { formatSessionStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Empty,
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';

export interface AdminSessionRowItem {
  id: string;
  interviewTitle: string;
  status: string;
  activeAnswerCount: number;
  startedAt: Date | string;
}

interface AdminSessionsTableProps {
  sessions: AdminSessionRowItem[];
  showInterviewColumn?: boolean;
  emptyMessage?: string;
}

export function AdminSessionsTable({
  sessions,
  showInterviewColumn = true,
  emptyMessage = 'Belum ada jawaban wawancara yang masuk.',
}: AdminSessionsTableProps) {
  if (sessions.length === 0) {
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MessageSquareTextIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>Belum ada jawaban</EmptyTitle>
          <EmptyDescription>{emptyMessage}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {showInterviewColumn ? <TableHead className="pl-6">Wawancara</TableHead> : null}
          <TableHead className={showInterviewColumn ? undefined : 'pl-6'}>Status</TableHead>
          <TableHead>Jawaban Terisi</TableHead>
          <TableHead className="hidden sm:table-cell">Waktu Mulai</TableHead>
          <TableHead className="sticky right-0 z-10 border-l border-border/60 bg-card pr-6 text-right">
            Aksi
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sessions.map((s) => (
          <TableRow key={s.id}>
            {showInterviewColumn ? (
              <TableCell className="max-w-xs truncate pl-6 font-medium">
                {s.interviewTitle}
              </TableCell>
            ) : null}
            <TableCell className={showInterviewColumn ? undefined : 'pl-6'}>
              <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>
                {formatSessionStatusLabel(s.status)}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground">{s.activeAnswerCount} pertanyaan</TableCell>
            <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
              {new Date(s.startedAt).toLocaleString('id-ID')}
            </TableCell>
            <TableCell className="sticky right-0 z-10 border-l border-border/60 bg-card pr-6 text-right">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      render={<Link href={PAGE_ROUTES.ADMIN_SESSION(s.id)} />}
                      nativeButton={false}
                      variant="ghost"
                      size="icon"
                      className="max-md:size-11 md:size-8"
                      aria-label="Lihat detail jawaban"
                    />
                  }
                >
                  <EyeIcon aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent>Lihat detail jawaban</TooltipContent>
              </Tooltip>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
