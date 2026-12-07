import { describe, expect, it } from 'vitest';
import patientJourneyJson from '../../../../interviews/patient-journey.json';
import { validateInterview } from './validate';

function makeBaseInterview() {
  return {
    schemaVersion: 1,
    slug: 'test-interview',
    title: 'Test Interview',
    locale: 'id-ID',
    settings: {
      review: { perAnswerConfirm: true, finalReview: true },
      maxAnswerSeconds: 90,
      retentionDays: 365,
      consent: { version: 'v1', title: 'Consent', body: 'Audio is recorded.' },
    },
    start: 'q1',
    questions: [
      { id: 'q1', type: 'open', prompt: 'Question 1', next: 'done' },
      { id: 'done', type: 'end', title: 'Thanks', message: 'Saved.' },
    ],
  };
}

describe('validateInterview (V1-V10)', () => {
  it('validates interviews/patient-journey.json cleanly without errors', () => {
    const result = validateInterview(patientJourneyJson);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.definition.slug).toBe('patient-journey');
      expect(result.value.definition.questions.length).toBeGreaterThanOrEqual(27);
      expect(result.value.warnings).toHaveLength(0);
    }
  });

  it('V1: rejects unknown keys under strict schema', () => {
    const bad = { ...makeBaseInterview(), extraField: true };
    const result = validateInterview(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error[0]?.rule).toBe('V1');
    }
  });

  it('V2: rejects duplicate question ids', () => {
    const bad = makeBaseInterview();
    bad.questions.push({ id: 'q1', type: 'open', prompt: 'Dup', next: 'done' });
    const result = validateInterview(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.some((e) => e.rule === 'V2' && e.questionId === 'q1')).toBe(true);
    }
  });

  it('V3: rejects unknown target next id and includes typo hint', () => {
    const bad = makeBaseInterview();
    bad.questions[0] = { id: 'q1', type: 'open', prompt: 'Q1', next: 'don' };
    const result = validateInterview(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error[0]?.rule).toBe('V3');
      expect(result.error[0]?.hint).toContain('done');
    }
  });

  it('V4: rejects cycles in the question graph', () => {
    const bad = {
      ...makeBaseInterview(),
      questions: [
        { id: 'q1', type: 'open', prompt: 'Q1', next: 'q2' },
        { id: 'q2', type: 'open', prompt: 'Q2', next: 'q1' },
        { id: 'done', type: 'end', title: 'End', message: 'Bye' },
      ],
    };
    const result = validateInterview(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.some((e) => e.rule === 'V4')).toBe(true);
    }
  });

  it('V5: rejects unreachable nodes', () => {
    const bad = makeBaseInterview();
    bad.questions.push({ id: 'orphan', type: 'open', prompt: 'Orphan', next: 'done' });
    const result = validateInterview(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.some((e) => e.rule === 'V5' && e.questionId === 'orphan')).toBe(true);
    }
  });

  it('V7 & V8: warns on equal binary branches and rejects overlapping keywords', () => {
    const withSameNext = {
      ...makeBaseInterview(),
      questions: [
        {
          id: 'q1',
          type: 'binary',
          prompt: 'Yes or No?',
          positive: { label: 'Yes', keywords: ['same'], next: 'done' },
          negative: { label: 'No', keywords: ['other'], next: 'done' },
        },
        { id: 'done', type: 'end', title: 'End', message: 'Bye' },
      ],
    };
    const warnRes = validateInterview(withSameNext);
    expect(warnRes.ok).toBe(true);
    if (warnRes.ok) {
      expect(warnRes.value.warnings[0]?.rule).toBe('V7');
    }

    const withOverlap = {
      ...makeBaseInterview(),
      questions: [
        {
          id: 'q1',
          type: 'binary',
          prompt: 'Yes or No?',
          positive: { label: 'Yes', keywords: ['pernah'], next: 'done' },
          negative: { label: 'No', keywords: ['pernah'], next: 'done' },
        },
        { id: 'done', type: 'end', title: 'End', message: 'Bye' },
      ],
    };
    const errRes = validateInterview(withOverlap);
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.error.some((e) => e.rule === 'V8')).toBe(true);
    }
  });

  it('V10: rejects unsupported locale', () => {
    const bad = { ...makeBaseInterview(), locale: 'fr-FR' };
    const result = validateInterview(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error[0]?.rule).toBe('V1');
    }
  });
});
