import { APP_PUBLIC_INFO } from '@/shared/config';

export interface LandingSeoFaqItem {
  question: string;
  answer: string;
}

export function LandingSeoJsonLd({ faqItems }: { faqItems: readonly LandingSeoFaqItem[] }) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/#website`,
        url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
        name: APP_PUBLIC_INFO.APP_NAME,
        description: APP_PUBLIC_INFO.META_DESCRIPTION,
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
