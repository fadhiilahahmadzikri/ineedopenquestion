import { ok } from '@/shared/lib/result';
import type { SttInput, SttProvider } from '../provider';

export class NoneSttProvider implements SttProvider {
  readonly id = 'none';

  constructor(private readonly isE2E: boolean) {}

  async transcribe(input: SttInput) {
    if (this.isE2E) {
      return ok({
        text: input.locale === 'en-US' ? 'Yes I have searched online' : 'Iya saya pernah mencari di Google',
        confidence: 0.92,
      });
    }
    return ok({ text: '', confidence: null });
  }
}
