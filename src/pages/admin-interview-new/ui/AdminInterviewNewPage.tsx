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
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pt-4 md:pt-6">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Buat Wawancara Baru</h1>
          <p className="text-sm text-muted-foreground">
            Tulis judul, atur daftar pertanyaan, dan nyalakan saluran webhook yang diinginkan.
          </p>
        </div>

        <InterviewBuilderForm
          availableDestinations={destinations}
          stickyAboveTabsSlot={<InterviewBuilderImportButton variant="fluid" />}
          stepperStickyTopClassName="top-0"
        />
      </div>
    </InterviewFlowchartCoordinator>
  );
}
