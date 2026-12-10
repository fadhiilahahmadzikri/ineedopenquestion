import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { MailCheckIcon } from 'lucide-react';
import { listSharedWithMeInterviewsUseCase } from '@/features/share-interview/server';
import { getOptionalVerifiedClerkViewer } from '@/shared/auth/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { Badge } from '@/shared/ui/badge';
import { buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { SharedInterviewsList } from './SharedInterviewsList';

/**
 * Dedicated Linktree-inspired page listing private interviews shared with the signed-in user.
 * Redirects directly to the dashboard when the user has no active invitations.
 */
export async function SharedInterviewsPage() {
  const viewer = await getOptionalVerifiedClerkViewer();
  if (!viewer) {
    redirect(
      `${PAGE_ROUTES.SIGN_IN}?redirect_url=${encodeURIComponent(PAGE_ROUTES.SHARED)}`,
    );
  }

  const sharedInterviews = await listSharedWithMeInterviewsUseCase(viewer.verifiedEmails);
  if (sharedInterviews.length === 0) {
    redirect(PAGE_ROUTES.ADMIN_HOME);
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between">
          <Link
            href={PAGE_ROUTES.HOME}
            className="inline-flex w-fit items-center gap-2.5 text-sm font-semibold text-foreground"
          >
            <Image
              src={APP_PUBLIC_INFO.BRAND_ICON_PATH}
              alt={APP_PUBLIC_INFO.APP_NAME}
              width={24}
              height={24}
              className="size-6 rounded-md object-contain"
            />
            <span>{APP_PUBLIC_INFO.APP_NAME}</span>
          </Link>

          <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:items-center md:justify-end">
            <Link
              href={PAGE_ROUTES.HOME}
              className={cn(
                buttonVariants({ variant: 'outline', size: 'default' }),
                'w-full justify-center max-md:h-11 md:h-9 md:w-auto',
              )}
            >
              Jelajahi Wawancara Publik
            </Link>
            <Link
              href={PAGE_ROUTES.ADMIN_HOME}
              className={cn(
                buttonVariants({ variant: 'default', size: 'default' }),
                'w-full justify-center max-md:h-11 md:h-9 md:w-auto',
              )}
            >
              Ke Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 sm:py-10">
        <section className="flex flex-col items-center gap-2.5 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-foreground ring-1 ring-border/70">
            <MailCheckIcon className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
              Undangan Wawancara
            </h1>
            <p className="text-sm text-muted-foreground">
              {viewer.primaryVerifiedEmail
                ? `Masuk sebagai ${viewer.primaryVerifiedEmail}`
                : 'Daftar wawancara privat yang dibagikan ke akun Anda.'}
            </p>
          </div>
          <Badge variant="squircleEmerald">{sharedInterviews.length} akses aktif</Badge>
        </section>

        <SharedInterviewsList items={sharedInterviews} />
      </main>
    </div>
  );
}
