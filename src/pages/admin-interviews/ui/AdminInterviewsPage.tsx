import Link from 'next/link';
import { ClipboardListIcon, PlusIcon, SearchXIcon } from 'lucide-react';
import { listInterviewsForAdmin } from '@/entities/interview/server';
import { LiveInterviewBadge } from '@/entities/session';
import { InterviewRowActions } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { formatInterviewStatusLabel } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
import { AdminInterviewsFilterBar } from './AdminInterviewsFilterBar';

const VALID_STATUSES = new Set(['draft', 'published', 'archived'] as const);

export async function AdminInterviewsPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; status?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const query = sp.q?.trim() ?? '';
  const status =
    sp.status && VALID_STATUSES.has(sp.status as 'draft' | 'published' | 'archived')
      ? (sp.status as 'draft' | 'published' | 'archived')
      : undefined;

  const interviews = await listInterviewsForAdmin({
    query: query || undefined,
    status,
  });

  const hasFilters = Boolean(query || status);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Daftar Wawancara</h1>
          <p className="text-sm text-muted-foreground">
            Buat wawancara baru, atur pertanyaan, dan kelola status penayangan.
          </p>
        </div>
        <Button render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} prefetch={false} />} nativeButton={false}>
          <PlusIcon className="size-4" aria-hidden="true" />
          Buat Wawancara
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminInterviewsFilterBar initialQuery={query} initialStatus={status ?? ''} />
        <p className="text-xs text-muted-foreground">
          {interviews.length} wawancara ditampilkan
        </p>
      </div>

      {interviews.length === 0 ? (
        <div className="rounded-2xl border border-border/60 bg-card">
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                {hasFilters ? <SearchXIcon /> : <ClipboardListIcon />}
              </EmptyMedia>
              <EmptyTitle>
                {hasFilters ? 'Tidak ada wawancara yang cocok' : 'Belum ada wawancara'}
              </EmptyTitle>
              <EmptyDescription>
                {hasFilters
                  ? 'Coba ubah kata kunci pencarian atau pilih semua status.'
                  : 'Tambahkan proyek wawancara pertama agar link narasumber siap dibagikan.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {hasFilters ? (
                <Button
                  variant="outline"
                  render={<Link href={PAGE_ROUTES.ADMIN_HOME} prefetch={false} />}
                  nativeButton={false}
                >
                  Tampilkan Semua
                </Button>
              ) : (
                <Button render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} prefetch={false} />} nativeButton={false}>
                  <PlusIcon className="size-4" aria-hidden="true" />
                  Buat Wawancara Pertama
                </Button>
              )}
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <GroupedList>
          {interviews.map((item) => {
            const isPublished = item.status === 'published';
            return (
              <GroupedListItem
                key={item.id}
                interactive
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={PAGE_ROUTES.ADMIN_INTERVIEW(item.id)}
                      prefetch={false}
                      className="truncate text-sm font-medium text-foreground hover:underline"
                    >
                      {item.title}
                    </Link>
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span
                        className={
                          isPublished
                            ? 'size-1.5 rounded-full bg-emerald-500'
                            : 'size-1.5 rounded-full bg-muted-foreground/60'
                        }
                        aria-hidden="true"
                      />
                      {formatInterviewStatusLabel(item.status)}
                    </span>
                    <LiveInterviewBadge interviewId={item.id} />
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-mono">/i/{item.slug}</span>
                    {' · '}
                    {item.questionCount} pertanyaan ({item.estimatedMinutes} mnt)
                    {' · '}
                    {item.sessionCount} sesi ({item.completedCount} selesai)
                    {item.activeWebhookCount > 0 ? ` · ${item.activeWebhookCount} webhook` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center justify-end">
                  <InterviewRowActions
                    interviewId={item.id}
                    slug={item.slug}
                    title={item.title}
                    status={item.status}
                    sessionCount={item.sessionCount}
                  />
                </div>
              </GroupedListItem>
            );
          })}
        </GroupedList>
      )}
    </div>
  );
}
