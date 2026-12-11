import { redirect } from 'next/navigation';
import { requireAdminServer } from '@/features/admin-auth/server';
import { listMaskedDestinations } from '@/features/archive-audio/server';
import {
  InterviewBuilderFlowchartButton,
  InterviewBuilderForm,
  InterviewFlowchartCoordinator,
} from '@/features/import-interview';
import { PAGE_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';
import { ExpandableTopperTitle } from '@/shared/ui/topper';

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
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-0">
        <div className="sticky top-0 z-30 -mx-4 bg-background px-4 md:-mx-6 md:px-6">
          <div className="flex h-14 items-center justify-between gap-3">
            <ExpandableTopperTitle
              title="Buat Wawancara Baru"
              subtitle="Tulis judul, susun alur pertanyaan secara visual, dan nyalakan webhook yang diinginkan."
              className="flex-1 text-xl font-semibold tracking-tight"
            />
            <div className="flex shrink-0 items-center gap-2 lg:hidden">
              <InterviewBuilderFlowchartButton />
            </div>
          </div>
        </div>

        <InterviewBuilderForm availableDestinations={destinations} />
      </div>
    </InterviewFlowchartCoordinator>
  );
}
