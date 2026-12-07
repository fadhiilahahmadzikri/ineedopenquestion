import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { HomePage } from './HomePage';

describe('HomePage OAuth Verification Compliance', () => {
  it('renders exact open-question brand heading, purpose overview, contact email, and legal links publicly', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', { level: 1, name: APP_PUBLIC_INFO.APP_NAME }),
    ).toBeInTheDocument();
    expect(screen.getByText(/audio-only qualitative interview/i)).toBeInTheDocument();
    expect(screen.getAllByText(/drive\.file/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Non-Consensual Intimate Imagery/i)).toBeInTheDocument();

    const privacyLinks = screen.getAllByRole('link', { name: /Privacy Policy/i });
    expect(privacyLinks.some((el) => el.getAttribute('href') === PAGE_ROUTES.PRIVACY)).toBe(true);

    const termsLinks = screen.getAllByRole('link', { name: /Terms of Service/i });
    expect(termsLinks.some((el) => el.getAttribute('href') === PAGE_ROUTES.TERMS)).toBe(true);

    const adminLink = screen.getByRole('button', { name: /Admin Sign In/i });
    expect(adminLink).toHaveAttribute('href', PAGE_ROUTES.ADMIN_LOGIN);

    const contactLink = screen.getByRole('link', { name: APP_PUBLIC_INFO.SUPPORT_EMAIL });
    expect(contactLink).toHaveAttribute('href', `mailto:${APP_PUBLIC_INFO.SUPPORT_EMAIL}`);
  });
});
