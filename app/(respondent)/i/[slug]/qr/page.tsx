import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublicInterviewSeoMetadataBySlug } from '@/entities/interview/server';
import { InterviewUnavailableState } from '@/entities/interview-share';
import { resolveRespondentInterviewAccess } from '@/entities/interview-share/server';
import {
  getResolvedDitherConfigServer,
  getResolvedQrConfigServer,
} from '@/entities/studio-appearance/server';
import { InterviewQrPosterCard } from '@/widgets/interview-qr';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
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
  if (access.status !== 'public') {
    return <InterviewUnavailableState />;
  }

  const [qrConfig, ditherConfig] = await Promise.all([
    getResolvedQrConfigServer(),
    getResolvedDitherConfigServer(),
  ]);

  const def = access.interview.definition;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-4">
      <InterviewQrPosterCard
        interviewTitle={def.title}
        slug={def.slug}
        qrConfig={qrConfig}
        dashboardDitherConfig={ditherConfig}
      />

      <Button
        render={<Link href={PAGE_ROUTES.INTERVIEW_LANDING(def.slug)} />}
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="min-h-11 text-xs text-muted-foreground hover:text-foreground"
      >
        Buka langsung halaman wawancara
      </Button>
    </div>
  );
}
