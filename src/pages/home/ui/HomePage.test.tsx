import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { HomePage } from './HomePage';

describe('HomePage layout and OAuth compliance', () => {
  it('renders ghost mascot hero, GitHub-only header button, explicit purpose/archive docs, and footer legal links', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', { level: 1, name: APP_PUBLIC_INFO.APP_NAME }),
    ).toBeInTheDocument();
    expect(screen.getByAltText('open-question mascot')).toBeInTheDocument();

    const header = screen.getByRole('banner');
    const headerGithub = within(header).getByRole('button', { name: /GitHub/i });
    expect(headerGithub).toHaveAttribute('href', APP_PUBLIC_INFO.GITHUB_REPO_URL);
    expect(within(header).queryByText(/Admin Sign In|Organizer Sign In/i)).not.toBeInTheDocument();
    expect(within(header).queryByText(/Privacy Policy/i)).not.toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: /Privacy Policy/i })).toHaveAttribute(
      'href',
      PAGE_ROUTES.PRIVACY,
    );
    expect(within(footer).getByRole('link', { name: /Terms of Service/i })).toHaveAttribute(
      'href',
      PAGE_ROUTES.TERMS,
    );
    expect(within(footer).getByRole('link', { name: /Organizer Sign In/i })).toHaveAttribute(
      'href',
      PAGE_ROUTES.ADMIN_LOGIN,
    );
    expect(within(footer).getByRole('link', { name: APP_PUBLIC_INFO.SUPPORT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`,
    );

    expect(screen.getByText(/open-source voice interview and response archival/i)).toBeInTheDocument();
    expect(screen.getAllByText(/drive\.file/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Non-Consensual Intimate Imagery/i)).toBeInTheDocument();
  });
});
