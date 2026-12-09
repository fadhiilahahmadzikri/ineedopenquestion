import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getServerEnv } from '@/shared/lib/env-server';

let cachedAdminClient: ReturnType<typeof createClient> | null = null;

export function getSupabaseSecretClient() {
  if (cachedAdminClient) return cachedAdminClient;
  const env = getServerEnv();
  cachedAdminClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedAdminClient;
}
