import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import { listMaskedDestinations } from '@/features/archive-audio/server';
import {
  InterviewBuilderFlowchartButton,
  InterviewBuilderForm,
  InterviewBuilderImportButton,
  InterviewFlowchartCoordinator,
} from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

export async function AdminInterviewNewPage({
  searchParams,
}: {
  searchParams?: Promise<{ mode?: string }>;
}) {
  const authRes = await requireAdminServer();
  if (!authRes.ok) {
    redirect(
      authRes.error.code === ERROR_CODES.UNAUTHORIZED
        ? PAGE_ROUTES.SIGN_IN
        : PAGE_ROUTES.ADMIN_WORKSPACE,
    );
  }

  const sp = (await searchParams) ?? {};
  const openFlowchartOnMount = sp.mode === 'flowchart';
  const destinations = await listMaskedDestinations(authRes.value.tenantId);

  return (
    <InterviewFlowchartCoordinator defaultOpenFlowchart={openFlowchartOnMount}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pt-4 md:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Buat Wawancara Baru</h1>
            <p className="text-sm text-muted-foreground">
              Tulis judul, susun alur pertanyaan secara visual, dan nyalakan webhook yang diinginkan.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <InterviewBuilderFlowchartButton />
          </div>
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
