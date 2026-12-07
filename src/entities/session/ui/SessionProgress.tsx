'use client';

import { Progress } from '@/shared/ui/progress';

interface SessionProgressProps {
  label: string;
  percent: number;
}

export function SessionProgress({ label, percent }: SessionProgressProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="font-mono tabular-nums">{percent}%</span>
      </div>
      <Progress value={percent} className="h-1.5" />
    </div>
  );
}
