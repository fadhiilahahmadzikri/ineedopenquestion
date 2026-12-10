'use client';

import { useReducedMotion } from 'motion/react';
import { PolarAngleAxis, RadialBar, RadialBarChart } from 'recharts';
import { cn } from '@/shared/lib/utils';
import { ChartContainer, type ChartConfig } from '@/shared/ui/chart';

type RadialTone = 'neutral' | 'success';

interface KpiRadialTileProps {
  label: string;
  completed: number;
  total: number;
  unitLabel?: string;
  detailNote?: string | null;
  tone?: RadialTone;
  className?: string;
}

const PROGRESS_COLOR_BY_TONE: Record<RadialTone, string> = {
  neutral: 'var(--chart-1)',
  success: 'oklch(0.72 0.17 162)',
};

/**
 * Compact radial progress KPI card powered by Recharts + shadcn ChartContainer.
 */
export function KpiRadialTile({
  label,
  completed,
  total,
  unitLabel = 'jawaban',
  detailNote,
  tone = 'neutral',
  className,
}: KpiRadialTileProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeTotal = Math.max(0, total);
  const safeCompleted = Math.max(0, completed);
  const percentage =
    safeTotal > 0 ? Math.min(100, Math.round((safeCompleted / safeTotal) * 100)) : 0;

  const chartConfig: ChartConfig = {
    progress: {
      label,
      color: PROGRESS_COLOR_BY_TONE[tone],
    },
  };

  const chartData = [
    {
      name: label,
      value: percentage,
      fill: 'var(--color-progress)',
    },
  ];

  return (
    <div
      data-slot="kpi-radial-tile"
      className={cn(
        'flex min-w-0 items-center gap-3.5 rounded-xl border border-border/65 bg-card p-3 shadow-[var(--shadow-clerk-card)]',
        className,
      )}
    >
      <div
        className="relative flex size-14 shrink-0 items-center justify-center"
        aria-hidden="true"
      >
        <ChartContainer
          config={chartConfig}
          responsive={false}
          className="size-14 aspect-square"
        >
          <RadialBarChart
            width={56}
            height={56}
            cx={28}
            cy={28}
            data={chartData}
            startAngle={90}
            endAngle={-270}
            innerRadius={20}
            outerRadius={27}
            barSize={6}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar
              dataKey="value"
              cornerRadius={6}
              background={{ fill: 'var(--muted)' }}
              isAnimationActive={!prefersReducedMotion}
            />
          </RadialBarChart>
        </ChartContainer>
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums text-foreground">
          {percentage}%
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {safeCompleted} / {safeTotal}{' '}
          <span className="font-normal text-muted-foreground">{unitLabel}</span>
        </p>
        {detailNote ? (
          <p className="truncate text-[11px] text-muted-foreground">{detailNote}</p>
        ) : null}
      </div>
    </div>
  );
}
