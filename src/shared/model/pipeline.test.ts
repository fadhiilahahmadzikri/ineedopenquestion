import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  createZodValidationPipeline,
  formatFirstZodErrorId,
  formatZodFieldErrors,
} from './pipeline';

describe('shared/lib/validation pipeline', () => {
  const sampleSchema = z.object({
    title: z.string().trim().min(1).max(10),
    url: z.string().trim().url(),
    seconds: z.number().int().min(5).max(60),
    items: z
      .array(
        z.object({
          prompt: z.string().trim().min(1),
        }),
      )
      .min(1),
  });

  it('translates Zod v4 default English issues into natural Indonesian without English leaks', () => {
    const parsed = sampleSchema.safeParse({
      title: '12345678901',
      url: 'bukan-url',
      seconds: 2,
      items: [{ prompt: '' }],
    });

    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    const errors = formatZodFieldErrors(parsed.error);
    expect(errors.title).toBe('Maksimal 10 karakter.');
    expect(errors.url).toContain('URL tidak valid');
    expect(errors.seconds).toBe('Nilai minimal 5.');
    expect(errors['items.0.prompt']).toBe('Wajib diisi.');
    expect(formatFirstZodErrorId(parsed.error)).toBe('Maksimal 10 karakter.');
  });

  it('preserves explicit custom Indonesian messages and runs extra cross-field validators', () => {
    const customSchema = z.object({
      slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug hanya boleh huruf kecil dan angka.'),
      confirm: z.string(),
    });

    const pipeline = createZodValidationPipeline(customSchema, (val) =>
      val.confirm !== 'ok' ? [{ path: 'confirm', message: 'Harus bernilai ok.' }] : [],
    );

    const invalid = pipeline.validate({ slug: 'Invalid!', confirm: 'no' });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.slug).toBe('Slug hanya boleh huruf kecil dan angka.');
    expect(invalid.errors.confirm).toBe('Harus bernilai ok.');

    const valid = pipeline.validate({ slug: 'valid-slug', confirm: 'ok' });
    expect(valid.ok).toBe(true);
    expect(valid.data).toEqual({ slug: 'valid-slug', confirm: 'ok' });
  });
});
