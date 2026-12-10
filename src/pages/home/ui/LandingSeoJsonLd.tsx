import type { PublicInterviewCatalogItem } from '@/entities/interview';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export interface LandingSeoFaqItem {
  question: string;
  answer: string;
}

export function LandingSeoJsonLd({
  faqItems,
  publicInterviews = [],
}: {
  faqItems: readonly LandingSeoFaqItem[];
  publicInterviews?: readonly PublicInterviewCatalogItem[];
}) {
  const origin = APP_PUBLIC_INFO.CANONICAL_ORIGIN;
  const organizationId = `${origin}/#organization`;
  const logoId = `${origin}/#logo`;
  const websiteId = `${origin}/#website`;
  const webappId = `${origin}/#webapp`;
  const webpageId = `${origin}/#webpage`;
  const faqId = `${origin}/#faqpage`;
  const catalogId = `${origin}/#public-interviews`;
  const logoUrl = `${origin}${APP_PUBLIC_INFO.BRAND_ICON_PATH}`;
  const ogImageUrl = `${origin}${APP_PUBLIC_INFO.OG_IMAGE_PATH}`;
  const keywordsText = APP_PUBLIC_INFO.META_KEYWORDS.join(', ');

  const featuredItems = publicInterviews.slice(0, 12);

  const graphEntries: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': organizationId,
      name: APP_PUBLIC_INFO.APP_NAME,
      alternateName: APP_PUBLIC_INFO.APP_ALTERNATE_NAME,
      url: origin,
      description: APP_PUBLIC_INFO.META_DESCRIPTION,
      logo: {
        '@type': 'ImageObject',
        '@id': logoId,
        url: logoUrl,
        contentUrl: logoUrl,
        width: APP_PUBLIC_INFO.BRAND_ICON_SIZE,
        height: APP_PUBLIC_INFO.BRAND_ICON_SIZE,
        caption: APP_PUBLIC_INFO.APP_NAME,
      },
      image: ogImageUrl,
      sameAs: [APP_PUBLIC_INFO.GITHUB_REPO_URL],
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: APP_PUBLIC_INFO.SUPPORT_EMAIL,
        availableLanguage: ['Indonesian', 'English'],
      },
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: origin,
      name: APP_PUBLIC_INFO.APP_NAME,
      alternateName: APP_PUBLIC_INFO.APP_ALTERNATE_NAME,
      description: APP_PUBLIC_INFO.META_DESCRIPTION,
      inLanguage: APP_PUBLIC_INFO.SCHEMA_LANGUAGE,
      keywords: keywordsText,
      image: ogImageUrl,
      publisher: { '@id': organizationId },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${origin}/?q={search_term_string}#discover`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'WebApplication',
      '@id': webappId,
      name: APP_PUBLIC_INFO.APP_NAME,
      alternateName: APP_PUBLIC_INFO.APP_SUBTITLE,
      url: origin,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'All',
      browserRequirements: 'Memerlukan browser modern dengan dukungan mikrofon dan Web Audio API',
      inLanguage: APP_PUBLIC_INFO.SCHEMA_LANGUAGE,
      description: APP_PUBLIC_INFO.META_DESCRIPTION,
      keywords: keywordsText,
      featureList: [
        'Wawancara online tanpa tatap muka lewat rekaman suara',
        'Akses narasumber langsung dari browser tanpa wajib daftar akun',
        'Alur pertanyaan bercabang visual dan audio pertanyaan otomatis',
        'Transkrip suara otomatis dan ringkasan terstruktur per pertanyaan',
        'Ekspor data ke Excel, JSON, SQL, dan cadangan arsip Google Drive',
      ],
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'IDR',
      },
      image: ogImageUrl,
      screenshot: ogImageUrl,
      publisher: { '@id': organizationId },
    },
    {
      '@type': 'WebPage',
      '@id': webpageId,
      url: origin,
      name: `${APP_PUBLIC_INFO.APP_NAME} · ${APP_PUBLIC_INFO.APP_SUBTITLE}`,
      description: APP_PUBLIC_INFO.META_DESCRIPTION,
      inLanguage: APP_PUBLIC_INFO.SCHEMA_LANGUAGE,
      keywords: keywordsText,
      isPartOf: { '@id': websiteId },
      about: { '@id': webappId },
      primaryImageOfPage: { '@id': logoId },
      mainEntity: { '@id': faqId },
    },
    {
      '@type': 'FAQPage',
      '@id': faqId,
      inLanguage: APP_PUBLIC_INFO.SCHEMA_LANGUAGE,
      isPartOf: { '@id': webpageId },
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ];

  if (featuredItems.length > 0) {
    graphEntries.push({
      '@type': 'ItemList',
      '@id': catalogId,
      name: 'Daftar Wawancara Suara Online Publik',
      inLanguage: APP_PUBLIC_INFO.SCHEMA_LANGUAGE,
      numberOfItems: featuredItems.length,
      itemListElement: featuredItems.map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${origin}${PAGE_ROUTES.INTERVIEW_LANDING(item.slug)}`,
        name: item.title,
      })),
    });
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': graphEntries,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
