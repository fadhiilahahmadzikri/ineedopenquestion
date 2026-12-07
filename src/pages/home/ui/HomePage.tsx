import { redirect } from 'next/navigation';
import { MicIcon } from 'lucide-react';
import { requireAdminServer } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';

export async function HomePage() {
  const admin = await requireAdminServer();
  if (admin.ok) {
    redirect(PAGE_ROUTES.ADMIN_HOME);
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-5 py-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-secondary">
        <MicIcon className="size-5 text-foreground" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-xl font-semibold tracking-tight">Platform Wawancara Suara</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Gunakan tautan khusus wawancara yang diberikan oleh penyelenggara untuk memulai sesi Anda.
        </p>
      </div>
    </div>
  );
}
