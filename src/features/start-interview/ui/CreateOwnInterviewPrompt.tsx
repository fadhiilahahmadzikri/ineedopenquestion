'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRightIcon } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';

interface CreateOwnInterviewPromptProps {
  locale: string;
  isAuthenticated?: boolean;
  className?: string;
}

/**
 * Ghost CTA shown after a respondent completes an interview, inviting them via a bottom
 * Drawer to create an organizer account (or opening the interview builder if already signed in).
 */
export function CreateOwnInterviewPrompt({
  locale,
  isAuthenticated = false,
  className,
}: CreateOwnInterviewPromptProps) {
  const t = useT(locale);
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (isAuthenticated) {
    return (
      <Button
        render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW_NEW} />}
        nativeButton={false}
        variant="default"
        size="lg"
        className={cn('h-12 w-full rounded-xl shadow-sm', className)}
      >
        {t.createOwnInterviewCta}
        <ArrowUpRightIcon data-icon="inline-end" className="size-4" aria-hidden="true" />
      </Button>
    );
  }

  const signUpTarget = `${PAGE_ROUTES.SIGN_UP}?redirect_url=${encodeURIComponent(
    PAGE_ROUTES.ADMIN_INTERVIEW_NEW,
  )}`;
  const signInTarget = `${PAGE_ROUTES.SIGN_IN}?redirect_url=${encodeURIComponent(
    PAGE_ROUTES.ADMIN_INTERVIEW_NEW,
  )}`;

  return (
    <>
      <Button
        type="button"
        variant="default"
        size="lg"
        className={cn('h-12 w-full rounded-xl shadow-sm', className)}
        onClick={() => setDrawerOpen(true)}
      >
        {t.createOwnInterviewCta}
        <ArrowUpRightIcon data-icon="inline-end" className="size-4" aria-hidden="true" />
      </Button>

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto max-w-md rounded-t-2xl border-t border-white/10 bg-surface-tray p-1.5 pt-0 shadow-[var(--shadow-clerk-dialog)]">
          <DrawerHeader className="px-4 pt-2 pb-2 text-center">
            <DrawerTitle className="text-base font-semibold text-foreground">
              {t.createOwnInterviewTitle}
            </DrawerTitle>
            <DrawerDescription className="text-xs leading-relaxed text-muted-foreground">
              {t.createOwnInterviewBody}
            </DrawerDescription>
          </DrawerHeader>

          <DrawerFooter className="gap-2 rounded-xl bg-card p-3.5 ring-1 ring-white/[0.08] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              render={<Link href={signUpTarget} />}
              nativeButton={false}
              size="lg"
              className="h-12 w-full rounded-xl"
              onClick={() => setDrawerOpen(false)}
            >
              {t.createAccountCta}
            </Button>

            <Button
              render={<Link href={signInTarget} />}
              nativeButton={false}
              variant="ghost"
              size="default"
              className="h-11 w-full rounded-xl text-muted-foreground hover:text-foreground"
              onClick={() => setDrawerOpen(false)}
            >
              {t.alreadyHaveAccountCta}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
