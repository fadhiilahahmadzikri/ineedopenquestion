import { APP_PUBLIC_INFO } from '@/shared/config';

export interface LandingSeoFaqItem {
  question: string;
  answer: string;
}

export function LandingSeoJsonLd({ faqItems }: { faqItems: readonly LandingSeoFaqItem[] }) {
  const organizationId = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/#organization`;
  const logoUrl = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${APP_PUBLIC_INFO.BRAND_ICON_PATH}`;
  const ogImageUrl = `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${APP_PUBLIC_INFO.OG_IMAGE_PATH}`;

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: APP_PUBLIC_INFO.APP_NAME,
        url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
        description: APP_PUBLIC_INFO.META_DESCRIPTION,
        logo: {
          '@type': 'ImageObject',
          url: logoUrl,
          width: APP_PUBLIC_INFO.BRAND_ICON_SIZE,
          height: APP_PUBLIC_INFO.BRAND_ICON_SIZE,
        },
        image: ogImageUrl,
        sameAs: [APP_PUBLIC_INFO.GITHUB_REPO_URL],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: APP_PUBLIC_INFO.SUPPORT_EMAIL,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/#website`,
        url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
        name: APP_PUBLIC_INFO.APP_NAME,
        description: APP_PUBLIC_INFO.META_DESCRIPTION,
        image: ogImageUrl,
        publisher: { '@id': organizationId },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/?q={search_term_string}#discover`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        '@id': `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/#webapp`,
        name: APP_PUBLIC_INFO.APP_NAME,
        url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web Browser',
        description: APP_PUBLIC_INFO.META_DESCRIPTION,
        image: ogImageUrl,
        screenshot: ogImageUrl,
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqItems.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
