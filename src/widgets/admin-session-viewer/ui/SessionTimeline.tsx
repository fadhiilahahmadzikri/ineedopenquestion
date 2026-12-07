'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquareTextIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { SessionAnswerItem } from '@/features/export-responses';
import {
  AmbientAudioSource,
  decodeAudioTrack,
  getAudioContextConstructor,
  type DecodedAudioAnalysis,
} from '@/shared/lib/voice';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList } from '@/shared/ui/grouped-list';
import { AnswerDetailModal } from './AnswerDetailModal';
import { AnswerRecordCard } from './AnswerRecordCard';
import type { TrackDecodeStatus } from './WaveformScrubTimeline';

interface SessionTimelineProps {
  items: SessionAnswerItem[];
  hasActiveSearch?: boolean;
  onResetSearch?: () => void;
}

interface TrackUiMeta {
  status: TrackDecodeStatus;
  peaks: number[] | null;
  duration: number;
}

const MAX_CONCURRENT_BACKGROUND_DECODES = 2;

export function SessionTimeline({
  items,
  hasActiveSearch = false,
  onResetSearch,
}: SessionTimelineProps) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackGenRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const playOriginRef = useRef<{
    trackId: string;
    offsetSeconds: number;
    startedAtCtxTime: number;
    duration: number;
  } | null>(null);

  const decodedCacheRef = useRef<Map<string, DecodedAudioAnalysis>>(new Map());
  const inFlightDecodesRef = useRef<Map<string, Promise<DecodedAudioAnalysis>>>(new Map());
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const activeBackgroundCountRef = useRef(0);
  const backgroundWaitersRef = useRef<Array<() => void>>([]);

  const [ambientSource] = useState(() => new AmbientAudioSource());
  const [trackMetaById, setTrackMetaById] = useState<Record<string, TrackUiMeta>>({});
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [pausedOffsetByTrack, setPausedOffsetByTrack] = useState<Record<string, number>>({});
  const [detailAnswerId, setDetailAnswerId] = useState<string | null>(null);

  const ensureAudioGraph = useCallback((): {
    ctx: AudioContext;
    analyser: AnalyserNode;
  } | null => {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;

    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    } else if (!analyserRef.current) {
      const analyser = audioCtxRef.current.createAnalyser();
      analyser.connect(audioCtxRef.current.destination);
      analyserRef.current = analyser;
    }

    return { ctx: audioCtxRef.current, analyser: analyserRef.current };
  }, []);

  const stopProgressLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const stopActiveSourceNode = useCallback(() => {
    playbackGenRef.current += 1;
    stopProgressLoop();

    const prevSource = sourceNodeRef.current;
    if (prevSource) {
      prevSource.onended = null;
      try {
        prevSource.stop();
      } catch {
        // Ignore if source already ended before stop().
      }
      try {
        prevSource.disconnect();
      } catch {
        // Safe cleanup when already disconnected.
      }
      sourceNodeRef.current = null;
    }

    ambientSource.clear(analyserRef.current);
  }, [ambientSource, stopProgressLoop]);

  useEffect(() => {
    const controllers = abortControllersRef.current;
    const ctxRef = audioCtxRef;

    return () => {
      playbackGenRef.current += 1;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      const activeSource = sourceNodeRef.current;
      if (activeSource) {
        activeSource.onended = null;
        try {
          activeSource.stop();
        } catch {}
        try {
          activeSource.disconnect();
        } catch {}
        sourceNodeRef.current = null;
      }
      for (const ctrl of controllers.values()) {
        ctrl.abort();
      }
      controllers.clear();
      ambientSource.clear(analyserRef.current);
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
      }
      ctxRef.current = null;
      analyserRef.current = null;
    };
  }, [ambientSource]);

  const ensureTrackDecoded = useCallback(
    (item: SessionAnswerItem, priority: 'high' | 'normal'): Promise<DecodedAudioAnalysis> => {
      const audioUrl = item.audioStreamUrl;
      if (!audioUrl) {
        return Promise.reject(new Error('No audio stream URL.'));
      }

      const cached = decodedCacheRef.current.get(item.id);
      if (cached) {
        return Promise.resolve(cached);
      }

      const existingPromise = inFlightDecodesRef.current.get(item.id);
      if (existingPromise) {
        return existingPromise;
      }

      const fallbackDuration =
        item.audioDurationMs !== null && item.audioDurationMs > 0 ? item.audioDurationMs / 1000 : 0;

      const task = (async () => {
        let acquiredBgSlot = false;
        if (priority === 'normal') {
          if (activeBackgroundCountRef.current >= MAX_CONCURRENT_BACKGROUND_DECODES) {
            await new Promise<void>((resolve) => {
              backgroundWaitersRef.current.push(resolve);
            });
          }
          activeBackgroundCountRef.current += 1;
          acquiredBgSlot = true;
        }

        const controller = new AbortController();
        abortControllersRef.current.set(item.id, controller);

        setTrackMetaById((prev) => ({
          ...prev,
          [item.id]: {
            status: 'loading',
            peaks: prev[item.id]?.peaks ?? null,
            duration: prev[item.id]?.duration ?? fallbackDuration,
          },
        }));

        try {
          const graph = ensureAudioGraph();
          if (!graph) {
            throw new Error('Web Audio API is unavailable in this browser.');
          }
          const analysis = await decodeAudioTrack(audioUrl, graph.ctx, controller.signal);
          decodedCacheRef.current.set(item.id, analysis);
          setTrackMetaById((prev) => ({
            ...prev,
            [item.id]: {
              status: 'ready',
              peaks: analysis.peaks,
              duration: analysis.duration,
            },
          }));
          return analysis;
        } catch (err) {
          if (!controller.signal.aborted) {
            setTrackMetaById((prev) => ({
              ...prev,
              [item.id]: {
                status: 'error',
                peaks: null,
                duration: prev[item.id]?.duration ?? fallbackDuration,
              },
            }));
          }
          throw err;
        } finally {
          abortControllersRef.current.delete(item.id);
          inFlightDecodesRef.current.delete(item.id);
          if (acquiredBgSlot) {
            activeBackgroundCountRef.current = Math.max(
              0,
              activeBackgroundCountRef.current - 1,
            );
            const nextWaiter = backgroundWaitersRef.current.shift();
            nextWaiter?.();
          }
        }
      })();

      inFlightDecodesRef.current.set(item.id, task);
      return task;
    },
    [ensureAudioGraph],
  );

  const startPlaybackAtOffset = useCallback(
    async (item: SessionAnswerItem, analysis: DecodedAudioAnalysis, rawOffset: number) => {
      const graph = ensureAudioGraph();
      if (!graph) {
        toast.error('Browser tidak mendukung pemutar Web Audio.');
        return;
      }

      if (playOriginRef.current && playOriginRef.current.trackId !== item.id) {
        const prevOrigin = playOriginRef.current;
        const prevElapsed = Math.min(
          prevOrigin.duration,
          prevOrigin.offsetSeconds + Math.max(0, graph.ctx.currentTime - prevOrigin.startedAtCtxTime),
        );
        setPausedOffsetByTrack((prev) => ({ ...prev, [prevOrigin.trackId]: prevElapsed }));
      }

      stopActiveSourceNode();

      if (graph.ctx.state === 'suspended') {
        await graph.ctx.resume();
      }

      const maxStartOffset = Math.max(0, analysis.duration - 0.02);
      const safeOffset = Math.max(0, Math.min(maxStartOffset, rawOffset));
      const myGen = playbackGenRef.current;

      const source = graph.ctx.createBufferSource();
      source.buffer = analysis.buffer;
      source.connect(graph.analyser);
      ambientSource.setActive(graph.ctx, graph.analyser);

      source.onended = () => {
        if (playbackGenRef.current !== myGen) return;
        stopProgressLoop();
        sourceNodeRef.current = null;
        playOriginRef.current = null;
        ambientSource.clear(graph.analyser);
        setIsPlaying(false);
        setCurrentTime(0);
        setPausedOffsetByTrack((prev) => ({ ...prev, [item.id]: 0 }));
      };

      const startedAtCtxTime = graph.ctx.currentTime;
      playOriginRef.current = {
        trackId: item.id,
        offsetSeconds: safeOffset,
        startedAtCtxTime,
        duration: analysis.duration,
      };
      sourceNodeRef.current = source;

      setCurrentTrackId(item.id);
      setCurrentTime(safeOffset);
      setIsPlaying(true);
      setPausedOffsetByTrack((prev) => ({ ...prev, [item.id]: safeOffset }));

      source.start(0, safeOffset);

      const tickProgress = () => {
        if (playbackGenRef.current !== myGen) return;
        const origin = playOriginRef.current;
        const currentCtx = audioCtxRef.current;
        if (!origin || !currentCtx) return;
        const elapsed = origin.offsetSeconds + Math.max(0, currentCtx.currentTime - origin.startedAtCtxTime);
        setCurrentTime(Math.min(origin.duration, elapsed));
        rafIdRef.current = requestAnimationFrame(tickProgress);
      };
      rafIdRef.current = requestAnimationFrame(tickProgress);
    },
    [ambientSource, ensureAudioGraph, stopActiveSourceNode, stopProgressLoop],
  );

  const pauseActiveTrack = useCallback(() => {
    const origin = playOriginRef.current;
    const ctx = audioCtxRef.current;
    const pausedAt =
      origin && ctx
        ? Math.min(origin.duration, origin.offsetSeconds + Math.max(0, ctx.currentTime - origin.startedAtCtxTime))
        : 0;

    stopActiveSourceNode();
    playOriginRef.current = null;
    if (origin) {
      setPausedOffsetByTrack((prev) => ({ ...prev, [origin.trackId]: pausedAt }));
      setCurrentTime(pausedAt);
    }
    setIsPlaying(false);
  }, [stopActiveSourceNode]);

  const handleTogglePlay = useCallback(
    async (item: SessionAnswerItem) => {
      if (!item.audioStreamUrl) return;

      if (currentTrackId === item.id && isPlaying) {
        pauseActiveTrack();
        return;
      }

      try {
        const analysis = await ensureTrackDecoded(item, 'high');
        const resumeAt = pausedOffsetByTrack[item.id] ?? 0;
        const startOffset = resumeAt >= analysis.duration - 0.05 ? 0 : resumeAt;
        await startPlaybackAtOffset(item, analysis, startOffset);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setIsPlaying(false);
        toast.error('Gagal memutar rekaman suara.');
      }
    },
    [
      currentTrackId,
      isPlaying,
      pauseActiveTrack,
      ensureTrackDecoded,
      pausedOffsetByTrack,
      startPlaybackAtOffset,
    ],
  );

  const handleSeekRatio = useCallback(
    async (item: SessionAnswerItem, ratio: number) => {
      if (!item.audioStreamUrl) return;
      const clampedRatio = Math.max(0, Math.min(1, ratio));
      try {
        const analysis = await ensureTrackDecoded(item, 'high');
        const targetSeconds = clampedRatio * analysis.duration;
        await startPlaybackAtOffset(item, analysis, targetSeconds);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setIsPlaying(false);
        toast.error('Gagal memutar rekaman suara.');
      }
    },
    [ensureTrackDecoded, startPlaybackAtOffset],
  );

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card">
        <Empty className="py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MessageSquareTextIcon aria-hidden="true" />
            </EmptyMedia>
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
              <Button type="button" variant="outline" size="sm" onClick={onResetSearch}>
                Tampilkan Semua
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      </div>
    );
  }

  const detailItem = detailAnswerId ? (items.find((i) => i.id === detailAnswerId) ?? null) : null;
  const detailMeta = detailItem ? trackMetaById[detailItem.id] : undefined;
  const detailIsCurrent = detailItem ? currentTrackId === detailItem.id : false;
  const detailFallbackDuration =
    detailItem && detailItem.audioDurationMs !== null && detailItem.audioDurationMs > 0
      ? detailItem.audioDurationMs / 1000
      : 0;
  const detailDuration = detailMeta?.duration ?? detailFallbackDuration;
  const detailTime = detailItem
    ? detailIsCurrent
      ? currentTime
      : (pausedOffsetByTrack[detailItem.id] ?? 0)
    : 0;

  return (
    <>
      <GroupedList>
        {items.map((item) => {
          const isCurrentTrack = currentTrackId === item.id;
          const meta = trackMetaById[item.id];
          const fallbackDuration =
            item.audioDurationMs !== null && item.audioDurationMs > 0 ? item.audioDurationMs / 1000 : 0;
          const trackDuration = meta?.duration ?? fallbackDuration;
          const trackTime = isCurrentTrack ? currentTime : (pausedOffsetByTrack[item.id] ?? 0);

          return (
            <AnswerRecordCard
              key={item.id}
              item={item}
              trackStatus={meta?.status ?? (item.audioStreamUrl ? 'idle' : 'ready')}
              waveformPeaks={meta?.peaks ?? null}
              isCurrentTrack={isCurrentTrack}
              isPlaying={isCurrentTrack && isPlaying}
              currentTime={trackTime}
              durationSeconds={trackDuration}
              audioSource={isCurrentTrack ? ambientSource : null}
              onVisible={() => {
                void ensureTrackDecoded(item, 'normal').catch(() => {});
              }}
              onEnsureLoaded={() => {
                void ensureTrackDecoded(item, 'high').catch(() => {});
              }}
              onTogglePlay={() => void handleTogglePlay(item)}
              onSeekRatio={(ratio) => void handleSeekRatio(item, ratio)}
              onOpenDetail={() => {
                setDetailAnswerId(item.id);
                if (item.audioStreamUrl) {
                  void ensureTrackDecoded(item, 'high').catch(() => {});
                }
              }}
            />
          );
        })}
      </GroupedList>

      <AnswerDetailModal
        item={detailItem}
        open={detailItem !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDetailAnswerId(null);
        }}
        trackStatus={detailMeta?.status ?? (detailItem?.audioStreamUrl ? 'idle' : 'ready')}
        waveformPeaks={detailMeta?.peaks ?? null}
        isCurrentTrack={detailIsCurrent}
        isPlaying={detailIsCurrent && isPlaying}
        currentTime={detailTime}
        durationSeconds={detailDuration}
        onEnsureLoaded={() => {
          if (detailItem?.audioStreamUrl) {
            void ensureTrackDecoded(detailItem, 'high').catch(() => {});
          }
        }}
        onTogglePlay={() => {
          if (detailItem) void handleTogglePlay(detailItem);
        }}
        onSeekRatio={(ratio) => {
          if (detailItem) void handleSeekRatio(detailItem, ratio);
        }}
      />
    </>
  );
}
