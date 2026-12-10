import Link from 'next/link';
import { Lock } from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { buttonVariants } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';

/**
 * Neutral unavailability notice shown identically for nonexistent, private-uninvited,
 * expired, or revoked interviews so neither interview titles nor ownership leak.
 */
export function InterviewUnavailableState() {
  return (
    <main className="flex flex-1 items-center justify-center py-8">
      <Card variant="tray" className="w-full max-w-md">
        <Card className="gap-5 p-6">
          <CardContent className="flex flex-col items-center gap-4 px-0 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Lock className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-lg font-semibold tracking-tight text-foreground">
                Wawancara Tidak Tersedia
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Tautan wawancara ini tidak ditemukan, sudah kedaluwarsa, atau belum dibagikan ke
                akun Anda.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 pt-1 sm:flex-row">
              <Link
                href={PAGE_ROUTES.SHARED}
                className={cn(
                  buttonVariants({ variant: 'default' }),
                  'w-full max-md:h-11 sm:flex-1',
                )}
              >
                Undangan Wawancara
              </Link>
              <Link
                href={PAGE_ROUTES.HOME}
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'w-full max-md:h-11 sm:flex-1',
                )}
              >
                Ke Beranda
              </Link>
            </div>
          </CardContent>
        </Card>
      </Card>
    </main>
  );
}
