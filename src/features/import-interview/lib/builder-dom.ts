import type { InterviewBuilderDraft } from '../model/builder';

export function isTypingFieldElement(node: EventTarget | Element | null): boolean {
  if (!(node instanceof Element)) return false;
  const tag = node.tagName.toLowerCase();
  if (tag === 'textarea') return true;
  if (tag === 'input') {
    const type = (node.getAttribute('type') ?? 'text').toLowerCase();
    return type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'submit';
  }
  return false;
}

export function scrollBuilderContainerToTop(): void {
  if (typeof document !== 'undefined') {
    const scroller = document.querySelector('[data-slot="page-scroller"]');
    if (scroller && typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

export function summarizeBuilderQuestionMetrics(
  questions: InterviewBuilderDraft['questions'],
  selectedIds: readonly string[],
) {
  const selectedSet = new Set(selectedIds);
  const selectedQuestions = questions.filter((q) => selectedSet.has(q.id));
  return {
    selectedSet,
    selectedQuestions,
    selectedActiveCount: selectedQuestions.filter((q) => !q.disabled).length,
    selectedInactiveCount: selectedQuestions.filter((q) => Boolean(q.disabled)).length,
    activeQuestionCount: questions.filter((q) => !q.disabled).length,
    questionsWithAudioCount: questions.filter((q) => q.promptAudioUrl.trim()).length,
    questionsWithMediaCount: questions.filter((q) => Boolean(q.promptMedia?.url?.trim())).length,
    questionsWithSrtCount: questions.filter(
      (q) => q.promptAudioUrl.trim() && q.promptAudioSrt?.trim(),
    ).length,
  };
}
