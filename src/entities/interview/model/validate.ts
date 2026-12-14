import type { $ZodIssue } from 'zod/v4/core';
import { formatZodIssueId } from '@/shared/model';
import { err, ok, type Result } from '@/shared/lib/result';
import { validateQuestionAudioUrl } from '../lib/question-audio';
import { validateQuestionMediaUrl } from '../lib/question-media';
import { resolveActiveCursor } from './flow';
import { interviewSchema, type InterviewDefinition, type Question } from './schema';

export interface ValidationIssue {
  level: 'error' | 'warning';
  rule: string;
  path: string;
  questionId?: string;
  message: string;
  hint?: string;
}

function formatZodPath(path: PropertyKey[]): string {
  if (path.length === 0) return '$';
  return path.reduce<string>((acc, seg) => {
    if (typeof seg === 'number') return `${acc}[${seg}]`;
    const key = String(seg);
    return acc ? `${acc}.${key}` : key;
  }, '');
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i]![0] = i;
  for (let j = 0; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
    }
  }
  return dp[a.length]![b.length]!;
}

function closestIdHint(target: string, candidates: string[]): string | undefined {
  let best: string | undefined;
  let bestDist = Infinity;
  for (const id of candidates) {
    const d = levenshtein(target, id);
    if (d < bestDist && d <= 3) {
      bestDist = d;
      best = id;
    }
  }
  return best ? `Did you mean "${best}"?` : undefined;
}

function edgesOf(q: Question): Array<{ next: string; pathSuffix: string }> {
  if (q.type === 'open') return [{ next: q.next, pathSuffix: 'next' }];
  if (q.type === 'binary') {
    return [
      { next: q.positive.next, pathSuffix: 'positive.next' },
      { next: q.negative.next, pathSuffix: 'negative.next' },
    ];
  }
  return [];
}

export function validateInterview(
  rawJson: unknown,
): Result<{ definition: InterviewDefinition; warnings: ValidationIssue[] }, ValidationIssue[]> {
  const parsed = interviewSchema.safeParse(rawJson);
  if (!parsed.success) {
    const issues: ValidationIssue[] = parsed.error.issues.map((issue) => ({
      level: 'error',
      rule: 'V1',
      path: formatZodPath(issue.path),
      message: formatZodIssueId(issue as $ZodIssue),
    }));
    return err(issues);
  }

  const def = parsed.data;
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  // V2: unique question ids
  const indexById = new Map<string, number>();
  const byId = new Map<string, Question>();
  def.questions.forEach((q, idx) => {
    if (indexById.has(q.id)) {
      errors.push({
        level: 'error',
        rule: 'V2',
        path: `questions[${idx}].id`,
        questionId: q.id,
        message: `Duplicate question id "${q.id}".`,
      });
    } else {
      indexById.set(q.id, idx);
      byId.set(q.id, q);
    }
  });

  const allIds = [...byId.keys()];

  // V3: start and every next reference an existing id
  if (!byId.has(def.start)) {
    errors.push({
      level: 'error',
      rule: 'V3',
      path: 'start',
      questionId: def.start,
      message: `start "${def.start}" does not exist.`,
      hint: closestIdHint(def.start, allIds),
    });
  }

  def.questions.forEach((q, idx) => {
    for (const edge of edgesOf(q)) {
      if (!byId.has(edge.next)) {
        errors.push({
          level: 'error',
          rule: 'V3',
          path: `questions[${idx}].${edge.pathSuffix}`,
          questionId: q.id,
          message: `Target "${edge.next}" does not exist.`,
          hint: closestIdHint(edge.next, allIds),
        });
      }
    }

    if (q.promptAudioUrl) {
      const audioRes = validateQuestionAudioUrl(q.promptAudioUrl);
      if (!audioRes.ok) {
        errors.push({
          level: 'error',
          rule: 'V8',
          path: `questions[${idx}].promptAudioUrl`,
          questionId: q.id,
          message: audioRes.error.message,
        });
      }
    }

    if ('promptMedia' in q && q.promptMedia) {
      const mediaRes = validateQuestionMediaUrl(q.promptMedia.url);
      if (!mediaRes.ok) {
        errors.push({
          level: 'error',
          rule: 'V8',
          path: `questions[${idx}].promptMedia.url`,
          questionId: q.id,
          message: mediaRes.error.message,
        });
      }
      if (q.promptMedia.postMediaAudioUrl) {
        const postAudioRes = validateQuestionAudioUrl(q.promptMedia.postMediaAudioUrl);
        if (!postAudioRes.ok) {
          errors.push({
            level: 'error',
            rule: 'V8',
            path: `questions[${idx}].promptMedia.postMediaAudioUrl`,
            questionId: q.id,
            message: postAudioRes.error.message,
          });
        }
      }
    }

    // V7: binary warns if both choices lead to the exact same next target
    if (q.type === 'binary' && q.positive.next === q.negative.next) {
      warnings.push({
        level: 'warning',
        rule: 'V7',
        path: `questions[${idx}]`,
        questionId: q.id,
        message: `Choice question "${q.id}" branches both outcomes to "${q.positive.next}".`,
      });
    }
  });

  if (errors.length > 0) {
    return err(errors);
  }

  // V4: DAG check (no cycles)
  const color = new Map<string, 0 | 1 | 2>();
  for (const id of allIds) color.set(id, 0);

  const detectCycle = (id: string): boolean => {
    color.set(id, 1);
    const q = byId.get(id)!;
    for (const edge of edgesOf(q)) {
      const c = color.get(edge.next);
      if (c === 1) {
        errors.push({
          level: 'error',
          rule: 'V4',
          path: `questions[${indexById.get(id)!}]`,
          questionId: id,
          message: `Cycle detected from "${id}" to "${edge.next}".`,
        });
        return true;
      }
      if (c === 0 && detectCycle(edge.next)) {
        return true;
      }
    }
    color.set(id, 2);
    return false;
  };

  for (const id of allIds) {
    if (color.get(id) === 0) detectCycle(id);
  }

  // V5: every node reachable from start via BFS
  const reachable = new Set<string>();
  const queue: string[] = [def.start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (reachable.has(cur)) continue;
    reachable.add(cur);
    const q = byId.get(cur);
    if (!q) continue;
    for (const edge of edgesOf(q)) {
      if (!reachable.has(edge.next)) queue.push(edge.next);
    }
  }

  def.questions.forEach((q, idx) => {
    if (!reachable.has(q.id)) {
      errors.push({
        level: 'error',
        rule: 'V5',
        path: `questions[${idx}]`,
        questionId: q.id,
        message: `Question "${q.id}" is unreachable from start "${def.start}".`,
      });
    }
  });

  // V6: every path terminates at an end node
  const canTerminate = new Map<string, boolean>();
  const checkTerminates = (id: string, visiting: Set<string>): boolean => {
    if (canTerminate.has(id)) return canTerminate.get(id)!;
    if (visiting.has(id)) return false;
    visiting.add(id);
    const q = byId.get(id);
    if (!q) return false;
    if (q.type === 'end') {
      canTerminate.set(id, true);
      return true;
    }
    const edges = edgesOf(q);
    const okNode = edges.length > 0 && edges.every((e) => checkTerminates(e.next, visiting));
    canTerminate.set(id, okNode);
    visiting.delete(id);
    return okNode;
  };

  def.questions.forEach((q, idx) => {
    if (reachable.has(q.id) && !checkTerminates(q.id, new Set())) {
      errors.push({
        level: 'error',
        rule: 'V6',
        path: `questions[${idx}]`,
        questionId: q.id,
        message: `Question "${q.id}" has a path that does not terminate at an end node.`,
      });
    }
  });

  if (errors.length === 0) {
    const activeQuestions = def.questions.filter((q) => q.type !== 'end' && !q.disabled);
    if (activeQuestions.length === 0) {
      errors.push({
        level: 'error',
        rule: 'V9',
        path: 'questions',
        message: 'Minimal harus ada 1 pertanyaan aktif dalam wawancara.',
      });
    } else {
      const firstActive = byId.get(resolveActiveCursor(byId, def.start));
      if (!firstActive || firstActive.type === 'end') {
        errors.push({
          level: 'error',
          rule: 'V9',
          path: 'start',
          questionId: def.start,
          message:
            'Tidak ada pertanyaan aktif yang terjangkau karena jalur awal seluruhnya dinonaktifkan.',
        });
      }
    }
  }

  if (errors.length > 0) return err(errors);
  return ok({ definition: def, warnings });
}
