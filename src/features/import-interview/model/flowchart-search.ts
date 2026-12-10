import type { BuilderQuestion, InterviewBuilderDraft } from './builder';
import type { FlowchartNode } from './interview-flowchart';

export interface FlowchartSearchResultItem {
  id: string;
  orderNumber: number;
  question: BuilderQuestion;
  promptText: string;
  typeLabel: 'Suara' | 'Pilihan';
  branchHint: string | null;
  unreachable: boolean;
  disabled: boolean;
  hasAudio: boolean;
}

/**
 * Indexes all questions in display order so the Mode Flowchart search Topper can filter,
 * highlight matching nodes, and jump smoothly to any target diagram.
 */
export function indexFlowchartQuestions(
  draft: InterviewBuilderDraft,
  targetNodes: readonly FlowchartNode[] = [],
): FlowchartSearchResultItem[] {
  const unreachableById = new Map<string, boolean>();
  for (const node of targetNodes) {
    if (node.type === 'question') {
      unreachableById.set(node.id, Boolean(node.data.unreachable));
    }
  }
  return draft.questions.map((question, idx) => ({
    id: question.id,
    orderNumber: idx + 1,
    question,
    promptText: question.prompt.trim() || '(Pertanyaan belum ditulis)',
    typeLabel: question.type === 'binary' ? 'Pilihan' : 'Suara',
    branchHint:
      question.type === 'binary'
        ? `${question.positiveLabel || 'Ya'} / ${question.negativeLabel || 'Tidak'}`
        : null,
    unreachable: unreachableById.get(question.id) ?? false,
    disabled: Boolean(question.disabled),
    hasAudio: Boolean(question.promptAudioUrl.trim()),
  }));
}

function scoreSearchItem(item: FlowchartSearchResultItem, normalizedQuery: string): number {
  const numericToken = normalizedQuery.replace(/^#/, '').trim();
  const orderStr = String(item.orderNumber);
  if (numericToken && orderStr === numericToken) return 100;

  const idLower = item.id.toLowerCase();
  const promptLower = item.promptText.toLowerCase();
  if (idLower === normalizedQuery) return 95;
  if (promptLower.startsWith(normalizedQuery)) return 80;
  if (numericToken && orderStr.startsWith(numericToken)) return 75;
  if (promptLower.includes(normalizedQuery)) return 60;
  if (idLower.includes(normalizedQuery)) return 50;
  if (item.question.helper.toLowerCase().includes(normalizedQuery)) return 40;
  if (item.branchHint?.toLowerCase().includes(normalizedQuery)) return 35;

  const typeLower = item.typeLabel.toLowerCase();
  if (typeLower.includes(normalizedQuery)) return 25;
  if (item.disabled && 'nonaktif'.includes(normalizedQuery)) return 20;
  if (item.unreachable && 'terputus'.includes(normalizedQuery)) return 20;
  return 0;
}

/**
 * Filters indexed flowchart questions by order number (`#5`), prompt, helper, ID, branch labels,
 * or status keywords and returns matches ordered by relevance then question sequence.
 */
export function filterFlowchartSearchResults(
  items: readonly FlowchartSearchResultItem[],
  query: string,
): FlowchartSearchResultItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...items];
  }

  return items
    .map((item) => ({ item, score: scoreSearchItem(item, normalized) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.item.orderNumber - b.item.orderNumber)
    .map((entry) => entry.item);
}
