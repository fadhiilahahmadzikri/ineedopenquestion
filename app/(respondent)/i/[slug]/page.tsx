import type { Metadata } from 'next';
import { getPublicInterviewSeoMetadataBySlug } from '@/entities/interview/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES, buildPublicMetadata } from '@/shared/config';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!process.env.DATABASE_URL && !process.env.DATABASE_DIRECT_URL) {
    return {
      title: 'Wawancara',
      robots: { index: false, follow: false },
    };
  }

  const info = await getPublicInterviewSeoMetadataBySlug(slug);
  if (!info) {
    return {
      title: 'Wawancara Privat',
      description: `Halaman wawancara pada platform ${APP_PUBLIC_INFO.APP_NAME}.`,
      robots: { index: false, follow: false },
    };
  }

  const pageTitle = `${info.title} · ${info.organizerName}`;
  const pageDescription =
    info.description?.trim() ||
    `Ikuti sesi wawancara suara online "${info.title}" oleh ${info.organizerName} di ${APP_PUBLIC_INFO.APP_NAME}.`;
  const canonicalPath = PAGE_ROUTES.INTERVIEW_LANDING(info.slug);

  return buildPublicMetadata({
    title: pageTitle,
    socialTitle: `${pageTitle} · ${APP_PUBLIC_INFO.APP_NAME}`,
    description: pageDescription,
    canonicalPath,
    extraKeywords: [info.title, info.organizerName, 'sesi wawancara online', 'wawancara suara'],
    imageAlt: `${info.title} · ${info.organizerName}`,
  });
}

export { InterviewLandingPage as default } from '@/pages/interview-landing';
