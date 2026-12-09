import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import { listMaskedDestinations } from '@/features/archive-audio/server';
import { InterviewBuilderForm } from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

export async function AdminInterviewNewPage() {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }

  const destinations = await listMaskedDestinations(authRes.value.tenantId);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="sticky top-14 z-15 -mx-6 border-b border-border/60 bg-background px-6">
        <div className="flex min-h-14 items-center py-2.5 lg:h-14 lg:py-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">Buat Wawancara Baru</h1>
        </div>
      </div>

      <p className="-mt-2 text-sm text-muted-foreground">
        Tulis judul, atur daftar pertanyaan, dan nyalakan saluran webhook yang diinginkan.
      </p>

      <InterviewBuilderForm availableDestinations={destinations} />
    </div>
  );
}
