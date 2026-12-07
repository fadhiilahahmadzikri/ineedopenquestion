import { describe, expect, it } from 'vitest';
import { validateInterview } from '@/entities/interview';
import { buildFormatGuideMarkdown, buildStarterJsonTemplate } from './json-template';

describe('JSON interview template generator', () => {
  it('produces a valid domain-agnostic InterviewDefinition starter template', () => {
    const starter = buildStarterJsonTemplate();
    const res = validateInterview(starter);
    expect(res.ok).toBe(true);
    expect(starter.estimatedMinutes).toBeUndefined();
    expect(starter.questions.some((q) => q.type === 'binary')).toBe(true);
    expect(starter.questions.some((q) => q.type === 'end')).toBe(true);
  });

  it('produces markdown schema guide documenting promptAudioUrl without em dashes or keyword inference', () => {
    const markdown = buildFormatGuideMarkdown();
    expect(markdown).toContain('schemaVersion');
    expect(markdown).toContain('promptAudioUrl');
    expect(markdown).toContain('"type": "binary"');
    expect(markdown).toContain('"type": "end"');
    expect(markdown).not.toContain('positive.keywords');
    expect(markdown).not.toContain('—');
    expect(markdown).not.toMatch(/\bAI\b/);
  });
});
