import type { BinaryLexicon } from '../../lib/classify-binary';

export const idIdLexicon: BinaryLexicon = {
  positive: [
    'ya',
    'iya',
    'yap',
    'betul',
    'benar',
    'tentu',
    'boleh',
    'sudah',
    'ada',
    'oke',
    'setuju',
  ],
  negative: [
    'tidak',
    'tak',
    'nggak',
    'enggak',
    'gak',
    'ga',
    'bukan',
    'belum',
    'tidak ada',
  ],
  negators: ['tidak', 'tak', 'nggak', 'enggak', 'gak', 'ga', 'bukan', 'belum'],
};
