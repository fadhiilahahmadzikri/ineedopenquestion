'use client';

import Link from 'next/link';
import { MoreVerticalIcon, PlusIcon, Share2Icon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';

/**
 * Compact header context menu grouping interview creation and social links management.
 */
export function AdminInterviewsActionsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="max-md:size-11 md:size-9"
            aria-label="Menu daftar wawancara"
          />
        }
      >
        <MoreVerticalIcon className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem
          render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} prefetch={false} />}
          nativeButton={false}
        >
          <PlusIcon aria-hidden="true" />
          Buat Wawancara Baru
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<Link href={PAGE_ROUTES.ADMIN_SOCIALS} prefetch={false} />}
          nativeButton={false}
        >
          <Share2Icon aria-hidden="true" />
          Kelola Link Sosmed
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
