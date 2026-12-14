import type { Metadata } from 'next';
import Link from 'next/link';
import {
  getAdminQrPreviewBySlug,
  getPublicInterviewSeoMetadataBySlug,
} from '@/entities/interview/server';
import { InterviewUnavailableState } from '@/entities/interview-share';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import {
  getResolvedDitherConfigServer,
  getResolvedQrConfigServer,
} from '@/entities/studio-appearance/server';
import { resolveOptionalAdminViewerServer } from '@/features/admin-auth/server';
import { InterviewQrPosterCard } from '@/widgets/interview-qr';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!process.env.DATABASE_URL && !process.env.DATABASE_DIRECT_URL) {
    return {
      title: 'QR Wawancara',
      robots: { index: false, follow: false },
    };
  }
  const info = await getPublicInterviewSeoMetadataBySlug(slug);
  if (!info) {
    return {
      title: 'QR Tidak Tersedia',
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `QR · ${info.title}`,
    description: `Pindai QR untuk memulai wawancara "${info.title}" di ${APP_PUBLIC_INFO.APP_NAME}.`,
    robots: { index: false, follow: false },
  };
}

export default async function InterviewQrPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const access = await resolveRespondentInterviewAccess(slug, { acceptInvite: true });

  let resolvedTitle: string | null = null;
  let resolvedSlug = slug;
  let adminPreviewWarning: string | null = null;

  if (access.status === 'public') {
    resolvedTitle = access.interview.definition.title;
    resolvedSlug = access.interview.definition.slug;
  } else {
    const admin = await resolveOptionalAdminViewerServer();
    const adminPreview = admin
      ? await getAdminQrPreviewBySlug(slug, admin.isMasterAdmin ? undefined : admin.tenantId)
      : null;

    if (!adminPreview) {
      return <InterviewUnavailableState />;
    }

    resolvedTitle = adminPreview.title;
    resolvedSlug = adminPreview.slug;
    if (adminPreview.status !== 'published') {
      adminPreviewWarning =
        adminPreview.status === 'archived'
          ? 'Pratinjau Admin: wawancara diarsipkan. Aktifkan sebelum QR dibagikan.'
          : 'Pratinjau Admin: wawancara masih draft. Publikasikan agar narasumber bisa masuk.';
    } else if (adminPreview.visibility === 'private') {
      adminPreviewWarning =
        'Pratinjau Admin: mode akses privat. Narasumber perlu tautan undangan email untuk memindai.';
    }
  }

  const [qrConfig, ditherConfig] = await Promise.all([
    getResolvedQrConfigServer(),
    getResolvedDitherConfigServer(),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      {adminPreviewWarning ? (
        <div className="relative z-20 flex justify-center pb-2">
          <Badge variant="outline" className="border-amber-400/40 bg-amber-500/15 px-3 py-1 text-center text-[11px] font-medium text-amber-100 backdrop-blur-md">
            {adminPreviewWarning}
          </Badge>
        </div>
      ) : null}

      <InterviewQrPosterCard
        variant="page"
        interviewTitle={resolvedTitle}
        slug={resolvedSlug}
        qrConfig={qrConfig}
        dashboardDitherConfig={ditherConfig}
        footerSlot={
          <Button
            render={<Link href={PAGE_ROUTES.INTERVIEW_LANDING(resolvedSlug)} />}
            nativeButton={false}
            variant="ghost"
            size="sm"
            className="min-h-11 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
          >
            Buka langsung halaman wawancara
          </Button>
        }
      />
    </div>
  );
}
