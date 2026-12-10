'use client';

import { ArchivePlatformLogo } from '@/shared/ui/archive-platform-logo';
import type { ArchivePlatform } from '../model/types';

interface PlatformLogoProps {
  platform: ArchivePlatform;
  dimmed?: boolean;
  className?: string;
}

/**
 * Thin feature adapter delegating archive destination brand artwork to shared UI primitive.
 */
export function PlatformLogo({ platform, dimmed = false, className }: PlatformLogoProps) {
  return <ArchivePlatformLogo platform={platform} dimmed={dimmed} className={className} />;
}
