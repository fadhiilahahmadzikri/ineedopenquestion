import { Suspense } from 'react';
import type { Metadata } from 'next';
import { HomePage } from '@/pages/home';
import { APP_PUBLIC_INFO, PAGE_ROUTES, buildPublicMetadata } from '@/shared/config';
import { LandingSkeleton } from '@/widgets/page-skeletons';

export const dynamic = 'force-dynamic';

const HOME_TITLE = `${APP_PUBLIC_INFO.APP_NAME} · ${APP_PUBLIC_INFO.APP_SUBTITLE}`;

export const metadata: Metadata = buildPublicMetadata({
  title: {
    absolute: HOME_TITLE,
  },
  socialTitle: HOME_TITLE,
  canonicalPath: PAGE_ROUTES.HOME,
});

export default async function RootHomePage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const initialQuery = typeof resolvedParams?.q === 'string' ? resolvedParams.q.trim() : '';

  return (
    <Suspense fallback={<LandingSkeleton />}>
      <HomePage initialQuery={initialQuery} />
    </Suspense>
  );
}
