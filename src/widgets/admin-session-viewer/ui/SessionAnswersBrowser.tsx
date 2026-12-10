'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SearchIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
  retryAnswerTranscriptionClient,
  useSessionAnswersQuery,
  type SessionAnswersResponse,
} from '@/features/export-responses';
import { useDebouncedValue } from '@/shared/lib/hooks';
import { SyncIconButton } from '@/shared/ui/action-icon-button';
import { Input } from '@/shared/ui/input';
import { SessionTimeline } from './SessionTimeline';

interface SessionAnswersBrowserProps {
  sessionId: string;
  initialQuery: string;
  initialData: SessionAnswersResponse;
  headerActions?: ReactNode;
}

export function SessionAnswersBrowser({
  sessionId,
  initialQuery,
  initialData,
  headerActions,
}: SessionAnswersBrowserProps) {
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState(initialQuery);
  const [retryingAnswerId, setRetryingAnswerId] = useState<string | null>(null);
  const debouncedQuery = useDebouncedValue(searchText, 250);

  const { data, isFetching, refetch } = useSessionAnswersQuery(
    sessionId,
    debouncedQuery,
    initialQuery,
    initialData,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const trimmed = debouncedQuery.trim();
    const current = url.searchParams.get('q') ?? '';
    if (trimmed === current) return;
    if (trimmed) {
      url.searchParams.set('q', trimmed);
    } else {
      url.searchParams.delete('q');
    }
    window.history.replaceState(null, '', url.toString());
  }, [debouncedQuery]);

  const activeData = data ?? initialData;
  const hasActiveSearch = Boolean(debouncedQuery.trim() || searchText.trim());

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
  }

  async function handleRetryTranscript(answerId: string) {
    setRetryingAnswerId(answerId);
    try {
      await retryAnswerTranscriptionClient(sessionId, answerId);
      await queryClient.invalidateQueries({ queryKey: ['admin-session-answers', sessionId] });
      toast.success('Transkripsi ulang dijadwalkan di latar belakang.');
    } catch {
      toast.error('Gagal menjadwalkan transkripsi ulang.');
    } finally {
      setRetryingAnswerId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <form onSubmit={handleSubmit} className="flex min-w-[160px] flex-1 items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari pertanyaan, nomor, atau isi jawaban..."
                className="h-10 pr-9 pl-10 max-md:h-11"
                aria-label="Cari jawaban dalam sesi"
              />
              {hasActiveSearch ? (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Reset pencarian jawaban"
                  className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </form>

          <div className="flex shrink-0 items-center gap-2">
            <SyncIconButton syncing={isFetching} onSync={() => void refetch()} />
            {headerActions}
          </div>
        </div>

        {debouncedQuery.trim() ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            Menampilkan {activeData.items.length} dari {activeData.totalCount} jawaban
          </p>
        ) : null}
      </div>

      <SessionTimeline
        items={activeData.items}
        hasActiveSearch={Boolean(debouncedQuery.trim())}
        onResetSearch={() => setSearchText('')}
        onRetryTranscript={(answerId) => void handleRetryTranscript(answerId)}
        retryingAnswerId={retryingAnswerId}
      />
    </div>
  );
}
