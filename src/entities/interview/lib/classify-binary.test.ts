import { describe, expect, it } from 'vitest';
import { getDefaultLexicon } from '../config/lexicons';
import { classifyBinary } from './classify-binary';

const idLexWithPernah = {
  ...getDefaultLexicon('id-ID'),
  positive: [...getDefaultLexicon('id-ID').positive, 'pernah', 'sudah pernah'],
  negative: [...getDefaultLexicon('id-ID').negative, 'belum pernah', 'tidak pernah'],
};

const enLex = getDefaultLexicon('en-US');

describe('classifyBinary (Paradigm §5 acceptance suite)', () => {
  it('classifies Indonesian positive answers', () => {
    expect(classifyBinary('pernah', idLexWithPernah)).toMatchObject({
      kind: 'match',
      polarity: 'positive',
    });
    expect(classifyBinary('iya, saya pernah cari di Google', idLexWithPernah)).toMatchObject({
      kind: 'match',
      polarity: 'positive',
    });
  });

  it('classifies Indonesian negative answers including negator merge', () => {
    expect(classifyBinary('belum pernah', idLexWithPernah)).toMatchObject({
      kind: 'match',
      polarity: 'negative',
    });
    expect(classifyBinary('tidak pernah sama sekali', idLexWithPernah)).toMatchObject({
      kind: 'match',
      polarity: 'negative',
    });
    // Negator merge even when question only supplies positive keyword "datang"
    const onlyPosKeyword = {
      ...getDefaultLexicon('id-ID'),
      positive: [...getDefaultLexicon('id-ID').positive, 'datang'],
    };
    expect(classifyBinary('belum datang', onlyPosKeyword)).toMatchObject({
      kind: 'match',
      polarity: 'negative',
    });
  });

  it('returns ambiguous on conflict or empty noise without guessing', () => {
    expect(classifyBinary('pernah tapi tidak yakin', idLexWithPernah)).toEqual({
      kind: 'ambiguous',
      reason: 'conflict',
    });
    expect(classifyBinary('', idLexWithPernah)).toEqual({
      kind: 'ambiguous',
      reason: 'no_match',
    });
    expect(classifyBinary('... ???', idLexWithPernah)).toEqual({
      kind: 'ambiguous',
      reason: 'no_match',
    });
  });

  it('classifies English positive and negative answers', () => {
    expect(classifyBinary('yes I have', enLex)).toMatchObject({
      kind: 'match',
      polarity: 'positive',
    });
    expect(classifyBinary('I have not', enLex)).toMatchObject({
      kind: 'match',
      polarity: 'negative',
    });
  });
});
