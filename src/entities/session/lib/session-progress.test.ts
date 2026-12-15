import { describe, expect, it } from 'vitest';
import type { InterviewDefinition } from '@/entities/interview/@x/session';
import patientJourneyJson from '../../../../interviews/patient-journey.json';
import { extractRespondentInitials, resolveSessionQuestionPosition } from './session-progress';

const patientJourneyDef = patientJourneyJson as InterviewDefinition;

describe('extractRespondentInitials', () => {
  it('extracts single initial from a single-word name', () => {
    expect(extractRespondentInitials('Rizal')).toBe('R');
  });

  it('extracts up to two uppercase initials from multi-word names', () => {
    expect(extractRespondentInitials('budi santoso')).toBe('BS');
    expect(extractRespondentInitials('Rizal Ahmad Pratama')).toBe('RA');
  });

  it('returns null for null, blank, or punctuation-only names', () => {
    expect(extractRespondentInitials(null)).toBeNull();
    expect(extractRespondentInitials(undefined)).toBeNull();
    expect(extractRespondentInitials('   ')).toBeNull();
    expect(extractRespondentInitials('---')).toBeNull();
  });
});

describe('resolveSessionQuestionPosition', () => {
  it('returns completed with null question number for completed sessions', () => {
    expect(
      resolveSessionQuestionPosition({
        status: 'completed',
        definition: patientJourneyDef,
        activeAnswers: [{ questionId: 'p1', polarity: null }],
      }),
    ).toEqual({
      currentQuestionStage: 'completed',
      currentQuestionNumber: null,
      currentQuestionId: null,
      currentQuestionPrompt: null,
    });
  });

  it('returns Pertanyaan 1 when no answers have been recorded yet', () => {
    const pos = resolveSessionQuestionPosition({
      status: 'in_progress',
      definition: patientJourneyDef,
      activeAnswers: [],
    });

    const firstNonEnd = patientJourneyDef.questions.find((q) => q.type !== 'end');
    expect(pos.currentQuestionStage).toBe('question');
    expect(pos.currentQuestionNumber).toBe(1);
    expect(pos.currentQuestionId).toBe('p1');
    expect(pos.currentQuestionPrompt).toBe(firstNonEnd?.prompt);
  });

  it('uses canonical 1-based Flowchart numbering even across binary branches', () => {
    // Flip p5 -> negative routes to p7, preserving p7 canonical definition ordinal #7.
    const pos = resolveSessionQuestionPosition({
      status: 'abandoned',
      definition: patientJourneyDef,
      activeAnswers: [
        { questionId: 'p1', polarity: null },
        { questionId: 'p2', polarity: null },
        { questionId: 'p3', polarity: null },
        { questionId: 'p4', polarity: null },
        { questionId: 'p5', polarity: 'negative' },
      ],
    });

    const p7Ordinal =
      patientJourneyDef.questions
        .filter((q) => q.type !== 'end')
        .findIndex((q) => q.id === 'p7') + 1;

    expect(pos.currentQuestionStage).toBe('question');
    expect(pos.currentQuestionId).toBe('p7');
    expect(pos.currentQuestionNumber).toBe(p7Ordinal);
  });

  it('returns review stage when all branch questions are answered on non-completed sessions', () => {
    const linearDef: InterviewDefinition = {
      ...patientJourneyDef,
      start: 'q1',
      questions: [
        {
          id: 'q1',
          type: 'open',
          prompt: 'Ceritakan pengalaman Anda',
          next: 'end',
          maxAnswerSeconds: 60,
        },
        {
          id: 'end',
          type: 'end',
          title: 'Selesai',
          message: 'Terima kasih atas partisipasi Anda',
        },
      ],
    };

    expect(
      resolveSessionQuestionPosition({
        status: 'in_progress',
        definition: linearDef,
        activeAnswers: [{ questionId: 'q1', polarity: null }],
      }),
    ).toEqual({
      currentQuestionStage: 'review',
      currentQuestionNumber: null,
      currentQuestionId: null,
      currentQuestionPrompt: null,
    });
  });
});
