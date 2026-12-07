import { createBrowserClient } from '@supabase/ssr';
import { getClientEnv } from '@/shared/config';

export function createSupabaseBrowserClient() {
  const env = getClientEnv();
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
