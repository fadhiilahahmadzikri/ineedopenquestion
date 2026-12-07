import { deriveFlow, type ActiveAnswer } from './flow';
import type { InterviewDefinition } from './schema';

export function shortestRemaining(def: InterviewDefinition, fromId: string): number {
  const byId = new Map(def.questions.map((q) => [q.id, q] as const));
  const visited = new Set<string>([fromId]);
  const queue: Array<{ id: string; depth: number }> = [{ id: fromId, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const question = byId.get(current.id);
    if (!question) return 0;
    if (question.type === 'end') return current.depth;

    const neighbors =
      question.type === 'open'
        ? [question.next]
        : [question.positive.next, question.negative.next];

    for (const next of neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push({ id: next, depth: current.depth + 1 });
      }
    }
  }

  return 0;
}

export interface ProgressSnapshot {
  questionNumber: number;
  answeredCount: number;
  remainingEstimate: number;
  percent: number;
}

export function computeProgress(
  def: InterviewDefinition,
  activeAnswers: ActiveAnswer[],
): ProgressSnapshot {
  const flow = deriveFlow(def, activeAnswers);
  if (flow.complete) {
    const total = Math.max(1, flow.path.length - 1);
    return {
      questionNumber: total,
      answeredCount: total,
      remainingEstimate: 0,
      percent: 100,
    };
  }

  const answeredOnPath = Math.max(0, flow.path.length - 1);
  const remaining = Math.max(1, shortestRemaining(def, flow.currentId));
  const totalEstimated = answeredOnPath + remaining;

  return {
    questionNumber: answeredOnPath + 1,
    answeredCount: answeredOnPath,
    remainingEstimate: remaining,
    percent: Math.min(99, Math.round((answeredOnPath / totalEstimated) * 100)),
  };
}
