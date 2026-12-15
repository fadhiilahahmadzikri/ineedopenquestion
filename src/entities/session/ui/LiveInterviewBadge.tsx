'use client';

import { useQuery } from '@tanstack/react-query';
import { HatGlassesIcon } from 'lucide-react';
import Link from 'next/link';
import { LIVE_PRESENCE_CONFIG, PAGE_ROUTES } from '@/shared/config';
import { formatSessionQuestionPositionLabel } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Avatar, AvatarFallback, AvatarGroup } from '@/shared/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  fetchLiveInterviewSessionsClient,
  type LiveInterviewSessionItem,
} from '../api/session-live.client';
import { extractRespondentInitials } from '../lib/session-progress';
import { useAdminLivePresence } from './AdminLivePresenceProvider';

const INITIAL_AVATAR_TONES = [
  'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200',
] as const;

function getRespondentAvatarTone(sessionId: string, initials: string | null): string {
  if (!initials) {
    return 'bg-muted text-foreground';
  }
  let hash = 0;
  for (let i = 0; i < sessionId.length; i += 1) {
    hash = (hash + sessionId.charCodeAt(i)) % INITIAL_AVATAR_TONES.length;
  }
  return INITIAL_AVATAR_TONES[hash]!;
}

function formatRespondentDisplayName(name: string | null): string {
  const trimmed = name?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'Narasumber anonim';
}

function LiveRespondentAvatarGlyph({
  session,
  size = 'default',
  className,
}: {
  session: LiveInterviewSessionItem;
  size?: 'default' | 'sm';
  className?: string;
}) {
  const initials = extractRespondentInitials(session.respondentName);
  const toneClass = getRespondentAvatarTone(session.id, initials);

  return (
    <Avatar size={size} className={className}>
      <AvatarFallback className={cn('font-semibold', toneClass)}>
        {initials ? (
          <span className={size === 'sm' ? 'text-[10px]' : 'text-xs'}>{initials}</span>
        ) : (
          <HatGlassesIcon className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden="true" />
        )}
      </AvatarFallback>
    </Avatar>
  );
}

export function LiveInterviewBadge({ interviewId }: { interviewId: string }) {
  const { liveCountByInterviewId, liveKeysByInterviewId } = useAdminLivePresence();
  const liveCount = liveCountByInterviewId[interviewId] ?? 0;
  const presenceKeys = liveKeysByInterviewId[interviewId] ?? [];
  const presenceKeysKey = presenceKeys.join(',');

  const { data: sessions = [] } = useQuery({
    queryKey: ['admin-sessions', 'live-active', interviewId, presenceKeysKey],
    queryFn: ({ signal }) =>
      fetchLiveInterviewSessionsClient({
        interviewId,
        presenceKeys,
        signal,
      }),
    enabled: liveCount > 0 && presenceKeys.length > 0,
    staleTime: LIVE_PRESENCE_CONFIG.QUERY_STALE_MS,
    refetchOnWindowFocus: false,
  });

  if (liveCount <= 0) return null;

  if (sessions.length === 0) {
    const placeholderCount = Math.min(liveCount, LIVE_PRESENCE_CONFIG.MAX_VISIBLE_AVATARS);
    const pendingOverflow = Math.max(0, liveCount - placeholderCount);

    return (
      <AvatarGroup role="group" aria-label={`${liveCount} narasumber sedang aktif`}>
        {Array.from({ length: placeholderCount }).map((_, idx) => (
          <Avatar key={idx}>
            <AvatarFallback className="bg-muted text-muted-foreground">
              <HatGlassesIcon className="size-4" aria-hidden="true" />
            </AvatarFallback>
          </Avatar>
        ))}
        {pendingOverflow > 0 ? (
          <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums ring-2 ring-background">
            +{pendingOverflow}
          </span>
        ) : null}
      </AvatarGroup>
    );
  }

  const visibleSessions = sessions.slice(0, LIVE_PRESENCE_CONFIG.MAX_VISIBLE_AVATARS);
  const totalActiveCount = Math.max(liveCount, sessions.length);
  const overflowCount = Math.max(0, totalActiveCount - visibleSessions.length);

  return (
    <AvatarGroup role="group" aria-label={`${totalActiveCount} narasumber sedang aktif`}>
      {visibleSessions.map((session) => {
        const displayName = formatRespondentDisplayName(session.respondentName);
        const positionLabel = formatSessionQuestionPositionLabel({
          stage: session.currentQuestionStage,
          questionNumber: session.currentQuestionNumber,
        });
        const label =
          positionLabel === '-' ? displayName : `${displayName} · ${positionLabel}`;

        return (
          <Tooltip key={session.id}>
            <TooltipTrigger
              render={
                <Link
                  href={PAGE_ROUTES.ADMIN_SESSION(session.id)}
                  aria-label={label}
                  className="relative inline-flex rounded-full transition-transform hover:z-10 hover:-translate-y-0.5 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              }
            >
              <LiveRespondentAvatarGlyph
                session={session}
                className="ring-2 ring-background"
              />
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p className="font-medium">{displayName}</p>
              <p className="text-[11px] opacity-80">
                {positionLabel === '-' ? 'Sedang aktif' : `Sedang di ${positionLabel}`}
              </p>
            </TooltipContent>
          </Tooltip>
        );
      })}

      {overflowCount > 0 ? (
        <Popover>
          <Tooltip>
            <TooltipTrigger
              render={
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      aria-label={`Lihat ${overflowCount} narasumber aktif lainnya (${totalActiveCount} total)`}
                      className="relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-muted px-1.5 text-xs font-semibold text-foreground tabular-nums ring-2 ring-background transition-colors hover:z-10 hover:bg-muted/80 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  }
                />
              }
            >
              +{overflowCount}
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Lihat daftar {totalActiveCount} narasumber aktif
            </TooltipContent>
          </Tooltip>
          <PopoverContent align="end" className="w-72 p-2">
            <div className="mb-1.5 flex items-center justify-between px-2 pt-0.5 text-xs font-medium text-muted-foreground">
              <span>Sedang aktif</span>
              <span className="tabular-nums">{totalActiveCount}</span>
            </div>
            <div className="max-h-64 space-y-0.5 overflow-y-auto">
              {sessions.map((session) => {
                const displayName = formatRespondentDisplayName(session.respondentName);
                const positionLabel = formatSessionQuestionPositionLabel({
                  stage: session.currentQuestionStage,
                  questionNumber: session.currentQuestionNumber,
                });

                return (
                  <Link
                    key={session.id}
                    href={PAGE_ROUTES.ADMIN_SESSION(session.id)}
                    className="flex min-h-10 items-center gap-2.5 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <LiveRespondentAvatarGlyph session={session} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">{displayName}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {positionLabel === '-' ? 'Sedang aktif' : positionLabel}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
            {totalActiveCount > sessions.length ? (
              <p className="border-t px-2 pt-1.5 mt-1.5 text-[11px] text-muted-foreground">
                Menampilkan {sessions.length} dari {totalActiveCount} sesi aktif
              </p>
            ) : null}
          </PopoverContent>
        </Popover>
      ) : null}
    </AvatarGroup>
  );
}
