import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { buttonVariants } from '@/shared/ui/button';

interface MasterScopedHeaderProps {
  backHref: string;
  title: string;
}

/**
 * Clean scoped header for Master Admin tenant views: back navigation on the left of the
 * selected organization title, omitting verbose subtitles and duplicate badges.
 */
export function MasterScopedHeader({ backHref, title }: MasterScopedHeaderProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href={backHref}
        prefetch={false}
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
        Pilih Tenant Lain
      </Link>
      <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">{title}</h1>
    </div>
  );
}
