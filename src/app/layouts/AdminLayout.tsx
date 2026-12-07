import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { requireAdminServer } from '@/features/admin-auth/server';
import { PAGE_ROUTES } from '@/shared/config';

export async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireAdminServer();
  if (!auth.ok) {
    redirect(PAGE_ROUTES.ADMIN_LOGIN);
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-4">
          <Link href={PAGE_ROUTES.ADMIN_HOME} className="text-sm font-semibold tracking-tight">
            open-question Admin
          </Link>
          <nav className="flex items-center gap-3 text-xs">
            <Link
              href={PAGE_ROUTES.ADMIN_HOME}
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Interviews
            </Link>
            <Link
              href={PAGE_ROUTES.ADMIN_ARCHIVE}
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Audio Archive
            </Link>
          </nav>
          <span className="text-xs text-muted-foreground">{auth.value.email}</span>
        </div>
        <Link
          href={PAGE_ROUTES.HOME}
          className="text-xs text-muted-foreground underline-offset-4 hover:underline"
        >
          Public Home
        </Link>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
