import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRightIcon, CalendarClockIcon, LockIcon, MailCheckIcon } from 'lucide-react';
import { listSharedWithMeInterviewsUseCase } from '@/features/share-interview/server';
import { getOptionalVerifiedClerkViewer } from '@/shared/auth/server';
import { PAGE_ROUTES } from '@/shared/config';
import { Badge } from '@/shared/ui/badge';
import { buttonVariants } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { GroupedList, GroupedListItem } from '@/shared/ui/grouped-list';
import { cn } from '@/shared/lib/utils';

function formatExpiryDateId(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Authenticated respondent hub listing active private interviews shared with the viewer's verified email(s).
 * Accessible to any Clerk user without requiring an Organization workspace (`orgId`).
 */
export async function SharedInterviewsPage() {
  const viewer = await getOptionalVerifiedClerkViewer();
  if (!viewer) {
    redirect(
      `${PAGE_ROUTES.SIGN_IN}?redirect_url=${encodeURIComponent(PAGE_ROUTES.SHARED)}`,
    );
  }

  const sharedInterviews = await listSharedWithMeInterviewsUseCase(viewer.verifiedEmails);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center gap-6 px-4 py-10">
      <Card variant="tray">
        <Card className="gap-5 p-6">
          <CardContent className="flex flex-col gap-5 px-0">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">
                  Wawancara Dibagikan
                </h1>
                <p className="text-sm text-muted-foreground">
                  {viewer.primaryVerifiedEmail
                    ? `Masuk sebagai ${viewer.primaryVerifiedEmail}`
                    : 'Akun Anda belum memiliki alamat email terverifikasi.'}
                </p>
              </div>
              <Badge variant={sharedInterviews.length > 0 ? 'squircleEmerald' : 'squircleNeutral'}>
                {sharedInterviews.length} akses aktif
              </Badge>
            </div>

            {sharedInterviews.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-muted/30 px-5 py-8 text-center">
                <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <MailCheckIcon className="size-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Belum ada undangan wawancara privat
                  </p>
                  <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                    Undangan wawancara privat yang dikirim ke email terverifikasi Anda akan muncul
                    di halaman ini secara otomatis.
                  </p>
                </div>
              </div>
            ) : (
              <GroupedList className="rounded-none bg-transparent p-0 ring-0 shadow-none">
                {sharedInterviews.map((item) => (
                  <GroupedListItem
                    key={item.interviewId}
                    className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {item.title}
                        </span>
                        <Badge variant="squircleAmber">
                          <LockIcon className="size-3" aria-hidden="true" />
                          Privat
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>Penyelenggara: {item.organizerName}</span>
                        {item.expiresAt ? (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClockIcon className="size-3.5" aria-hidden="true" />
                            Berlaku hingga {formatExpiryDateId(item.expiresAt)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <Link
                      href={PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}
                      className={cn(
                        buttonVariants({ variant: 'default', size: 'sm' }),
                        'shrink-0',
                      )}
                    >
                      Buka Wawancara
                      <ArrowRightIcon aria-hidden="true" />
                    </Link>
                  </GroupedListItem>
                ))}
              </GroupedList>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href={PAGE_ROUTES.HOME}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Jelajahi Wawancara Publik
              </Link>
              <Link
                href={PAGE_ROUTES.ADMIN_HOME}
                className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}
              >
                Portal Penyelenggara
              </Link>
            </div>
          </CardContent>
        </Card>
      </Card>
    </main>
  );
}
