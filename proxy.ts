import { NextResponse } from 'next/server';
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { PAGE_ROUTES } from '@/shared/config';

const isAdminRoute = createRouteMatcher([`${PAGE_ROUTES.ADMIN_HOME}(.*)`, '/api/admin(.*)']);
const isWorkspaceRoute = createRouteMatcher([`${PAGE_ROUTES.ADMIN_WORKSPACE}(.*)`]);
const isLegacyLoginRoute = createRouteMatcher([`${PAGE_ROUTES.ADMIN_LOGIN}(.*)`]);

export default clerkMiddleware(async (auth, req) => {
  if (isLegacyLoginRoute(req)) {
    const signInUrl = new URL(PAGE_ROUTES.SIGN_IN, req.url);
    signInUrl.searchParams.set('redirect_url', PAGE_ROUTES.ADMIN_HOME);
    return NextResponse.redirect(signInUrl);
  }

  if (!isAdminRoute(req)) {
    return NextResponse.next();
  }

  const { userId, orgId } = await auth();
  if (!userId) {
    if (req.nextUrl.pathname.startsWith('/api/admin')) {
      return NextResponse.json(
        { error: { code: 'unauthorized', message: 'Silakan masuk terlebih dahulu.' } },
        { status: 401 },
      );
    }
    return (await auth()).redirectToSignIn({ returnBackUrl: req.url });
  }

  if (!orgId && !isWorkspaceRoute(req)) {
    if (req.nextUrl.pathname.startsWith('/api/admin')) {
      return NextResponse.json(
        {
          error: {
            code: 'forbidden',
            message: 'Pilih atau buat workspace organisasi terlebih dahulu.',
          },
        },
        { status: 403 },
      );
    }
    return NextResponse.redirect(new URL(PAGE_ROUTES.ADMIN_WORKSPACE, req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
