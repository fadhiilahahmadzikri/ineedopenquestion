import type { BinaryLexicon } from '../../lib/classify-binary';
import type { BinaryQuestion, SupportedInterviewLocale } from '../../model/schema';
import { enUsLexicon } from './en-US';
import { idIdLexicon } from './id-ID';

export function getDefaultLexicon(locale: SupportedInterviewLocale): BinaryLexicon {
  return locale === 'en-US' ? enUsLexicon : idIdLexicon;
}

export function getQuestionLexicon(
  locale: SupportedInterviewLocale,
  question: BinaryQuestion,
): BinaryLexicon {
  const base = getDefaultLexicon(locale);
  return {
    positive: [...base.positive, ...(question.positive.keywords ?? [])],
    negative: [...base.negative, ...(question.negative.keywords ?? [])],
    negators: base.negators,
  };
}
