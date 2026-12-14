'use client';

import Image from 'next/image';
import { GlobeIcon } from 'lucide-react';
import { CONNECTOR_BRAND_LOGOS } from '@/shared/config';
import { cn } from '@/shared/lib/utils';

export type ArchiveDestinationPlatform =
  | 'discord_webhook'
  | 'telegram_bot'
  | 'generic_webhook'
  | 'google_drive';

export type ConnectorBrandPlatform = ArchiveDestinationPlatform | 'groq';

interface ArchivePlatformLogoProps {
  platform: ConnectorBrandPlatform;
  dimmed?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md', string> = {
  sm: 'size-9 rounded-lg',
  md: 'size-10 rounded-xl',
};

/**
 * Shared brand SVG artwork badge for backup destinations and Groq STT connectors
 * across Admin and Connectors modules.
 */
export function ArchivePlatformLogo({
  platform,
  dimmed = false,
  size = 'md',
  className,
}: ArchivePlatformLogoProps) {
  const logoSrc = platform === 'generic_webhook' ? null : CONNECTOR_BRAND_LOGOS[platform];

  return (
    <div
      data-slot="archive-platform-logo"
      data-platform={platform}
      className={cn(
        'flex shrink-0 items-center justify-center bg-muted/50 ring-1 ring-border/50 transition-opacity',
        SIZE_CLASSES[size],
        dimmed && 'opacity-50',
        className,
      )}
    >
      {logoSrc ? (
        <Image
          src={logoSrc}
          alt=""
          width={20}
          height={20}
          unoptimized
          className="size-5"
          aria-hidden="true"
        />
      ) : (
        <GlobeIcon className="size-5 text-muted-foreground" aria-hidden="true" />
      )}
    </div>
  );
}
