'use client';

import Image from 'next/image';
import { GlobeIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import {
  getSocialBrandLogoSrc,
  isMonochromeDarkSocialBrand,
  type SocialPlatformKey,
} from '../lib/detect-platform';

interface SocialPlatformLogoProps {
  platformKey: SocialPlatformKey;
  dimmed?: boolean;
  className?: string;
}

/**
 * Displays the authentic local SVG logo for a detected social platform
 * (with light chip backing for dark monochrome marks) or a globe fallback.
 */
export function SocialPlatformLogo({
  platformKey,
  dimmed = false,
  className,
}: SocialPlatformLogoProps) {
  const logoSrc = getSocialBrandLogoSrc(platformKey);
  const needsLightChip = isMonochromeDarkSocialBrand(platformKey);

  return (
    <div
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-xl transition-opacity',
        needsLightChip
          ? 'bg-white ring-1 ring-black/10'
          : 'bg-muted/50 ring-1 ring-border/50',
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
          className="size-5 object-contain"
          aria-hidden="true"
        />
      ) : (
        <GlobeIcon className="size-5 text-muted-foreground" aria-hidden="true" />
      )}
    </div>
  );
}
