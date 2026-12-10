import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicInterviewCatalogResult } from '@/entities/interview';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { HomePage } from './HomePage';
import { PublicInterviewCarouselSection } from './PublicInterviewCarouselSection';

const listPublicPublishedInterviewsMock = vi.fn<() => Promise<PublicInterviewCatalogResult>>();

vi.mock('@/entities/interview/server', () => ({
  listPublicPublishedInterviews: () => listPublicPublishedInterviewsMock(),
}));

const SAMPLE_CATALOG: PublicInterviewCatalogResult = {
  items: [
    {
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'patient-journey',
      title: 'Wawancara Pengalaman Pasien',
      description: 'Masukan terkait kenyamanan layanan klinik.',
      organizerName: 'Amanah Healthcare',
      organizerSlug: 'amanah-healthcare',
      questionCount: 12,
      estimatedMinutes: 5,
      locale: 'id-ID',
      selfieMode: 'optional',
      updatedAt: '2026-12-09T10:00:00.000Z',
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'campus-feedback',
      title: 'Evaluasi Fasilitas Kampus',
      description: 'Pendapat mahasiswa terhadap ruang belajar bersama.',
      organizerName: 'BEM Riset',
      organizerSlug: 'bem-riset',
      questionCount: 8,
      estimatedMinutes: 4,
      locale: 'id-ID',
      selfieMode: 'disabled',
      updatedAt: '2026-12-08T10:00:00.000Z',
    },
  ],
  organizers: [
    { name: 'Amanah Healthcare', slug: 'amanah-healthcare', interviewCount: 1 },
    { name: 'BEM Riset', slug: 'bem-riset', interviewCount: 1 },
  ],
};

describe('HomePage layout, React Flow workflow, JSON-LD SEO, and clean cards', () => {
  beforeEach(() => {
    listPublicPublishedInterviewsMock.mockReset();
    listPublicPublishedInterviewsMock.mockResolvedValue(SAMPLE_CATALOG);
  });

  it('renders GPU hero, React Flow diagram, JSON-LD SEO, omits card selfie/count clutter, and keeps footer legal links', async () => {
    const { container } = render(await HomePage());

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Wawancara online, tanpa tatap muka\. Cukup lewat rekaman suara\./i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole('img', { name: 'Maskot interaktif open-question' })).toBeInTheDocument();
    expect(screen.getByLabelText('Diagram alur wawancara suara')).toBeInTheDocument();
    expect(screen.getByText('Buka Tautan')).toBeInTheDocument();
    expect(screen.getByText('Jawab Lewat Suara')).toBeInTheDocument();
    expect(screen.getByText('Rekaman Tersimpan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buat Wawancara' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.ADMIN_INTERVIEW_NEW,
    );

    const jsonLdEl = container.querySelector('script[type="application/ld+json"]');
    expect(jsonLdEl).not.toBeNull();
    const parsedGraph = JSON.parse(jsonLdEl?.textContent ?? '{}') as {
      '@graph'?: Array<Record<string, unknown>>;
    };
    const orgNode = parsedGraph['@graph']?.find((entry) => entry['@type'] === 'Organization');
    const websiteNode = parsedGraph['@graph']?.find((entry) => entry['@type'] === 'WebSite');
    const webappNode = parsedGraph['@graph']?.find((entry) => entry['@type'] === 'WebApplication');
    const webpageNode = parsedGraph['@graph']?.find((entry) => entry['@type'] === 'WebPage');
    const itemListNode = parsedGraph['@graph']?.find((entry) => entry['@type'] === 'ItemList');
    expect((orgNode?.logo as { url?: string } | undefined)?.url).toContain(
      APP_PUBLIC_INFO.BRAND_ICON_PATH,
    );
    expect(orgNode?.image).toContain(APP_PUBLIC_INFO.OG_IMAGE_PATH);
    expect(websiteNode?.image).toContain(APP_PUBLIC_INFO.OG_IMAGE_PATH);
    expect(websiteNode?.inLanguage).toBe(APP_PUBLIC_INFO.SCHEMA_LANGUAGE);
    expect(webappNode?.image).toContain(APP_PUBLIC_INFO.OG_IMAGE_PATH);
    expect(webappNode?.inLanguage).toBe(APP_PUBLIC_INFO.SCHEMA_LANGUAGE);
    expect(webpageNode?.inLanguage).toBe(APP_PUBLIC_INFO.SCHEMA_LANGUAGE);
    expect(itemListNode?.numberOfItems).toBe(2);
    expect(jsonLdEl?.textContent).toContain('EntryPoint');
    expect(jsonLdEl?.textContent).toContain('SearchAction');
    expect(jsonLdEl?.textContent).toContain('FAQPage');
    expect(jsonLdEl?.textContent).toContain('platform wawancara online');

    expect(screen.queryByText(/Selfie opsional/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Selfie wajib/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Menampilkan \d+ wawancara/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/12 pertanyaan/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/8 pertanyaan/i)).not.toBeInTheDocument();
    expect(screen.getByText(/~5 mnt/i)).toBeInTheDocument();
    expect(container.querySelectorAll('a[href="/privacy"]')).toHaveLength(1);
    expect(container.querySelectorAll('a[href="/terms"]')).toHaveLength(1);

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: /GitHub/i })).toHaveAttribute(
      'href',
      APP_PUBLIC_INFO.GITHUB_REPO_URL,
    );
    expect(within(header).getByRole('link', { name: 'Masuk' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.SIGN_IN,
    );
    expect(within(header).queryByText(/Portal Penyelenggara/i)).not.toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Masuk' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.SIGN_IN,
    );
    expect(within(footer).queryByText(/Organizer Sign In/i)).not.toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: 'Kebijakan Privasi' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.PRIVACY,
    );
    expect(within(footer).getByRole('link', { name: 'Ketentuan Layanan' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.TERMS,
    );
    expect(within(footer).getByRole('link', { name: APP_PUBLIC_INFO.SUPPORT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`,
    );

    expect(screen.getAllByText(/drive\.file/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Non-Consensual Intimate Imagery/i)).toBeInTheDocument();

    const user = userEvent.setup();
    const menuToggle = screen.getByRole('button', { name: 'Buka menu navigasi' });
    expect(menuToggle.textContent?.trim()).toBe('');
    await user.click(menuToggle);
    const mobileMenu = document.getElementById('landing-mobile-menu');
    expect(mobileMenu).not.toBeNull();
    expect(within(mobileMenu as HTMLElement).getByRole('link', { name: 'Masuk' })).toHaveAttribute(
      'href',
      PAGE_ROUTES.SIGN_IN,
    );
  });

  it('filters interview cards by creator search and resets cleanly via single Semua Penyelenggara button', async () => {
    const user = userEvent.setup();
    render(<PublicInterviewCarouselSection initialCatalog={SAMPLE_CATALOG} />);

    expect(screen.getByText('Wawancara Pengalaman Pasien')).toBeInTheDocument();
    expect(screen.getByText('Evaluasi Fasilitas Kampus')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Amanah Healthcare/i })).not.toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Cari nama pembuat atau judul wawancara/i);
    await user.type(searchInput, 'Amanah');

    expect(screen.getByText('Wawancara Pengalaman Pasien')).toBeInTheDocument();
    expect(screen.queryByText('Evaluasi Fasilitas Kampus')).not.toBeInTheDocument();

    const allOrganizersBtn = screen.getByRole('button', { name: 'Semua Penyelenggara' });
    expect(allOrganizersBtn).toHaveClass('rounded-xl');
    expect(allOrganizersBtn).not.toHaveClass('rounded-full');

    await user.click(allOrganizersBtn);
    expect(screen.getByText('Evaluasi Fasilitas Kampus')).toBeInTheDocument();
  });

  it('renders error notice and retry action when initial load fails', () => {
    render(
      <PublicInterviewCarouselSection
        initialCatalog={{ items: [], organizers: [] }}
        initialError="Katalog wawancara belum dapat dimuat."
      />,
    );

    expect(screen.getByText('Katalog wawancara belum dapat dimuat.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Coba Lagi/i })).toBeInTheDocument();
  });
});
