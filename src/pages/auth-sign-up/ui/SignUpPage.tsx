import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignUp } from '@clerk/nextjs';
import { auth } from '@clerk/nextjs/server';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';
import { sanitizeSafeRelativeRedirect } from '@/shared/auth';

export async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string | string[] }>;
}) {
  const [{ userId }, params] = await Promise.all([auth(), searchParams]);
  if (userId) {
    redirect(sanitizeSafeRelativeRedirect(params.redirect_url, PAGE_ROUTES.SHARED));
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <Link
        href={PAGE_ROUTES.HOME}
        className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground"
      >
        <Image
          src="/images/ghost-mascot.png"
          alt={APP_PUBLIC_INFO.APP_NAME}
          width={1280}
          height={1229}
          className="size-7 object-contain"
        />
        <span>{APP_PUBLIC_INFO.APP_NAME}</span>
      </Link>
      <SignUp
        path={PAGE_ROUTES.SIGN_UP}
        routing="path"
        signInUrl={PAGE_ROUTES.SIGN_IN}
        fallbackRedirectUrl={PAGE_ROUTES.ADMIN_HOME}
      />
    </div>
  );
}
