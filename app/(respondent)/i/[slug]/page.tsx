import type { Metadata } from 'next';
import { getPublicInterviewSeoMetadataBySlug } from '@/entities/interview/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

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
    `Ikuti sesi wawancara suara "${info.title}" oleh ${info.organizerName} di ${APP_PUBLIC_INFO.APP_NAME}.`;
  const canonicalPath = PAGE_ROUTES.INTERVIEW_LANDING(info.slug);

  return {
    title: pageTitle,
    description: pageDescription,
    alternates: { canonical: canonicalPath },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      url: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${canonicalPath}`,
      siteName: APP_PUBLIC_INFO.APP_NAME,
      title: `${pageTitle} · ${APP_PUBLIC_INFO.APP_NAME}`,
      description: pageDescription,
      images: [
        {
          url: APP_PUBLIC_INFO.OG_IMAGE_PATH,
          width: APP_PUBLIC_INFO.OG_IMAGE_WIDTH,
          height: APP_PUBLIC_INFO.OG_IMAGE_HEIGHT,
          alt: `${info.title} - ${info.organizerName}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${pageTitle} · ${APP_PUBLIC_INFO.APP_NAME}`,
      description: pageDescription,
      images: [APP_PUBLIC_INFO.OG_IMAGE_PATH],
    },
  };
}

export { InterviewLandingPage as default } from '@/pages/interview-landing';
