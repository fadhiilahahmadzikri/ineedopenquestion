import { createSupabaseBrowserClient } from '../supabase/browser';
import type { SignedUploadInstruction } from './contracts';

export async function uploadBlobWithInstruction(
  instruction: SignedUploadInstruction,
  blob: Blob,
  contentType: string,
): Promise<void> {
  if (instruction.strategy === 'http_put') {
    const res = await fetch(instruction.url, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        ...instruction.headers,
      },
      body: blob,
    });
    if (!res.ok) {
      throw new Error(`Storage upload failed (HTTP ${res.status}).`);
    }
    return;
  }

  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.storage
    .from(instruction.bucket)
    .uploadToSignedUrl(instruction.path, instruction.token, blob, {
      contentType,
      upsert: true,
    });
  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }
}
