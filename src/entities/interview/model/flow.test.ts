import { describe, expect, it } from 'vitest';
import patientJourneyJson from '../../../../interviews/patient-journey.json';
import { collectUpcomingQuestionIds, deriveFlow, isQuestionSkepticismActive, offPathAnswerIds } from './flow';
import { computeProgress, shortestRemaining, summarizeSessionBranchProgress } from './progress';
import type { InterviewDefinition } from './schema';

const def = patientJourneyJson as InterviewDefinition;

describe('deriveFlow & progress engine', () => {
  it('routes positive and negative branches and preserves shared downstream nodes on branch flip', () => {
    const beforeAnswers = [
      { questionId: 'p1', polarity: null },
      { questionId: 'p2', polarity: null },
      { questionId: 'p3', polarity: null },
      { questionId: 'p4', polarity: null },
      { questionId: 'p5', polarity: 'positive' as const },
      { questionId: 'p6', polarity: null },
      { questionId: 'p9', polarity: null },
    ];

    const flowBefore = deriveFlow(def, beforeAnswers);
    expect(flowBefore.path).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p9', 'p10']);
    expect(flowBefore.currentId).toBe('p10');
    expect(flowBefore.complete).toBe(false);

    // Flip p5 from positive -> negative
    const flippedAnswers = beforeAnswers.map((a) =>
      a.questionId === 'p5' ? { ...a, polarity: 'negative' as const } : a,
    );
    const flowAfter = deriveFlow(def, flippedAnswers);
    expect(flowAfter.currentId).toBe('p7');
    expect(offPathAnswerIds(def, flippedAnswers)).toEqual(['p6', 'p9']);
  });

  it('routes p20 positive via connector (B) straight to p24 skipping p22 and p23', () => {
    const pathToP24 = [
      { questionId: 'p1', polarity: null },
      { questionId: 'p2', polarity: null },
      { questionId: 'p3', polarity: null },
      { questionId: 'p4', polarity: null },
      { questionId: 'p5', polarity: 'positive' as const },
      { questionId: 'p6', polarity: null },
      { questionId: 'p9', polarity: null },
      { questionId: 'p10', polarity: null },
      { questionId: 'p11', polarity: null },
      { questionId: 'p12', polarity: null },
      { questionId: 'p13', polarity: 'positive' as const },
      { questionId: 'p16', polarity: null },
      { questionId: 'p17', polarity: null },
      { questionId: 'p18', polarity: null },
      { questionId: 'p19', polarity: null },
      { questionId: 'p20', polarity: 'positive' as const },
      { questionId: 'p21', polarity: null },
    ];

    const flow = deriveFlow(def, pathToP24);
    expect(flow.currentId).toBe('p24');
    expect(flow.path).not.toContain('p22');
    expect(flow.path).not.toContain('p23');
  });

  it('computes shortestRemaining and non-zero progress', () => {
    expect(shortestRemaining(def, 'thanks')).toBe(0);
    expect(shortestRemaining(def, 'p26')).toBe(1);
    const progress = computeProgress(def, [{ questionId: 'p1', polarity: null }]);
    expect(progress.questionNumber).toBe(2);
    expect(progress.percent).toBeGreaterThan(0);
    expect(progress.percent).toBeLessThan(100);
  });

  it('summarizes completed branching path length separately from full bank question count (18 / 18 vs 27 bank)', () => {
    const completed18Branch = [
      { questionId: 'p1', polarity: null },
      { questionId: 'p2', polarity: null },
      { questionId: 'p3', polarity: null },
      { questionId: 'p4', polarity: null },
      { questionId: 'p5', polarity: 'negative' as const },
      { questionId: 'p7', polarity: null },
      { questionId: 'p8', polarity: null },
      { questionId: 'p9', polarity: null },
      { questionId: 'p10', polarity: null },
      { questionId: 'p11', polarity: null },
      { questionId: 'p12', polarity: null },
      { questionId: 'p13', polarity: 'negative' as const },
      { questionId: 'p14', polarity: null },
      { questionId: 'p14_enggan', polarity: 'negative' as const },
      { questionId: 'p23', polarity: null },
      { questionId: 'p24', polarity: null },
      { questionId: 'p25', polarity: null },
      { questionId: 'p26', polarity: null },
    ];

    expect(summarizeSessionBranchProgress(def, completed18Branch, 'completed')).toEqual({
      answeredCount: 18,
      branchQuestionCount: 18,
      totalBankQuestions: 27,
      isBranchCompleted: true,
    });
  });

  it('skips disabled questions transparently in deriveFlow and remaining progress', () => {
    const withDisabled: InterviewDefinition = {
      ...def,
      questions: def.questions.map((q) =>
        q.id === 'p2' || q.id === 'p3' ? { ...q, disabled: true } : q,
      ),
    };

    const flow = deriveFlow(withDisabled, [{ questionId: 'p1', polarity: null }]);
    expect(flow.currentId).toBe('p4');
    expect(flow.path).toEqual(['p1', 'p4']);
    expect(flow.path).not.toContain('p2');
    expect(flow.path).not.toContain('p3');

    const withDisabledStart: InterviewDefinition = {
      ...def,
      questions: def.questions.map((q) => (q.id === 'p1' ? { ...q, disabled: true } : q)),
    };
    const startFlow = deriveFlow(withDisabledStart, []);
    expect(startFlow.currentId).toBe('p2');

    expect(shortestRemaining(withDisabled, 'p1')).toBeLessThan(shortestRemaining(def, 'p1'));
  });

  it('evaluates skepticism activation across global, per_question, off modes, Q1, and binary questions', () => {
    const qOpenDefault = { type: 'open' as const };
    const qOpenEnabled = { type: 'open' as const, skepticismEnabled: true };
    const qBinary = { type: 'binary' as const };

    expect(
      isQuestionSkepticismActive(
        { settings: { ...def.settings, review: { ...def.settings.review, skepticismMode: 'global' } } },
        qOpenDefault,
        0,
      ),
    ).toBe(false);
    expect(
      isQuestionSkepticismActive(
        { settings: { ...def.settings, review: { ...def.settings.review, skepticismMode: 'global' } } },
        qOpenDefault,
        1,
      ),
    ).toBe(true);
    expect(
      isQuestionSkepticismActive(
        { settings: { ...def.settings, review: { ...def.settings.review, skepticismMode: 'global' } } },
        qBinary,
        2,
      ),
    ).toBe(false);
    expect(
      isQuestionSkepticismActive(
        { settings: { ...def.settings, review: { ...def.settings.review, skepticismMode: 'per_question' } } },
        qOpenDefault,
        2,
      ),
    ).toBe(false);
    expect(
      isQuestionSkepticismActive(
        { settings: { ...def.settings, review: { ...def.settings.review, skepticismMode: 'per_question' } } },
        qOpenEnabled,
        2,
      ),
    ).toBe(true);
    expect(
      isQuestionSkepticismActive(
        { settings: { ...def.settings, review: { ...def.settings.review, skepticismMode: 'off' } } },
        qOpenEnabled,
        2,
      ),
    ).toBe(false);
  });

  it('collects upcoming reachable question IDs in BFS order while skipping disabled and cyclic nodes', () => {
    expect(collectUpcomingQuestionIds(def, '__opening__', 3, true)).toEqual(['p1', 'p2', 'p3']);
    expect(collectUpcomingQuestionIds(def, 'p5', 3, false)).toEqual(['p6', 'p7', 'p9']);

    const withDisabledP6AndCycle: InterviewDefinition = {
      ...def,
      questions: def.questions.map((q) => {
        if (q.id === 'p6') return { ...q, disabled: true };
        if (q.id === 'p9' && q.type === 'open') return { ...q, next: 'p5' };
        return q;
      }),
    };
    const upcoming = collectUpcomingQuestionIds(withDisabledP6AndCycle, 'p5', 4, false);
    expect(upcoming).toEqual(['p9', 'p7', 'p8']);
    expect(upcoming).not.toContain('p5');
    expect(upcoming).not.toContain('p6');
  });
});
