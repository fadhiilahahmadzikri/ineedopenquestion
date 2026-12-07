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

export async function removeBucketObjects(bucket: string, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = getSupabaseSecretClient();
  const batchSize = 100;
  for (let i = 0; i < paths.length; i += batchSize) {
    const slice = paths.slice(i, i + batchSize);
    const { error } = await supabase.storage.from(bucket).remove(slice);
    if (error) {
      throw new Error(`Storage removal failed: ${error.message}`);
    }
  }
}

export async function downloadBucketObject(bucket: string, objectPath: string): Promise<Uint8Array | null> {
  const supabase = getSupabaseSecretClient();
  const { data, error } = await supabase.storage.from(bucket).download(objectPath);
  if (error || !data) {
    const msg = error?.message?.toLowerCase() ?? '';
    if (msg.includes('not found') || msg.includes('object not found') || msg.includes('404')) {
      return null;
    }
    throw new Error(`Storage download failed (${objectPath}): ${error?.message ?? 'empty response'}`);
  }
  const ab = await data.arrayBuffer();
  return new Uint8Array(ab);
}
