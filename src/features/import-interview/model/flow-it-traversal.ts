import { advanceDisabledQuestion, type Question } from '@/entities/interview';
import { builderDraftToDefinition, END_NODE_ID, type InterviewBuilderDraft } from './builder';

export function makeFlowEdgeKey(
  sourceId: string,
  sourceHandle: 'start' | 'next' | 'positiveNext' | 'negativeNext',
  targetId: string,
): string {
  return `${sourceId}->${sourceHandle}->${targetId}`;
}

/**
 * Resolves the next active flowchart node while skipping consecutive disabled questions
 * identically to production runtime progression.
 */
export function resolveNextFlowItTarget(
  rawTargetId: string,
  currentDraft: InterviewBuilderDraft,
): { resolvedId: string; skippedEdgeKeys: string[]; skippedNodeIds: string[] } {
  const def = builderDraftToDefinition(currentDraft);
  const byDomainId = new Map<string, Question>(def.questions.map((q) => [q.id, q] as const));
  const builderById = new Map(currentDraft.questions.map((q) => [q.id, q] as const));
  const resolvedEndId = currentDraft.endId || END_NODE_ID;

  const visited = new Set<string>();
  const skippedEdgeKeys: string[] = [];
  const skippedNodeIds: string[] = [];
  let cursor = rawTargetId;

  while (!visited.has(cursor)) {
    visited.add(cursor);
    if (cursor === resolvedEndId || cursor === END_NODE_ID) {
      return { resolvedId: resolvedEndId, skippedEdgeKeys, skippedNodeIds };
    }
    const bQuestion = builderById.get(cursor);
    const domainQuestion = byDomainId.get(cursor);
    if (!bQuestion || !domainQuestion) {
      return { resolvedId: cursor, skippedEdgeKeys, skippedNodeIds };
    }
    if (!bQuestion.disabled) {
      return { resolvedId: cursor, skippedEdgeKeys, skippedNodeIds };
    }
    skippedNodeIds.push(bQuestion.id);
    const skippedNext = advanceDisabledQuestion(domainQuestion);
    const handle: 'next' | 'negativeNext' =
      bQuestion.type === 'binary' ? 'negativeNext' : 'next';
    skippedEdgeKeys.push(makeFlowEdgeKey(bQuestion.id, handle, skippedNext));
    cursor = skippedNext;
  }

  return { resolvedId: cursor, skippedEdgeKeys, skippedNodeIds };
}
