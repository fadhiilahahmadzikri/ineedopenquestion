import type { ReactNode } from 'react';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

type ShelterTone = 'neutral' | 'success' | 'warning' | 'danger';

interface KpiStatTileProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: ShelterTone;
}

/**
 * Shared compact KPI summary tile matching the admin detail header paradigm.
 */
export function KpiStatTile({ label, value, icon, tone = 'neutral' }: KpiStatTileProps) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3">
      <SkeuomorphicShelter size="md" tone={tone}>
        {icon}
      </SkeuomorphicShelter>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <div className="min-w-0 truncate text-sm font-semibold text-foreground">{value}</div>
      </div>
    </div>
  );
}
