'use client';

import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';

interface TimelineEmptyStateProps {
  hasActiveSearch: boolean;
  onResetSearch?: () => void;
}

export function TimelineEmptyState({ hasActiveSearch, onResetSearch }: TimelineEmptyStateProps) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card">
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="emblem" emblemSize="md" />
          <EmptyTitle>
            {hasActiveSearch ? 'Tidak ada jawaban yang cocok' : 'Belum ada jawaban terekam'}
          </EmptyTitle>
          <EmptyDescription>
            {hasActiveSearch
              ? 'Ubah kata kunci pencarian atau tampilkan semua jawaban.'
              : 'Narasumber belum menyimpan jawaban apa pun pada sesi ini.'}
          </EmptyDescription>
        </EmptyHeader>
        {hasActiveSearch && onResetSearch ? (
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="default"
              className="max-md:min-h-11"
              onClick={onResetSearch}
            >
              Tampilkan Semua
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    </div>
  );
}
