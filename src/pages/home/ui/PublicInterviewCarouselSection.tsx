'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  MessageSquareTextIcon,
  RefreshCwIcon,
  SearchIcon,
  UserRoundIcon,
  XIcon,
} from 'lucide-react';
import type { PublicInterviewCatalogResult } from '@/entities/interview';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button, buttonVariants } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { Input } from '@/shared/ui/input';
import { CornerAnchorSquares, RailSection } from '@/shared/ui/landing-rails';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';

interface PublicInterviewCarouselSectionProps {
  initialCatalog: PublicInterviewCatalogResult;
  initialError?: string | null;
}

export function PublicInterviewCarouselSection({
  initialCatalog,
  initialError = null,
}: PublicInterviewCarouselSectionProps) {
  const [query, setQuery] = useState('');
  const [selectedOrganizer, setSelectedOrganizer] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<PublicInterviewCatalogResult>(initialCatalog);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(initialCatalog.items.length > 1);
  const [retryCounter, setRetryCounter] = useState(0);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const hasInteractedRef = useRef(false);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!hasInteractedRef.current && retryCounter === 0) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (trimmedQuery) params.set('q', trimmedQuery);
        if (selectedOrganizer) params.set('organizer', selectedOrganizer);
        const queryString = params.toString();
        const url = queryString
          ? `${API_ROUTES.PUBLIC_INTERVIEWS}?${queryString}`
          : API_ROUTES.PUBLIC_INTERVIEWS;

        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error('Gagal memuat daftar wawancara.');
        }
        const data = (await response.json()) as PublicInterviewCatalogResult;
        setCatalog(data);
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar wawancara.');
      } finally {
        setLoading(false);
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, selectedOrganizer, retryCounter]);

  const visibleItems = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    return catalog.items.filter((item) => {
      if (
        selectedOrganizer &&
        item.organizerName.toLowerCase() !== selectedOrganizer.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.organizerName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q)
      );
    });
  }, [catalog.items, selectedOrganizer, trimmedQuery]);

  const updateScrollButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(maxScroll - el.scrollLeft > 4);
  };

  useEffect(() => {
    updateScrollButtons();
  }, [visibleItems.length]);

  const scrollTrackBy = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: direction * step, behavior: 'smooth' });
    } else {
      el.scrollLeft += direction * step;
    }
  };

  const resetFilters = () => {
    hasInteractedRef.current = true;
    setQuery('');
    setSelectedOrganizer(null);
  };

  const organizers = catalog.organizers;

  return (
    <RailSection id="discover" className="pt-4 pb-6 md:pt-6 md:pb-8">
      <div className="relative border-y border-border bg-background">
        <CornerAnchorSquares />

        <div className="flex flex-col gap-5 border-b border-border p-6 md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="space-y-1.5">
              <h2 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
                Jelajahi wawancara aktif
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Cari nama pembuat atau judul wawancara yang dibagikan kepada Anda, lalu buka kartu
                wawancara untuk langsung mulai berbicara.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 self-start md:self-auto">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="min-h-11 min-w-11 rounded-xl"
                disabled={!canScrollPrev || visibleItems.length <= 1}
                onClick={() => scrollTrackBy(-1)}
                aria-label="Geser kartu wawancara ke kiri"
              >
                <ChevronLeftIcon className="size-4" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="min-h-11 min-w-11 rounded-xl"
                disabled={!canScrollNext || visibleItems.length <= 1}
                onClick={() => scrollTrackBy(1)}
                aria-label="Geser kartu wawancara ke kanan"
              >
                <ChevronRightIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <label htmlFor="public-creator-search" className="sr-only">
                Cari nama pembuat atau judul wawancara
              </label>
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="public-creator-search"
                type="search"
                value={query}
                onChange={(e) => {
                  hasInteractedRef.current = true;
                  setQuery(e.target.value);
                }}
                placeholder="Cari nama pembuat atau judul wawancara…"
                className="min-h-11 rounded-xl pr-11 pl-10"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    hasInteractedRef.current = true;
                    setQuery('');
                  }}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {organizers.length > 0 ? (
              <div
                role="group"
                aria-label="Filter berdasarkan penyelenggara"
                className="flex items-center gap-2 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  aria-pressed={selectedOrganizer === null}
                  onClick={() => {
                    hasInteractedRef.current = true;
                    setSelectedOrganizer(null);
                  }}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selectedOrganizer === null
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-surface-tray text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  Semua Penyelenggara
                </button>
                {organizers.map((org) => {
                  const active =
                    selectedOrganizer !== null &&
                    selectedOrganizer.toLowerCase() === org.name.toLowerCase();
                  return (
                    <button
                      key={org.name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        hasInteractedRef.current = true;
                        setSelectedOrganizer(active ? null : org.name);
                      }}
                      className={cn(
                        'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-surface-tray text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      <span>{org.name}</span>
                      <span className={active ? 'text-primary-foreground/80' : 'text-muted-foreground/75'}>
                        ({org.interviewCount})
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span role="status" aria-live="polite" className="inline-flex items-center gap-2">
              {loading ? <Spinner className="size-3.5" /> : null}
              {loading
                ? 'Memuat daftar wawancara…'
                : selectedOrganizer
                  ? `Menampilkan ${visibleItems.length} wawancara dari ${selectedOrganizer}`
                  : trimmedQuery
                    ? `Ditemukan ${visibleItems.length} wawancara untuk "${trimmedQuery}"`
                    : `Menampilkan ${visibleItems.length} wawancara aktif`}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 md:p-8">
          {error ? (
            <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
              <AlertDescription className="text-sm">{error}</AlertDescription>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 rounded-xl"
                onClick={() => setRetryCounter((n) => n + 1)}
              >
                <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                Coba Lagi
              </Button>
            </Alert>
          ) : visibleItems.length === 0 ? (
            <div className="rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
              <Empty className="rounded-xl border-0 bg-card py-12 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <SearchIcon className="size-5" aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>
                    {trimmedQuery || selectedOrganizer
                      ? 'Wawancara tidak ditemukan'
                      : 'Belum ada wawancara publik tersedia'}
                  </EmptyTitle>
                  <EmptyDescription>
                    {trimmedQuery || selectedOrganizer
                      ? 'Coba ubah nama pembuat atau kata kunci lain, atau tampilkan semua wawancara.'
                      : 'Penyelenggara belum menerbitkan wawancara ke katalog publik.'}
                  </EmptyDescription>
                </EmptyHeader>
                {trimmedQuery || selectedOrganizer ? (
                  <EmptyContent>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 rounded-xl"
                      onClick={resetFilters}
                    >
                      Tampilkan Semua
                    </Button>
                  </EmptyContent>
                ) : null}
              </Empty>
            </div>
          ) : (
            <div
              ref={trackRef}
              onScroll={updateScrollButtons}
              aria-label="Carousel daftar wawancara"
              className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2"
            >
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  className="w-[88%] shrink-0 snap-start sm:w-[48%] lg:w-[32.2%]"
                >
                  <div className="h-full rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] transition-transform duration-200 hover:-translate-y-0.5">
                    <article className="flex h-full flex-col justify-between gap-4 rounded-xl bg-card p-5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <SkeuomorphicShelter size="sm" tone="neutral">
                              <UserRoundIcon className="size-3.5" aria-hidden="true" />
                            </SkeuomorphicShelter>
                            <span className="truncate text-xs font-medium text-foreground">
                              {item.organizerName}
                            </span>
                          </div>
                          <Badge variant="squircleNeutral">
                            {item.locale === 'en-US' ? 'English' : 'Indonesia'}
                          </Badge>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-semibold tracking-tight text-foreground">
                            {item.title}
                          </h3>
                          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {item.description?.trim() ||
                              'Sesi wawancara suara terpandu langsung dari browser.'}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3.5 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="squircleNeutral">
                            <MessageSquareTextIcon className="size-3" aria-hidden="true" />
                            {item.questionCount} pertanyaan
                          </Badge>
                          <Badge variant="squircleSky">
                            <ClockIcon className="size-3" aria-hidden="true" />~
                            {item.estimatedMinutes} mnt
                          </Badge>
                          {item.selfieMode !== 'disabled' ? (
                            <Badge variant="squircleAmber">
                              <CameraIcon className="size-3" aria-hidden="true" />
                              {item.selfieMode === 'required' ? 'Selfie wajib' : 'Selfie opsional'}
                            </Badge>
                          ) : null}
                        </div>

                        <Link
                          href={PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}
                          className={cn(
                            buttonVariants({ variant: 'default' }),
                            'min-h-11 w-full justify-between rounded-xl px-4 text-sm font-medium',
                          )}
                        >
                          <span>Mulai Wawancara</span>
                          <ArrowRightIcon aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </RailSection>
  );
}
