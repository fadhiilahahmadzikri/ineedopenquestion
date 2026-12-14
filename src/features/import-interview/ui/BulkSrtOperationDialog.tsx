'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  RefreshCwIcon,
  SparklesIcon,
  SquareIcon,
} from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import { cn } from '@/shared/lib/utils';
import type { QuestionSrtFreshnessResult } from '../api/interview.client';
import type { BuilderQuestion } from '../model/builder';
import { collectBulkAudioSrtTracks } from '../model/builder-srt-provenance';
import type {
  BulkSrtExecutionResult,
  BulkSrtRateLimitWaitState,
  BulkSrtScope,
} from '../model/bulk-srt-utils';
import type { BulkSrtProgressState } from '../model/use-bulk-question-srt';

interface BulkSrtOperationDialogProps {
  open: boolean;
  initialScope?: BulkSrtScope;
  onOpenChange: (open: boolean) => void;
  questions: readonly BuilderQuestion[];
  audioQuestions: readonly BuilderQuestion[];
  missingSrtCount: number;
  selectedQuestionIds: readonly string[];
  bulkRunning: boolean;
  bulkProgress: BulkSrtProgressState | null;
  rateLimitWait: BulkSrtRateLimitWaitState | null;
  stoppedResult: BulkSrtExecutionResult | null;
  smartScanLoading: boolean;
  smartScanError: string | null;
  smartScanResults: Record<string, QuestionSrtFreshnessResult>;
  onScanSmart: () => Promise<Record<string, QuestionSrtFreshnessResult> | null>;
  onStartBulkSrt: (options: { scope: BulkSrtScope; targetIds?: readonly string[] }) => Promise<void>;
  onCancelBulkSrt: () => void;
}

const SCOPE_OPTIONS: ReadonlyArray<{
  value: BulkSrtScope;
  title: string;
  description: string;
}> = [
  {
    value: 'smart_changed',
    title: 'Smart: Belum Ada & Audio Berubah',
    description:
      'Memeriksa audio yang belum ber-SRT atau file/URL-nya berubah sejak SRT terakhir dibuat.',
  },
  {
    value: 'selected',
    title: 'Pertanyaan Terpilih',
    description: 'Buat ulang SRT hanya untuk pertanyaan beraudio yang Anda centang.',
  },
  {
    value: 'all',
    title: 'Buat Ulang Semua',
    description: 'Proses ulang seluruh pertanyaan beraudio dari awal hingga akhir.',
  },
];

export function BulkSrtOperationDialog({
  open,
  initialScope = 'smart_changed',
  onOpenChange,
  questions,
  audioQuestions,
  missingSrtCount,
  selectedQuestionIds,
  bulkRunning,
  bulkProgress,
  rateLimitWait,
  stoppedResult,
  smartScanLoading,
  smartScanError,
  smartScanResults,
  onScanSmart,
  onStartBulkSrt,
  onCancelBulkSrt,
}: BulkSrtOperationDialogProps) {
  const [scope, setScope] = useState<BulkSrtScope>(initialScope);
  const [dialogSelectedIds, setDialogSelectedIds] = useState<string[]>([...selectedQuestionIds]);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setScope(initialScope);
      setDialogSelectedIds([...selectedQuestionIds]);
    }
  }

  useEffect(() => {
    if (open && audioQuestions.length > 0 && !bulkRunning) {
      void onScanSmart();
    }
  }, [open, audioQuestions.length, bulkRunning, onScanSmart]);

  const audioTracks = useMemo(() => collectBulkAudioSrtTracks(audioQuestions), [audioQuestions]);
  const audioIdSet = useMemo(
    () => new Set(audioQuestions.map((q) => q.id)),
    [audioQuestions],
  );
  const effectiveSelectedAudioIds = useMemo(
    () => dialogSelectedIds.filter((id) => audioIdSet.has(id)),
    [audioIdSet, dialogSelectedIds],
  );
  const effectiveSelectedTracks = useMemo(() => {
    const selectedSet = new Set(effectiveSelectedAudioIds);
    return audioTracks.filter((track) => selectedSet.has(track.baseQuestionId));
  }, [audioTracks, effectiveSelectedAudioIds]);

  const smartSummary = useMemo(() => {
    let missing = 0;
    let modified = 0;
    let unverified = 0;
    let upToDate = 0;
    let failed = 0;
    let hasScan = false;

    for (const track of audioTracks) {
      const res = smartScanResults[track.targetId];
      if (!res) continue;
      hasScan = true;
      if (res.status === 'missing_srt') missing += 1;
      else if (res.status === 'url_changed' || res.status === 'audio_modified') modified += 1;
      else if (res.status === 'unverified') unverified += 1;
      else if (res.status === 'up_to_date') upToDate += 1;
      else if (res.status === 'probe_failed') failed += 1;
    }

    const regenCount = hasScan ? missing + modified + unverified : missingSrtCount;
    return { hasScan, missing, modified, unverified, upToDate, failed, regenCount };
  }, [audioTracks, missingSrtCount, smartScanResults]);

  const targetCount =
    scope === 'all'
      ? audioTracks.length
      : scope === 'selected'
        ? effectiveSelectedTracks.length
        : smartSummary.regenCount;

  function togglePickedAudio(questionId: string) {
    setDialogSelectedIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId],
    );
  }

  const questionOrderById = useMemo(() => {
    const map = new Map<string, number>();
    questions.forEach((q, idx) => map.set(q.id, idx + 1));
    return map;
  }, [questions]);

  const pct =
    bulkProgress && bulkProgress.total > 0
      ? Math.min(100, Math.round((bulkProgress.done / bulkProgress.total) * 100))
      : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && bulkRunning) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Buat Ulang Subtitle SRT Massal</DialogTitle>
          <DialogDescription>
            Pilih cakupan pemrosesan SRT. Antrean memberi jeda otomatis saat rate limit dan berhenti
            aman bila kuota API habis.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!bulkRunning ? (
            <div role="radiogroup" aria-label="Cakupan pemrosesan SRT" className="space-y-2">
              {SCOPE_OPTIONS.map((opt) => {
                const selected = scope === opt.value;
                const badgeCount =
                  opt.value === 'all'
                    ? audioTracks.length
                    : opt.value === 'selected'
                      ? effectiveSelectedTracks.length
                      : smartSummary.regenCount;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setScope(opt.value)}
                    className={cn(
                      'flex min-h-14 w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                      selected
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-border bg-card hover:bg-accent/50',
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-medium text-foreground">{opt.title}</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {opt.description}
                      </p>
                    </div>
                    <Badge variant={selected ? 'default' : 'secondary'} className="shrink-0 tabular-nums">
                      {badgeCount} audio
                    </Badge>
                  </button>
                );
              })}
            </div>
          ) : null}

          {!bulkRunning && scope === 'smart_changed' ? (
            <div className="space-y-2 rounded-xl border border-border bg-muted/35 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {smartScanLoading
                    ? 'Memeriksa perubahan file audio (0 kuota AI)...'
                    : smartScanError
                      ? 'Gagal memeriksa file audio'
                      : 'Hasil Deteksi Perubahan Audio'}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={smartScanLoading}
                  onClick={() => void onScanSmart()}
                  className="h-9 gap-1.5 px-2.5 text-xs"
                >
                  {smartScanLoading ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <RefreshCwIcon className="size-3.5" aria-hidden="true" />
                  )}
                  Periksa Ulang
                </Button>
              </div>

              {smartScanError ? (
                <p className="text-destructive">{smartScanError}</p>
              ) : smartSummary.hasScan ? (
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline">Belum ada SRT: {smartSummary.missing}</Badge>
                  <Badge variant="outline">Audio/URL berubah: {smartSummary.modified}</Badge>
                  {smartSummary.unverified > 0 ? (
                    <Badge variant="outline">Perlu verifikasi: {smartSummary.unverified}</Badge>
                  ) : null}
                  <Badge variant="secondary">Sudah sinkron: {smartSummary.upToDate}</Badge>
                  {smartSummary.failed > 0 ? (
                    <Badge variant="destructive">Gagal cek: {smartSummary.failed}</Badge>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {!bulkRunning && scope === 'selected' ? (
            <div className="space-y-2 rounded-xl border border-border bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-foreground">
                  Centang pertanyaan beraudio ({effectiveSelectedAudioIds.length}/{audioQuestions.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDialogSelectedIds(audioQuestions.map((q) => q.id))}
                    className="h-8 px-2 text-xs"
                  >
                    Pilih Semua
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDialogSelectedIds([])}
                    className="h-8 px-2 text-xs"
                  >
                    Bersihkan
                  </Button>
                </div>
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {audioQuestions.map((q) => {
                  const checked = dialogSelectedIds.includes(q.id);
                  const order = questionOrderById.get(q.id) ?? 0;
                  const tracksForQ = audioTracks.filter((track) => track.baseQuestionId === q.id);
                  const hasModified = tracksForQ.some((track) => {
                    const status = smartScanResults[track.targetId]?.status;
                    return status === 'audio_modified' || status === 'url_changed';
                  });
                  const hasMissingSrt = tracksForQ.some((track) => !track.hasSrt);
                  const hasPostAudioTrack = tracksForQ.some((track) => track.isPostMedia);
                  return (
                    <label
                      key={q.id}
                      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border/60 px-2.5 py-2 hover:bg-accent/40"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => togglePickedAudio(q.id)}
                      />
                      <span className="min-w-0 flex-1 truncate text-xs text-foreground">
                        #{order}. {q.prompt.trim() || '(Tanpa teks)'}
                        {hasPostAudioTrack ? ' (+Penutup Media)' : ''}
                      </span>
                      {hasModified ? (
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          Berubah
                        </Badge>
                      ) : hasMissingSrt ? (
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          Belum SRT
                        </Badge>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {bulkRunning && bulkProgress ? (
            <div className="space-y-3 rounded-xl border border-border bg-muted/35 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                <span className="flex items-center gap-2 text-foreground">
                  <Spinner className="size-3.5" />
                  Memproses {bulkProgress.done}/{bulkProgress.total} ({pct}%)
                </span>
                <span className="text-muted-foreground tabular-nums">
                  Sukses: {bulkProgress.okCount} · Gagal: {bulkProgress.failCount}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              {bulkProgress.currentQuestionNumber ? (
                <p className="truncate text-xs text-muted-foreground">
                  Aktif: Pertanyaan #{bulkProgress.currentQuestionNumber}:{' '}
                  {bulkProgress.currentQuestionPrompt}
                </p>
              ) : null}

              {rateLimitWait ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300"
                >
                  <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      Rate limit API: menunggu {rateLimitWait.remainingSec} detik sebelum mencoba
                      ulang Pertanyaan #{rateLimitWait.questionNumber} (percobaan{' '}
                      {rateLimitWait.attempt}/{rateLimitWait.maxAttempts})
                    </p>
                    <p className="opacity-85">{rateLimitWait.reasonMessage}</p>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {!bulkRunning && stoppedResult ? (
            <div
              role="status"
              className={cn(
                'space-y-2 rounded-xl border p-3 text-xs',
                stoppedResult.reason === 'completed' && stoppedResult.failCount === 0
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200',
              )}
            >
              <div className="flex items-start gap-2">
                {stoppedResult.reason === 'completed' && stoppedResult.failCount === 0 ? (
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                )}
                <p className="leading-relaxed font-medium">{stoppedResult.message}</p>
              </div>
              {stoppedResult.itemErrors.length > 0 ? (
                <ul className="max-h-28 space-y-1 overflow-y-auto pl-6 text-[11px] opacity-90">
                  {stoppedResult.itemErrors.map((errItem) => (
                    <li key={errItem.questionId}>
                      #{errItem.questionNumber}: {errItem.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter className="gap-2">
          {bulkRunning ? (
            <Button
              type="button"
              variant="destructive"
              onClick={onCancelBulkSrt}
              className="min-h-11 gap-2"
            >
              <SquareIcon className="size-3.5" aria-hidden="true" />
              Hentikan Antrean
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="min-h-11"
              >
                Tutup
              </Button>
              <Button
                type="button"
                disabled={targetCount === 0 || (scope === 'smart_changed' && smartScanLoading)}
                onClick={() =>
                  void onStartBulkSrt({
                    scope,
                    ...(scope === 'selected' ? { targetIds: effectiveSelectedAudioIds } : {}),
                  })
                }
                className="min-h-11 gap-2"
              >
                <SparklesIcon className="size-4" aria-hidden="true" />
                Mulai Proses ({targetCount})
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
