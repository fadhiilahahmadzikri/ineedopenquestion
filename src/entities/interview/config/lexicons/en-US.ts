import type { BinaryLexicon } from '../../lib/classify-binary';

export const enUsLexicon: BinaryLexicon = {
  positive: [
    'yes',
    'yeah',
    'yep',
    'sure',
    'correct',
    'of course',
    'i do',
    'i have',
    'i did',
    'i am',
    'absolutely',
  ],
  negative: [
    'no',
    'nope',
    'nah',
    'never',
    'not',
    'i do not',
    "i don't",
    'i have not',
    "i haven't",
    'i did not',
    "i didn't",
    'not really',
  ],
  negators: ['no', 'not', 'never', "don't", "haven't", "didn't", "isn't"],
};
