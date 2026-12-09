import { describe, expect, it } from 'vitest';
import { appendEmailTokensToChips, parseEmailBatchInput } from './contracts';

describe('parseEmailBatchInput', () => {
  it('normalizes delimiters, deduplicates lowercase addresses, and separates invalid entries', () => {
    const res = parseEmailBatchInput(
      ' Budi@Klinik.ID, ani@klinik.id\nsari@klinik.id; budi@klinik.id invalid-email foo@bar ',
    );

    expect(res.validEmails).toEqual(['budi@klinik.id', 'ani@klinik.id', 'sari@klinik.id']);
    expect(res.invalidEmails).toEqual(['invalid-email', 'foo@bar']);
    expect(res.exceededBatchLimit).toBe(false);
  });

  it('caps validEmails at 20 recipients per call and flags exceededBatchLimit', () => {
    const raw = Array.from({ length: 24 }, (_, idx) => `user${idx + 1}@klinik.id`).join(', ');
    const res = parseEmailBatchInput(raw);

    expect(res.validEmails).toHaveLength(20);
    expect(res.exceededBatchLimit).toBe(true);
  });
});

describe('appendEmailTokensToChips', () => {
  it('creates unique email chips and preserves invalid flags without exceeding batch limit', () => {
    const first = appendEmailTokensToChips([], ['A@Klinik.ID', 'bad-token', 'a@klinik.id']);
    expect(first.chips).toEqual([
      { email: 'a@klinik.id', valid: true },
      { email: 'bad-token', valid: false },
    ]);
    expect(first.exceededBatchLimit).toBe(false);
  });
});
