import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getClientEnv, PAGE_ROUTES } from '@/shared/config';

export async function refreshAdminSession(request: NextRequest) {
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const env = getClientEnv();
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLoginPath = request.nextUrl.pathname === PAGE_ROUTES.ADMIN_LOGIN;
  if (!user && !isLoginPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = PAGE_ROUTES.ADMIN_LOGIN;
    loginUrl.search = '';
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
