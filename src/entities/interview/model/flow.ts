import type { InterviewDefinition, Question } from './schema';

export type Polarity = 'positive' | 'negative';

export interface ActiveAnswer {
  questionId: string;
  polarity: Polarity | null;
}

export interface FlowState {
  path: string[];
  currentId: string;
  complete: boolean;
}

export function nextId(question: Question, answer: ActiveAnswer): string {
  switch (question.type) {
    case 'open':
      return question.next;
    case 'binary':
      if (!answer.polarity) {
        throw new Error(`Binary answer without polarity for question "${question.id}".`);
      }
      return question[answer.polarity].next;
    case 'end':
      throw new Error(`End node "${question.id}" has no next question.`);
  }
}

export function deriveFlow(def: InterviewDefinition, answers: ActiveAnswer[]): FlowState {
  const byId = new Map(def.questions.map((q) => [q.id, q] as const));
  const answered = new Map(answers.map((a) => [a.questionId, a] as const));
  const path: string[] = [];
  let cursor = def.start;

  for (let guard = 0; guard <= def.questions.length; guard++) {
    const question = byId.get(cursor);
    if (!question) {
      throw new Error(`Unknown question "${cursor}".`);
    }
    path.push(cursor);
    if (question.type === 'end') {
      return { path, currentId: cursor, complete: true };
    }
    const answer = answered.get(cursor);
    if (!answer) {
      return { path, currentId: cursor, complete: false };
    }
    cursor = nextId(question, answer);
  }

  throw new Error('Cycle detected while deriving interview flow.');
}

/** Active answers that fall off the new path after an edit (to supersede as `branch_changed`). */
export function offPathAnswerIds(def: InterviewDefinition, answers: ActiveAnswer[]): string[] {
  const onPath = new Set(deriveFlow(def, answers).path);
  return answers.filter((a) => !onPath.has(a.questionId)).map((a) => a.questionId);
}
