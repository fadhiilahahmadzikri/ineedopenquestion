import type { NextRequest } from 'next/server';
import { refreshAdminSession } from '@/shared/lib/supabase-server';

export async function proxy(request: NextRequest) {
  return refreshAdminSession(request);
}

export const config = {
  matcher: ['/admin/:path*'],
};
