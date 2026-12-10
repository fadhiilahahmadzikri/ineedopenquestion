import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
  pixelBasedPreset,
  type TailwindConfig,
} from '@react-email/components';
import type { SocialPlatformKey } from '@/entities/social-link';
import {
  APP_PUBLIC_INFO,
  EMAIL_SOCIAL_PNG_LOGOS,
  EMAIL_THEME_TOKENS,
  PAGE_ROUTES,
  type EmailOutboxKind,
} from '@/shared/config';
import type { ShareNotificationSocialLink } from '../model/contracts';

export interface ShareInvitationEmailProps {
  kind: EmailOutboxKind;
  actionUrl: string;
  sharedHubUrl: string;
  expiresInDays: number;
  appOrigin?: string;
  organizerName?: string;
  socialLinks?: readonly ShareNotificationSocialLink[];
}

const SOCIAL_ROW_CHUNK_SIZE = 6;

const emailTailwindConfig: TailwindConfig = {
  presets: [pixelBasedPreset],
  theme: {
    extend: {
      colors: {
        outer: EMAIL_THEME_TOKENS.BG_OUTER,
        card: EMAIL_THEME_TOKENS.BG_CARD,
        stroke: EMAIL_THEME_TOKENS.BORDER_STROKE,
        'fg-primary': EMAIL_THEME_TOKENS.FG_PRIMARY,
        'fg-secondary': EMAIL_THEME_TOKENS.FG_SECONDARY,
        'fg-muted': EMAIL_THEME_TOKENS.FG_MUTED,
        'fg-caption': EMAIL_THEME_TOKENS.FG_CAPTION,
        'accent-link': EMAIL_THEME_TOKENS.ACCENT_LINK,
      },
      fontFamily: {
        sans: ['Geist', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
};

function normalizeHttpOrigin(origin?: string): string {
  const candidate = origin?.trim() || APP_PUBLIC_INFO.CANONICAL_ORIGIN;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    return APP_PUBLIC_INFO.CANONICAL_ORIGIN;
  }
  return APP_PUBLIC_INFO.CANONICAL_ORIGIN;
}

function resolveSafeHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function resolveSocialPngSrc(origin: string, platformKey: SocialPlatformKey): string {
  const relativePath =
    EMAIL_SOCIAL_PNG_LOGOS[platformKey] ?? EMAIL_SOCIAL_PNG_LOGOS.website;
  return `${origin}${relativePath}`;
}

function chunkSocialLinks<T>(items: readonly T[], chunkSize: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    rows.push(items.slice(i, i + chunkSize));
  }
  return rows;
}

/**
 * Resolves static localized subject and narrative copy for private interview share notifications
 * without exposing private interview titles or question prompts.
 */
export function buildShareInvitationCopy(params: {
  kind: EmailOutboxKind;
  expiresInDays: number;
  organizerName?: string;
}) {
  const isNewAccountInvite = params.kind === 'clerk_invitation';
  const cleanOrganizer = params.organizerName?.trim() || undefined;
  const subject = isNewAccountInvite
    ? `Undangan Wawancara Privat - ${APP_PUBLIC_INFO.APP_NAME}`
    : `Akses Wawancara Privat Baru - ${APP_PUBLIC_INFO.APP_NAME}`;

  const previewText = cleanOrganizer
    ? `${cleanOrganizer} mengundang Anda untuk mengikuti sesi wawancara suara privat di ${APP_PUBLIC_INFO.APP_NAME}.`
    : `Anda diundang untuk mengikuti sesi wawancara suara privat di ${APP_PUBLIC_INFO.APP_NAME}.`;

  const headline = isNewAccountInvite ? 'UNDANGAN WAWANCARA' : 'AKSES WAWANCARA BARU';
  const ctaLabel = isNewAccountInvite ? 'Buat Akun & Buka Wawancara' : 'Buka Wawancara';

  const introPrimary = isNewAccountInvite
    ? cleanOrganizer
      ? `${cleanOrganizer} mengundang Anda untuk mengikuti sesi wawancara suara privat di ${APP_PUBLIC_INFO.APP_NAME}. Masuk atau daftar menggunakan alamat email ini (bisa langsung dengan Google) untuk membuka tautan wawancara, tanpa perlu membuat workspace.`
      : `Anda diundang untuk mengikuti sesi wawancara suara privat di ${APP_PUBLIC_INFO.APP_NAME}. Masuk atau daftar menggunakan alamat email ini (bisa langsung dengan Google) untuk membuka tautan wawancara, tanpa perlu membuat workspace.`
    : cleanOrganizer
      ? `${cleanOrganizer} baru saja memberi Anda akses ke sesi wawancara suara privat di ${APP_PUBLIC_INFO.APP_NAME}. Masuk dengan alamat email ini untuk memulai wawancara.`
      : `Akun email Anda baru saja diberi akses ke sesi wawancara suara privat di ${APP_PUBLIC_INFO.APP_NAME}. Masuk dengan alamat email ini untuk memulai wawancara.`;

  const ignoreNotice =
    'Jika Anda tidak merasa mengenal undangan ini, Anda dapat mengabaikan email ini dengan aman.';
  const expiryText = `Akses undangan berlaku selama ${params.expiresInDays} hari sejak dikirim, kecuali dicabut lebih awal oleh penyelenggara.`;
  const productSummary = `${APP_PUBLIC_INFO.APP_NAME} adalah platform wawancara suara untuk penelitian dan dokumentasi terstruktur dengan transkripsi otomatis dan arsip aman.`;

  return {
    subject,
    previewText,
    headline,
    ctaLabel,
    cleanOrganizer,
    introPrimary,
    ignoreNotice,
    expiryText,
    productSummary,
  };
}

/**
 * React Email invitation template modeled after the Dither editorial structure,
 * themed in open-question dark obsidian palette with conditional workspace social links.
 */
export function ShareInvitationEmail({
  kind,
  actionUrl,
  sharedHubUrl,
  expiresInDays,
  appOrigin,
  organizerName,
  socialLinks = [],
}: ShareInvitationEmailProps) {
  const origin = normalizeHttpOrigin(appOrigin);
  const brandIconSrc = `${origin}${APP_PUBLIC_INFO.BRAND_ICON_PATH}`;
  const heroImageSrc = `${origin}${APP_PUBLIC_INFO.OG_IMAGE_PATH}`;
  const privacyUrl = `${origin}${PAGE_ROUTES.PRIVACY}`;
  const termsUrl = `${origin}${PAGE_ROUTES.TERMS}`;

  const copy = buildShareInvitationCopy({ kind, expiresInDays, organizerName });
  const validSocialLinks = socialLinks
    .map((item) => {
      const safeUrl = resolveSafeHttpUrl(item.url);
      if (!safeUrl) return null;
      return {
        title: item.title.trim() || 'Tautan',
        url: safeUrl,
        platformKey: item.platformKey,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const socialRows = chunkSocialLinks(validSocialLinks, SOCIAL_ROW_CHUNK_SIZE);

  return (
    <Tailwind config={emailTailwindConfig}>
      <Html lang="id" dir="ltr">
        <Head>
          <meta name="color-scheme" content="dark" />
          <meta name="supported-color-schemes" content="dark" />
          <title>{copy.subject}</title>
        </Head>

        <Preview>{copy.previewText}</Preview>

        <Body
          className="bg-outer m-0 p-0 font-sans"
          style={{
            backgroundColor: EMAIL_THEME_TOKENS.BG_OUTER,
            fontFamily: EMAIL_THEME_TOKENS.FONT_STACK,
          }}
        >
          <Section className="bg-outer px-3 py-6" style={{ backgroundColor: EMAIL_THEME_TOKENS.BG_OUTER }}>
            <Container
              className="bg-card mx-auto max-w-[640px] rounded-xl border border-stroke"
              style={{
                backgroundColor: EMAIL_THEME_TOKENS.BG_CARD,
                borderColor: EMAIL_THEME_TOKENS.BORDER_STROKE,
                maxWidth: `${EMAIL_THEME_TOKENS.CONTAINER_MAX_WIDTH_PX}px`,
              }}
            >
              {/* Brand Mark Header */}
              <Section className="px-5 py-6">
                <Row align="left">
                  <Column className="w-[32px] align-middle">
                    <Img
                      src={brandIconSrc}
                      alt={APP_PUBLIC_INFO.APP_NAME}
                      width={EMAIL_THEME_TOKENS.LOGO_SIZE_PX}
                      height={EMAIL_THEME_TOKENS.LOGO_SIZE_PX}
                      className="block rounded-md"
                    />
                  </Column>
                  <Column className="pl-3 align-middle">
                    <Text className="m-0 text-[14px] font-semibold tracking-tight text-fg-primary font-sans">
                      {APP_PUBLIC_INFO.APP_NAME}
                    </Text>
                  </Column>
                </Row>
              </Section>

              {/* Editorial Hero Visual */}
              <Section className="px-5">
                <Img
                  src={heroImageSrc}
                  alt={APP_PUBLIC_INFO.OG_IMAGE_ALT}
                  width={EMAIL_THEME_TOKENS.HERO_WIDTH_PX}
                  height={EMAIL_THEME_TOKENS.HERO_HEIGHT_PX}
                  className="block h-auto w-full max-w-[592px] rounded-lg"
                />
              </Section>

              {/* Core Invitation Copy & CTA */}
              <Section className="px-5 py-10">
                <Section className="mb-8">
                  <Text
                    className="m-0 font-sans text-[30px] leading-[1.12] font-bold uppercase tracking-tight text-fg-primary"
                    style={{ color: EMAIL_THEME_TOKENS.FG_PRIMARY }}
                  >
                    {copy.headline}
                  </Text>

                  {copy.cleanOrganizer ? (
                    <Text
                      className="m-0 mt-3 font-sans text-[13px] font-medium text-accent-link"
                      style={{ color: EMAIL_THEME_TOKENS.ACCENT_LINK }}
                    >
                      {`Penyelenggara: ${copy.cleanOrganizer}`}
                    </Text>
                  ) : null}

                  <Text
                    className="m-0 mt-4 font-sans text-[14px] leading-[22px] text-fg-secondary"
                    style={{ color: EMAIL_THEME_TOKENS.FG_SECONDARY }}
                  >
                    {copy.introPrimary}
                  </Text>

                  <Text
                    className="m-0 mt-4 font-sans text-[13px] leading-[20px] text-fg-caption"
                    style={{ color: EMAIL_THEME_TOKENS.FG_CAPTION }}
                  >
                    {copy.ignoreNotice}
                  </Text>
                </Section>

                <Button
                  href={actionUrl}
                  className="bg-fg-primary text-outer inline-block rounded-lg px-5 py-3.5 text-center font-sans text-[15px] font-semibold no-underline"
                  style={{
                    backgroundColor: EMAIL_THEME_TOKENS.FG_PRIMARY,
                    color: EMAIL_THEME_TOKENS.BG_OUTER,
                  }}
                >
                  {copy.ctaLabel}
                </Button>

                <Text
                  className="m-0 mt-7 font-sans text-[13px] leading-[20px] text-fg-muted"
                  style={{ color: EMAIL_THEME_TOKENS.FG_MUTED }}
                >
                  {`Jika Anda sudah masuk ke akun ${APP_PUBLIC_INFO.APP_NAME}, Anda juga dapat melihat daftar wawancara yang dibagikan di `}
                  <Link
                    href={sharedHubUrl}
                    className="text-accent-link underline"
                    style={{ color: EMAIL_THEME_TOKENS.ACCENT_LINK }}
                  >
                    Halaman Dibagikan
                  </Link>
                  .
                </Text>

                <Text
                  className="m-0 mt-3 font-sans text-[12px] leading-[18px] text-fg-caption"
                  style={{ color: EMAIL_THEME_TOKENS.FG_CAPTION }}
                >
                  {copy.expiryText}
                </Text>
              </Section>

              {/* Footer & Conditional Workspace Social Links */}
              <Section
                className="border-t border-stroke px-5 py-10"
                style={{ borderColor: EMAIL_THEME_TOKENS.BORDER_STROKE }}
              >
                <Text
                  className="m-0 max-w-[440px] font-sans text-[13px] leading-[20px] text-fg-secondary"
                  style={{ color: EMAIL_THEME_TOKENS.FG_SECONDARY }}
                >
                  {copy.productSummary}
                </Text>

                {socialRows.length > 0 ? (
                  <Section align="left" className="mt-6">
                    {socialRows.map((rowItems, rowIndex) => (
                      <Row key={`social-row-${rowIndex}`} align="left" className={rowIndex > 0 ? 'mt-3' : undefined}>
                        {rowItems.map((item, colIndex) => (
                          <Column
                            key={`${item.platformKey}-${colIndex}`}
                            className="w-[20px] pr-5 align-middle"
                          >
                            <Link
                              href={item.url}
                              title={item.title}
                              className="inline-block no-underline"
                            >
                              <Img
                                src={resolveSocialPngSrc(origin, item.platformKey)}
                                alt={item.title}
                                width={EMAIL_THEME_TOKENS.SOCIAL_ICON_DISPLAY_PX}
                                height={EMAIL_THEME_TOKENS.SOCIAL_ICON_DISPLAY_PX}
                                className="block"
                              />
                            </Link>
                          </Column>
                        ))}
                      </Row>
                    ))}
                  </Section>
                ) : null}

                <Row align="left">
                  <Column className="w-full pt-6 align-top">
                    <Text
                      className="m-0 font-sans text-[11px] leading-[18px] text-fg-muted"
                      style={{ color: EMAIL_THEME_TOKENS.FG_MUTED }}
                    >
                      {`${APP_PUBLIC_INFO.APP_NAME} · `}
                      <Link
                        href={`mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`}
                        className="text-fg-muted underline"
                        style={{ color: EMAIL_THEME_TOKENS.FG_MUTED }}
                      >
                        {APP_PUBLIC_INFO.SUPPORT_EMAIL}
                      </Link>
                    </Text>
                  </Column>
                </Row>

                <Row align="left">
                  <Column className="w-full pt-3 align-top">
                    <Text
                      className="m-0 font-sans text-[11px] leading-[18px] text-fg-caption"
                      style={{ color: EMAIL_THEME_TOKENS.FG_CAPTION }}
                    >
                      <Link
                        href={privacyUrl}
                        className="text-fg-caption underline"
                        style={{ color: EMAIL_THEME_TOKENS.FG_CAPTION }}
                      >
                        Kebijakan Privasi
                      </Link>
                      {'  ·  '}
                      <Link
                        href={termsUrl}
                        className="text-fg-caption underline"
                        style={{ color: EMAIL_THEME_TOKENS.FG_CAPTION }}
                      >
                        Ketentuan Layanan
                      </Link>
                    </Text>
                  </Column>
                </Row>
              </Section>
            </Container>
          </Section>
        </Body>
      </Html>
    </Tailwind>
  );
}

ShareInvitationEmail.PreviewProps = {
  kind: 'clerk_invitation',
  actionUrl: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}/sign-up`,
  sharedHubUrl: `${APP_PUBLIC_INFO.CANONICAL_ORIGIN}${PAGE_ROUTES.SHARED}`,
  expiresInDays: 14,
  appOrigin: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
  organizerName: 'Klinik Sentosa',
  socialLinks: [
    {
      title: 'Instagram',
      url: 'https://instagram.com/kliniksentosa',
      platformKey: 'instagram',
    },
    {
      title: 'YouTube',
      url: 'https://youtube.com/@kliniksentosa',
      platformKey: 'youtube',
    },
    {
      title: 'Situs Resmi',
      url: APP_PUBLIC_INFO.CANONICAL_ORIGIN,
      platformKey: 'website',
    },
  ],
} satisfies ShareInvitationEmailProps;
