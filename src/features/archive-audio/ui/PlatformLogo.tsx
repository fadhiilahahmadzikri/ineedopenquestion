'use client';

import Image from 'next/image';
import { GlobeIcon } from 'lucide-react';
import { ARCHIVE_BRAND_LOGOS } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import type { ArchivePlatform } from '../model/types';

interface PlatformLogoProps {
  platform: ArchivePlatform;
  dimmed?: boolean;
  className?: string;
}

/**
 * Displays the platform artwork (local SVG logos downloaded from CDN or globe fallback)
 * inside a consistent rounded leading container.
 */
export function PlatformLogo({ platform, dimmed = false, className }: PlatformLogoProps) {
  const logoSrc = platform === 'generic_webhook' ? null : ARCHIVE_BRAND_LOGOS[platform];

  return (
    <div
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border/50 transition-opacity',
        dimmed && 'opacity-50',
        className,
      )}
    >
      {logoSrc ? (
        <Image src={logoSrc} alt="" width={20} height={20} unoptimized className="size-5" aria-hidden="true" />
      ) : (
        <GlobeIcon className="size-5 text-muted-foreground" aria-hidden="true" />
      )}
    </div>
  );
}
