'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCwIcon, SearchIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
  retryAnswerTranscriptionClient,
  useSessionAnswersQuery,
  type SessionAnswersResponse,
} from '@/features/export-responses';
import { useDebouncedValue, useIsMobile } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { SyncIconButton } from '@/shared/ui/action-icon-button';
import { Input } from '@/shared/ui/input';
import { SnackBar, SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';
import { SessionTimeline } from './SessionTimeline';

interface SessionAnswersBrowserProps {
  sessionId: string;
  initialQuery: string;
  initialData: SessionAnswersResponse;
  headerActions?: ReactNode;
  mobileSnackBarActions?: (ctx: { syncing: boolean; onSync: () => void }) => ReactNode;
}

export function SessionAnswersBrowser({
  sessionId,
  initialQuery,
  initialData,
  headerActions,
  mobileSnackBarActions,
}: SessionAnswersBrowserProps) {
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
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
    <div
      className={cn(
        'flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:overflow-hidden',
        isMobile && 'pb-24',
      )}
    >
      <div
        data-slot="session-answers-toolbar"
        className="flex shrink-0 flex-col gap-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <form onSubmit={handleSubmit} className="flex min-w-[160px] flex-1 items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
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

          {!isMobile ? (
            <div className="flex shrink-0 items-center gap-2">
              <SyncIconButton syncing={isFetching} onSync={() => void refetch()} />
              {headerActions}
            </div>
          ) : null}
        </div>

        {debouncedQuery.trim() ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            Menampilkan {activeData.items.length} dari {activeData.totalCount} jawaban
          </p>
        ) : null}
      </div>

      <div
        data-slot="session-answers-scroll-region"
        className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1"
      >
        <SessionTimeline
          items={activeData.items}
          hasActiveSearch={Boolean(debouncedQuery.trim())}
          onResetSearch={() => setSearchText('')}
          onRetryTranscript={(answerId) => void handleRetryTranscript(answerId)}
          retryingAnswerId={retryingAnswerId}
        />
      </div>

      {isMobile ? (
        <SnackBar visibility="mobile" aria-label="Tindakan detail sesi jawaban">
          {mobileSnackBarActions ? (
            mobileSnackBarActions({ syncing: isFetching, onSync: () => void refetch() })
          ) : (
            <>
              <SnackBarAction
                variant="secondary"
                disabled={isFetching}
                onClick={() => void refetch()}
                aria-label={isFetching ? 'Menyinkronkan data...' : 'Sinkronkan data'}
              >
                <RefreshCwIcon
                  className={isFetching ? 'motion-safe:animate-spin' : undefined}
                  aria-hidden="true"
                />
              </SnackBarAction>
              {headerActions ? (
                <>
                  <SnackBarDivider />
                  <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                    {headerActions}
                  </div>
                </>
              ) : null}
            </>
          )}
        </SnackBar>
      ) : null}
    </div>
  );
}
