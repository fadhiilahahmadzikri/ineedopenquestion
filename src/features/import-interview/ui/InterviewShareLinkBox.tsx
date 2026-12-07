'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CheckIcon, CopyIcon, ExternalLinkIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';

interface InterviewShareLinkBoxProps {
  slug: string;
  isPublished?: boolean;
  compact?: boolean;
}

const emptySubscribe = () => () => {};

export function InterviewShareLinkBox({
  slug,
  isPublished = true,
  compact = false,
}: InterviewShareLinkBoxProps) {
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => (typeof window !== 'undefined' ? window.location.origin : ''),
    () => '',
  );
  const [copied, setCopied] = useState(false);

  const relativePath = PAGE_ROUTES.INTERVIEW_LANDING(slug);
  const fullUrl = origin ? `${origin}${relativePath}` : relativePath;

  async function handleCopy() {
    const textToCopy =
      typeof window !== 'undefined' ? `${window.location.origin}${relativePath}` : fullUrl;
    await navigator.clipboard?.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className={
        compact
          ? 'flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2'
          : 'flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between'
      }
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {!compact ? (
          <span className="text-xs font-medium text-muted-foreground">Tautan Narasumber</span>
        ) : null}
        <code className="truncate font-mono text-xs text-foreground sm:text-sm">{fullUrl}</code>
        {!isPublished ? (
          <span className="text-xs text-amber-700 dark:text-amber-400">
            Status saat ini disembunyikan. Aktifkan Tayang agar dapat diakses narasumber.
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopy()}>
          {copied ? (
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <CopyIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {copied ? 'Disalin' : 'Salin Link'}
        </Button>
        {isPublished ? (
          <Button
            render={<Link href={relativePath} target="_blank" />}
            nativeButton={false}
            variant="outline"
            size="sm"
          >
            <ExternalLinkIcon data-icon="inline-start" aria-hidden="true" />
            Buka
          </Button>
        ) : null}
      </div>
    </div>
  );
}
