import type { BuilderQuestion } from './builder';

export type QuestionFilterKind = 'all' | 'active' | 'disabled' | 'open' | 'binary';

export const QUESTION_FILTER_OPTIONS: ReadonlyArray<{
  value: QuestionFilterKind;
  label: string;
}> = [
  { value: 'all', label: 'Semua pertanyaan' },
  { value: 'active', label: 'Aktif saja' },
  { value: 'disabled', label: 'Nonaktif saja' },
  { value: 'open', label: 'Membutuhkan suara' },
  { value: 'binary', label: 'Membutuhkan pilihan' },
];

export function matchesQuestionFilter(
  question: BuilderQuestion,
  typeFilter: QuestionFilterKind,
): boolean {
  if (typeFilter === 'active') return !question.disabled;
  if (typeFilter === 'disabled') return Boolean(question.disabled);
  if (typeFilter === 'open' || typeFilter === 'binary') return question.type === typeFilter;
  return true;
}
