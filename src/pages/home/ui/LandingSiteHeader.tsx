'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MenuIcon, XIcon } from 'lucide-react';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Button, buttonVariants } from '@/shared/ui/button';

const NAV_LINKS = [
  { label: 'Jelajahi', href: '#discover' },
  { label: 'Alur Kerja', href: '#workflow' },
  { label: 'Arsip & Privasi', href: '#privacy-archive' },
  { label: 'FAQ', href: '#faq' },
] as const;

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn('size-4 shrink-0', className)}
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function LandingSiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 12);
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow] duration-200',
        scrolled || mobileMenuOpen
          ? 'border-b border-border/80 bg-background/90 backdrop-blur-xl shadow-[0_6px_24px_rgb(0_0_0/0.35)]'
          : 'border-b border-border/60 bg-background/85 md:border-transparent md:bg-transparent md:backdrop-blur-none',
      )}
    >
      <div className="mx-auto flex h-[60px] w-full max-w-[1480px] items-center justify-between gap-2 px-4 md:grid md:h-[72px] md:grid-cols-[1fr_auto_1fr] md:gap-3 md:px-6">
        <Link
          href={PAGE_ROUTES.HOME}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap justify-self-start text-foreground transition-opacity hover:opacity-90 sm:gap-2.5"
        >
          <Image
            src="/images/ghost-mascot.png"
            alt=""
            width={28}
            height={28}
            priority
            fetchPriority="high"
            className="size-6.5 shrink-0 object-contain sm:size-7"
          />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight sm:text-base">
            {APP_PUBLIC_INFO.APP_NAME}
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex md:justify-self-center">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 justify-self-end">
          <a
            href={APP_PUBLIC_INFO.GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'hidden min-h-11 gap-2 rounded-xl px-3.5 text-sm sm:inline-flex',
            )}
          >
            <GitHubMark />
            GitHub
          </a>

          <Link
            href={PAGE_ROUTES.SIGN_IN}
            className={cn(
              buttonVariants({ variant: 'default' }),
              'min-h-11 shrink-0 whitespace-nowrap rounded-xl px-3.5 text-xs font-medium sm:px-4 sm:text-sm',
            )}
          >
            Sign in
          </Link>

          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-medium md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <XIcon className="size-4" aria-hidden="true" />
            ) : (
              <MenuIcon className="size-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </Button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <div
          id="landing-mobile-menu"
          className="border-t border-border/70 bg-background px-4 py-3 md:hidden"
        >
          <nav aria-label="Menu seluler" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/60"
              >
                {item.label}
              </a>
            ))}
            <a
              href={APP_PUBLIC_INFO.GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer noopener"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              <GitHubMark />
              GitHub Repository
            </a>
            <Link
              href={PAGE_ROUTES.SIGN_IN}
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                buttonVariants({ variant: 'default' }),
                'mt-2 min-h-11 w-full rounded-xl text-sm font-medium',
              )}
            >
              Sign in
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
