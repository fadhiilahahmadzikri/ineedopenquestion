'use client';

import { AlertTriangleIcon, CpuIcon, DatabaseZapIcon } from 'lucide-react';
import type { GroqBudgetOverview } from '@/shared/lib/stt';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

function QuotaMetricTile({
  label,
  used,
  effectiveLimit,
  rawLimit,
  unit,
}: {
  label: string;
  used: number;
  effectiveLimit: number;
  rawLimit: number;
  unit: string;
}) {
  const pct = effectiveLimit > 0 ? Math.min(100, Math.round((used / effectiveLimit) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1.5 rounded-xl bg-card px-(--section-card-px,1rem) py-3 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{label}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={pct >= 85 ? 'h-full bg-destructive' : 'h-full bg-primary'}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="font-mono text-xs text-muted-foreground">
        {used} / {effectiveLimit} {unit}{' '}
        <span className="opacity-70">(batas {rawLimit})</span>
      </p>
    </div>
  );
}

export function GroqQuotaMonitorSection({ budget }: { budget: GroqBudgetOverview }) {
  const { limits, used, cacheStats, pausedUntil, recentAttempts } = budget;

  return (
    <GroupedSection
      title="Kuota & Budget Groq Whisper"
      description={`Pelacakan RPM, RPD, ASH, dan ASD organisasi dengan cadangan aman (headroom) ${limits.headroomPct}% serta penghematan cache IR.`}
      action={
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            <CpuIcon className="mr-1 size-3" aria-hidden="true" />
            {limits.model}
          </Badge>
          <Badge variant={budget.configured ? (pausedUntil ? 'destructive' : 'success') : 'outline'}>
            {!budget.configured ? 'Key Belum Disetel' : pausedUntil ? 'Jeda 429 Aktif' : 'Siap'}
          </Badge>
        </div>
      }
    >
      {pausedUntil ? (
        <Alert variant="destructive" className="mb-1.5 px-(--section-card-px) py-3">
          <AlertTriangleIcon aria-hidden="true" />
          <AlertDescription className="text-xs">
            Governor menjeda panggilan Groq sementara hingga{' '}
            {new Date(pausedUntil).toLocaleString('id-ID')} ({budget.lastReason ?? '429 retry-after'}).
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
        <QuotaMetricTile
          label="RPM (1 menit)"
          used={used.rpm}
          effectiveLimit={limits.rpmEffective}
          rawLimit={limits.rpmLimit}
          unit="req"
        />
        <QuotaMetricTile
          label="RPD (hari UTC)"
          used={used.rpd}
          effectiveLimit={limits.rpdEffective}
          rawLimit={limits.rpdLimit}
          unit="req"
        />
        <QuotaMetricTile
          label="ASH (detik / jam)"
          used={used.ashSeconds}
          effectiveLimit={limits.ashEffective}
          rawLimit={limits.ashLimit}
          unit="dtk"
        />
        <QuotaMetricTile
          label="ASD (detik / hari)"
          used={used.asdSeconds}
          effectiveLimit={limits.asdEffective}
          rawLimit={limits.asdLimit}
          unit="dtk"
        />
      </div>

      <GroupedList>
        <GroupedListItem className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm">
            <SkeuomorphicShelter size="sm">
              <DatabaseZapIcon className="size-4" aria-hidden="true" />
            </SkeuomorphicShelter>
            <span className="font-medium text-foreground">
              Cache IR SHA-256 ({cacheStats.entriesCount} audio unik)
            </span>
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            {cacheStats.totalHits}x cache hit · ~{cacheStats.savedBilledSeconds} detik kuota dihemat
          </p>
        </GroupedListItem>

        {recentAttempts.length > 0
          ? recentAttempts.slice(0, 5).map((item) => (
              <GroupedListItem
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Badge variant={item.statusCode === 200 ? 'success' : 'destructive'}>
                    HTTP {item.statusCode}
                  </Badge>
                  <span className="font-mono text-foreground">{item.model}</span>
                  {item.errorCode ? (
                    <span className="text-destructive">({item.errorCode})</span>
                  ) : null}
                </div>
                <span className="font-mono text-muted-foreground">
                  {item.billedSeconds} dtk · {item.latencyMs} ms ·{' '}
                  {new Date(item.createdAt).toLocaleString('id-ID')}
                </span>
              </GroupedListItem>
            ))
          : null}
      </GroupedList>
    </GroupedSection>
  );
}
