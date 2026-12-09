import { DEFAULT_ESTIMATED_SECONDS_PER_QUESTION } from '@/shared/config';
import { advanceDisabledQuestion, deriveFlow, type ActiveAnswer } from './flow';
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

    if (question.disabled) {
      const next = advanceDisabledQuestion(question);
      if (!visited.has(next)) {
        visited.add(next);
        queue.push({ id: next, depth: current.depth });
      }
      continue;
    }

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

export interface SessionBranchSummary {
  answeredCount: number;
  branchQuestionCount: number;
  totalBankQuestions: number;
  isBranchCompleted: boolean;
}

export function summarizeSessionBranchProgress(
  def: InterviewDefinition,
  activeAnswers: ActiveAnswer[],
  status: string,
): SessionBranchSummary {
  const totalBankQuestions = def.questions.filter((q) => q.type !== 'end' && !q.disabled).length;
  const byId = new Map(def.questions.map((q) => [q.id, q] as const));
  let flowComplete = false;
  let pathQuestionCount = totalBankQuestions;

  try {
    const flow = deriveFlow(def, activeAnswers);
    flowComplete = flow.complete;
    pathQuestionCount = flow.path.filter((id) => byId.get(id)?.type !== 'end').length;
  } catch {
    pathQuestionCount = totalBankQuestions;
  }

  const answeredCount = new Set(activeAnswers.map((a) => a.questionId)).size;

  return {
    answeredCount,
    branchQuestionCount: flowComplete ? pathQuestionCount : totalBankQuestions,
    totalBankQuestions,
    isBranchCompleted: status === 'completed' || flowComplete,
  };
}

export function estimateInterviewMinutes(
  def: InterviewDefinition,
  secondsPerQuestion: number = DEFAULT_ESTIMATED_SECONDS_PER_QUESTION,
): number {
  const byId = new Map(def.questions.map((q) => [q.id, q] as const));
  let shortest = Number.POSITIVE_INFINITY;
  let longest = 0;

  function dfs(id: string, depth: number, trail: Set<string>) {
    if (trail.has(id)) return;
    const question = byId.get(id);
    if (!question) return;
    if (question.type === 'end') {
      shortest = Math.min(shortest, depth);
      longest = Math.max(longest, depth);
      return;
    }

    const nextTrail = new Set(trail);
    nextTrail.add(id);
    if (question.disabled) {
      dfs(advanceDisabledQuestion(question), depth, nextTrail);
      return;
    }
    if (question.type === 'open') {
      dfs(question.next, depth + 1, nextTrail);
    } else {
      dfs(question.positive.next, depth + 1, nextTrail);
      dfs(question.negative.next, depth + 1, nextTrail);
    }
  }

  dfs(def.start, 0, new Set());
  const avgQuestions = Number.isFinite(shortest)
    ? (shortest + Math.max(shortest, longest)) / 2
    : Math.max(1, def.questions.filter((q) => q.type !== 'end' && !q.disabled).length);

  return Math.max(1, Math.ceil((avgQuestions * secondsPerQuestion) / 60));
}
