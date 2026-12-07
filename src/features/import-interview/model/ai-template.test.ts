import { describe, expect, it } from 'vitest';
import { validateInterview } from '@/entities/interview';
import { buildAiPromptTemplateMarkdown, buildStarterJsonTemplate } from './ai-template';

describe('AI interview template generator', () => {
  it('produces a valid domain-agnostic InterviewDefinition starter template', () => {
    const starter = buildStarterJsonTemplate();
    const res = validateInterview(starter);
    expect(res.ok).toBe(true);
    expect(starter.estimatedMinutes).toBeUndefined();
    expect(starter.questions.some((q) => q.type === 'binary')).toBe(true);
    expect(starter.questions.some((q) => q.type === 'end')).toBe(true);
  });

  it('produces markdown AI instructions containing key schema rules without em dashes', () => {
    const markdown = buildAiPromptTemplateMarkdown();
    expect(markdown).toContain('schemaVersion');
    expect(markdown).toContain('positive.keywords');
    expect(markdown).toContain('"type": "binary"');
    expect(markdown).toContain('"type": "end"');
    expect(markdown).not.toContain('—');
  });
});
