import { describe, expect, it } from 'vitest';
import { INTERVIEW_FIELD_LIMITS } from '@/entities/interview';
import { createEmptyBuilderDraft } from './builder';
import { interviewBuilderPipeline, interviewJsonImportPipeline } from './interview-form-pipeline';

describe('interview-form-pipeline', () => {
  it('permits 350-char descriptions and prompts without rejecting at the old 300-char ceiling', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Survei Kepuasan Pasien 2026';
    draft.slug = 'survei-kepuasan-pasien-2026';
    draft.description = 'a'.repeat(350);
    draft.questions[0]!.prompt = 'p'.repeat(420);

    const res = interviewBuilderPipeline.validate(draft);
    expect(res.ok).toBe(true);
  });

  it('rejects oversized inputs with clear Indonesian messages at exact field paths', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 't'.repeat(INTERVIEW_FIELD_LIMITS.TITLE_MAX + 5);
    draft.description = 'd'.repeat(INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX + 5);
    draft.slug = 'Invalid Slug!';
    draft.durationMode = 'manual';
    draft.manualMinutes = Number.NaN;
    draft.defaultMaxAnswerSeconds = 5;
    draft.questions[0]!.prompt = '';
    draft.questions[0]!.promptAudioUrl = 'http://localhost/audio.mp3';

    const res = interviewBuilderPipeline.validate(draft);
    expect(res.ok).toBe(false);
    expect(res.errors.title).toContain(`maksimal ${INTERVIEW_FIELD_LIMITS.TITLE_MAX}`);
    expect(res.errors.description).toContain(`maksimal ${INTERVIEW_FIELD_LIMITS.DESCRIPTION_MAX}`);
    expect(res.errors.slug).toContain('Slug');
    expect(res.errors.manualMinutes).toBe('Wajib diisi.');

    draft.manualMinutes = 999;
    const maxMinRes = interviewBuilderPipeline.validate(draft);
    expect(maxMinRes.errors.manualMinutes).toContain('Durasi maksimal');
    expect(res.errors.defaultMaxAnswerSeconds).toContain('minimal 10');
    expect(res.errors['questions.0.prompt']).toContain('wajib diisi');
    expect(res.errors['questions.0.promptAudioUrl']).toBeTruthy();
  });

  it('validates pasted JSON text cleanly in Indonesian', () => {
    const emptyRes = interviewJsonImportPipeline.validate({ jsonText: '   ' });
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.errors.jsonText).toContain('Tempel atau pilih');

    const badJsonRes = interviewJsonImportPipeline.validate({ jsonText: '{invalid' });
    expect(badJsonRes.ok).toBe(false);
    expect(badJsonRes.errors.jsonText).toContain('Format JSON belum valid');

    const badPumlRes = interviewJsonImportPipeline.validate({
      jsonText: '@startuml\nstate "No target" as p1 <<open>>\n@enduml',
    });
    expect(badPumlRes.ok).toBe(false);
    expect(badPumlRes.errors.jsonText).toBeTruthy();

    const goodPumlRes = interviewJsonImportPipeline.validate({
      jsonText: '@startuml\n[*] --> p1\nstate "Apa kabarmu?" as p1 <<open>>\np1 --> [*]\n@enduml',
    });
    expect(goodPumlRes.ok).toBe(true);
  });
});
