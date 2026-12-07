import { describe, expect, it } from 'vitest';
import patientJourneyJson from '../../../../interviews/patient-journey.json';
import { estimateInterviewMinutes } from './progress';
import type { InterviewDefinition } from './schema';

const patientJourneyDef = patientJourneyJson as InterviewDefinition;

function makeLinearInterview(questionCount: number): InterviewDefinition {
  const questions: InterviewDefinition['questions'] = Array.from(
    { length: questionCount },
    (_, idx) => ({
      id: `q${idx + 1}`,
      type: 'open' as const,
      prompt: `Pertanyaan ke-${idx + 1}`,
      next: idx + 1 < questionCount ? `q${idx + 2}` : 'selesai',
    }),
  );
  questions.push({
    id: 'selesai',
    type: 'end',
    title: 'Selesai',
    message: 'Terima kasih.',
  });

  return {
    schemaVersion: 1,
    slug: 'linier-test',
    title: 'Wawancara Linier',
    locale: 'id-ID',
    settings: {
      review: { perAnswerConfirm: true, finalReview: true },
      maxAnswerSeconds: 90,
      retentionDays: 365,
      consent: {
        version: 'v1',
        title: 'Persetujuan',
        body: 'Setuju direkam.',
      },
    },
    start: 'q1',
    questions,
  };
}

describe('estimateInterviewMinutes', () => {
  it('computes dynamic duration dynamically from default 45s per question', () => {
    expect(estimateInterviewMinutes(makeLinearInterview(1))).toBe(1);
    expect(estimateInterviewMinutes(makeLinearInterview(2))).toBe(2);
    expect(estimateInterviewMinutes(makeLinearInterview(4))).toBe(3);
  });

  it('supports custom secondsPerQuestion override cleanly', () => {
    expect(estimateInterviewMinutes(makeLinearInterview(5), 60)).toBe(5);
  });

  it('calculates reasonable average branch estimate for branching graphs', () => {
    const minutes = estimateInterviewMinutes(patientJourneyDef);
    expect(minutes).toBeGreaterThanOrEqual(8);
    expect(minutes).toBeLessThanOrEqual(20);
  });
});
