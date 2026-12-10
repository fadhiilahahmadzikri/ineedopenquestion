import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import { listMaskedDestinations } from '@/features/archive-audio/server';
import {
  InterviewBuilderForm,
  InterviewBuilderImportButton,
  InterviewFlowchartCoordinator,
} from '@/features/import-interview';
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
    <InterviewFlowchartCoordinator>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="sticky top-0 z-30 -mx-4 bg-background px-4 md:-mx-6 md:px-6">
          <div className="flex h-14 items-center justify-between gap-3">
            <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">
              Buat Wawancara Baru
            </h1>
            <InterviewBuilderImportButton />
          </div>
        </div>

        <p className="-mt-3 text-sm text-muted-foreground">
          Tulis judul, atur daftar pertanyaan, dan nyalakan saluran webhook yang diinginkan.
        </p>

        <InterviewBuilderForm availableDestinations={destinations} />
      </div>
    </InterviewFlowchartCoordinator>
  );
}
