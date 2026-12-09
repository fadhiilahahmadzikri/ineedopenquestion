'use client';

import { useEffect, useState } from 'react';
import { ShieldCheckIcon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

interface SelfieDisclaimerButtonProps {
  locale: string;
  selfieMode: 'disabled' | 'optional' | 'required';
  aspectRatioLabel?: string;
  compact?: boolean;
  className?: string;
  /** Optional sessionStorage key; when provided, opens the notice once automatically on first visit. */
  defaultOpenOnceKey?: string;
}

function readSeenFlag(key: string): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSeenFlag(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(key, '1');
    }
  } catch {
    // Ignore storage restriction errors in strict privacy browsers.
  }
}

/**
 * Conditional privacy disclaimer dialog trigger tied to each interview's selfie configuration.
 */
export function SelfieDisclaimerButton({
  locale,
  selfieMode,
  aspectRatioLabel,
  compact = false,
  className,
  defaultOpenOnceKey,
}: SelfieDisclaimerButtonProps) {
  const t = useT(locale);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (selfieMode === 'disabled' || !defaultOpenOnceKey) return undefined;
    if (readSeenFlag(defaultOpenOnceKey)) return undefined;

    const timer = window.setTimeout(() => {
      writeSeenFlag(defaultOpenOnceKey);
      setOpen(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [defaultOpenOnceKey, selfieMode]);

  if (selfieMode === 'disabled') {
    return null;
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        type="button"
        aria-label={t.selfieDisclaimerButton}
        title={t.selfieDisclaimerButton}
        className={cn(
          'group inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          compact ? 'p-1' : 'flex-col gap-1.5 px-2 py-1',
          className,
        )}
      >
        <SkeuomorphicShelter
          size={compact ? 'sm' : 'md'}
          tone="neutral"
          className="transition-transform group-hover:scale-105 group-active:scale-95"
        >
          <ShieldCheckIcon className="size-4" aria-hidden="true" />
        </SkeuomorphicShelter>
        {!compact ? (
          <span className="text-[11px] font-medium text-muted-foreground">
            {t.selfieDisclaimerShort}
          </span>
        ) : null}
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-transparent">
            <SkeuomorphicShelter size="md" tone="neutral">
              <ShieldCheckIcon className="size-5" aria-hidden="true" />
            </SkeuomorphicShelter>
          </AlertDialogMedia>
          <AlertDialogTitle>{t.selfieDisclaimerTitle}</AlertDialogTitle>
          <AlertDialogDescription>{t.selfieDisclaimerBody}</AlertDialogDescription>
        </AlertDialogHeader>

        <p className="rounded-lg border border-border/60 bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
          {t.selfieDisclaimerConfigLine(selfieMode, aspectRatioLabel)}
        </p>

        <AlertDialogFooter>
          <AlertDialogCancel>{t.selfieDisclaimerConfirm}</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
