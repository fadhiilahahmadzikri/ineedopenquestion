'use client';

import Image from 'next/image';
import {
  AlertTriangleIcon,
  EyeIcon,
  MoreVerticalIcon,
  Trash2Icon,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Progress } from '@/shared/ui/progress';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Spinner } from '@/shared/ui/spinner';

export interface SubMetricPurgeAction {
  ariaLabel: string;
  tooltip: string;
  disabled?: boolean;
  pending?: boolean;
  onTrigger: () => void;
}

export function AtomicSubMetric({
  label,
  value,
  subNote,
  purge,
}: {
  label: string;
  value: string;
  subNote?: string;
  purge?: SubMetricPurgeAction;
}) {
  return (
    <div className="group/submetric relative flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/25 px-2.5 py-2 transition-colors hover:border-border/80 hover:bg-muted/40">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[11px] text-muted-foreground">{label}</span>
        <span className="truncate text-xs font-medium tabular-nums text-foreground">{value}</span>
        {subNote ? (
          <span className="truncate text-[10px] tabular-nums text-muted-foreground">{subNote}</span>
        ) : null}
      </div>

      {purge ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={purge.ariaLabel}
          title={purge.tooltip}
          disabled={purge.disabled || purge.pending}
          onClick={(e) => {
            e.stopPropagation();
            purge.onTrigger();
          }}
          className={cn(
            'shrink-0 text-destructive/80 transition-all duration-150 hover:bg-destructive/15 hover:text-destructive',
            purge.pending
              ? 'translate-x-0 opacity-100'
              : 'translate-x-1 opacity-0 group-hover/submetric:translate-x-0 group-hover/submetric:opacity-100 group-focus-within/submetric:translate-x-0 group-focus-within/submetric:opacity-100 focus-visible:translate-x-0 focus-visible:opacity-100 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100',
            purge.disabled && 'text-muted-foreground/50 hover:bg-transparent hover:text-muted-foreground/50',
          )}
        >
          {purge.pending ? (
            <Spinner className="size-3.5" aria-hidden="true" />
          ) : (
            <Trash2Icon className="size-3.5" aria-hidden="true" />
          )}
        </Button>
      ) : null}
    </div>
  );
}

function BrandMark({ src }: { src: string }) {
  return (
    <SkeuomorphicShelter size="sm">
      <Image
        src={src}
        alt=""
        width={16}
        height={16}
        unoptimized
        aria-hidden="true"
        className="size-4"
      />
    </SkeuomorphicShelter>
  );
}

export interface QuotaTrayCardProps {
  title: string;
  subtitle: string;
  brandSrc: string;
  badge?: { label: string; variant: 'default' | 'secondary' } | null;
  usedText: string;
  pct: number;
  progressLabel: string;
  alert: 'critical' | 'warn' | null;
  alertText?: string;
  menuLabel: string;
  onInspect: () => void;
  purgeAction?: {
    label: string;
    disabled?: boolean;
    pending?: boolean;
    onTrigger: () => void;
  } | null;
}

export function QuotaTrayCard({
  title,
  subtitle,
  brandSrc,
  badge,
  usedText,
  pct,
  progressLabel,
  alert,
  alertText,
  menuLabel,
  onInspect,
  purgeAction,
}: QuotaTrayCardProps) {
  return (
    <div className="flex h-full flex-col rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]">
      <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] sm:p-4">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <BrandMark src={brandSrc} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-sm font-semibold text-foreground">{title}</h3>
                {badge ? (
                  <Badge variant={badge.variant} className="text-[11px]">
                    {badge.label}
                  </Badge>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="-mt-0.5 -mr-1 shrink-0 max-md:size-10"
                  aria-label={menuLabel}
                />
              }
            >
              {purgeAction?.pending ? (
                <Spinner className="size-4" aria-hidden="true" />
              ) : (
                <MoreVerticalIcon className="size-4" aria-hidden="true" />
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={onInspect}>
                <EyeIcon aria-hidden="true" />
                Lihat detail
              </DropdownMenuItem>
              {purgeAction ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={purgeAction.disabled || purgeAction.pending}
                    onClick={purgeAction.onTrigger}
                  >
                    {purgeAction.pending ? (
                      <Spinner className="size-4" aria-hidden="true" />
                    ) : (
                      <Trash2Icon aria-hidden="true" />
                    )}
                    {purgeAction.label}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <button
          type="button"
          aria-label={`Lihat detail kapasitas ${title}`}
          onClick={onInspect}
          className="group/metric flex w-full cursor-pointer flex-col gap-2 rounded-lg p-1 text-left transition-colors hover:bg-surface-row-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {usedText}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">{pct}% terpakai</span>
          </div>
          <Progress value={pct} aria-label={progressLabel} />
        </button>

        {alert && alertText ? (
          <Alert variant={alert === 'critical' ? 'destructive' : 'default'} className="py-2">
            <AlertTriangleIcon aria-hidden="true" />
            <AlertDescription className="text-xs">{alertText}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    </div>
  );
}
