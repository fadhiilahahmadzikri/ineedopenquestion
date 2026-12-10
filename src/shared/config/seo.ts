import type { Metadata } from 'next';
import { APP_PUBLIC_INFO } from './constants';

export interface PublicMetadataOptions {
  title: Metadata['title'];
  socialTitle: string;
  description?: string;
  canonicalPath: string;
  openGraphType?: 'website' | 'article';
  extraKeywords?: readonly string[];
  imageAlt?: string;
  indexable?: boolean;
}

/**
 * Builds consistent Indonesian SEO, OpenGraph, Twitter, canonical, and keyword
 * metadata from `APP_PUBLIC_INFO` without repeating boilerplate across routes.
 */
export function buildPublicMetadata(options: PublicMetadataOptions): Metadata {
  const description = options.description ?? APP_PUBLIC_INFO.META_DESCRIPTION;
  const canonicalUrl =
    options.canonicalPath === '/'
      ? APP_PUBLIC_INFO.CANONICAL_ORIGIN
      : `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${options.canonicalPath}`;
  const keywords = Array.from(
    new Set([
      ...(options.extraKeywords ?? []).map((item) => item.trim()).filter(Boolean),
      ...APP_PUBLIC_INFO.META_KEYWORDS,
    ]),
  );
  const indexable = options.indexable ?? true;

  return {
    title: options.title,
    description,
    keywords,
    alternates: {
      canonical: options.canonicalPath,
      languages: {
        'id-ID': options.canonicalPath,
        'x-default': options.canonicalPath,
      },
    },
    robots: indexable
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
          },
        }
      : { index: false, follow: false },
    openGraph: {
      type: options.openGraphType ?? 'website',
      locale: APP_PUBLIC_INFO.OG_LOCALE,
      siteName: APP_PUBLIC_INFO.APP_NAME,
      url: canonicalUrl,
      title: options.socialTitle,
      description,
      images: [
        {
          url: APP_PUBLIC_INFO.OG_IMAGE_PATH,
          width: APP_PUBLIC_INFO.OG_IMAGE_WIDTH,
          height: APP_PUBLIC_INFO.OG_IMAGE_HEIGHT,
          alt: options.imageAlt ?? APP_PUBLIC_INFO.OG_IMAGE_ALT,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: options.socialTitle,
      description,
      images: [APP_PUBLIC_INFO.OG_IMAGE_PATH],
    },
  };
}
