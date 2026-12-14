import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import { detectInterviewImportFormat } from './import-code-format';
import { parsePumlStrict } from './puml-parser';
import { buildPumlAiPromptEn, draftToPuml } from './puml-serializer';

describe('puml-codec & format detection', () => {
  it('detects JSON vs PUML inputs by extension or leading grammar token', () => {
    expect(detectInterviewImportFormat('{"schemaVersion": 1}')).toBe('json');
    expect(detectInterviewImportFormat('[{"id":"p1"}]')).toBe('json');
    expect(detectInterviewImportFormat('@startuml\n[*] --> p1\n@enduml')).toBe('puml');
    expect(detectInterviewImportFormat('any text', 'wawancara.puml')).toBe('puml');
    expect(detectInterviewImportFormat('any text', 'wawancara.plantuml')).toBe('puml');
  });

  it('round-trips complex drafts with escaped characters, binary branches, metadata, and non-default startId', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Survei Layanan "Klinik"';
    draft.startId = 'p2_cabang';
    draft.questions = [
      {
        id: 'p1_cadangan',
        type: 'open',
        prompt: 'Pertanyaan "awal"\nmulti baris',
        helper: 'Jawab | langkah A --> B',
        promptAudioUrl: 'https://drive.google.com/file/d/abc/view',
        disabled: true,
        optional: true,
        maxAnswerSeconds: 120,
        next: END_NODE_ID,
      },
      {
        id: 'p2_cabang',
        type: 'binary',
        prompt: 'Sudah pernah berobat ke sini?',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Sudah',
        positiveNext: 'p1_cadangan',
        negativeLabel: 'Belum',
        negativeNext: END_NODE_ID,
      },
    ];

    const puml = draftToPuml(draft);
    expect(puml).not.toContain('skinparam');
    expect(puml).toContain('[*] --> p2_cabang');

    const parsed = parsePumlStrict(puml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.value.title).toBe('Survei Layanan "Klinik"');
    expect(parsed.value.startId).toBe('p2_cabang');
    expect(parsed.value.questions).toEqual([
      {
        id: 'p1_cadangan',
        type: 'open',
        prompt: 'Pertanyaan "awal"\nmulti baris',
        helper: 'Jawab | langkah A --> B',
        disabled: true,
        optional: true,
        maxAnswerSeconds: 120,
        next: END_NODE_ID,
      },
      {
        id: 'p2_cabang',
        type: 'binary',
        prompt: 'Sudah pernah berobat ke sini?',
        helper: '',
        disabled: false,
        positiveLabel: 'Sudah',
        positiveNext: 'p1_cadangan',
        negativeLabel: 'Belum',
        negativeNext: END_NODE_ID,
      },
    ]);
  });

  it('strictly rejects markdown fences, legacy activity syntax, wrong branch arity, and invalid attributes', () => {
    const legacyActivity = `
@startuml
start
partition "Bagian 1" {
  :P1. Nama;
  if () then (YA)
    :P2. Usia;
  endif
}
stop
@enduml`;

    const legacyRes = parsePumlStrict(legacyActivity);
    expect(legacyRes.ok).toBe(false);
    if (!legacyRes.ok) {
      expect(legacyRes.error.some((e) => e.gate === 'envelope')).toBe(true);
    }

    const badConstraints = `\`\`\`plantuml
@startuml
[*] --> p1
state "Pertanyaan pilihan?" as p1 <<binary>>
p1 : max=90s | optional=true
p1 --> [*] : Satu jalur saja
@enduml
\`\`\``;
    const badRes = parsePumlStrict(badConstraints);
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      const joined = badRes.error.map((e) => e.message).join('\n');
      expect(joined).toContain('Markdown');
      expect(joined).toContain('optional/max');
      expect(joined).toContain('tepat 2 cabang keluar berlabel');
    }

    const labeledOpen = `@startuml
[*] --> p1
state "Tanya suara" as p1 <<open>>
p1 --> [*] : Tidak perlu label
@enduml`;
    const openLabelRes = parsePumlStrict(labeledOpen);
    expect(openLabelRes.ok).toBe(false);
    if (!openLabelRes.ok) {
      expect(openLabelRes.error[0]?.message).toContain('tidak memakai label cabang');
    }
  });

  it('builds an English AI prompt containing platform bounds, immutable ID list, and live PUML', () => {
    const draft = createEmptyBuilderDraft();
    const prompt = buildPumlAiPromptEn(draft);

    expect(prompt).toContain('FOLLOW EVERY rule below'.replace('FOLLOW', 'Follow'));
    expect(prompt).toContain('Existing IDs in the current draft: p1, p2');
    expect(prompt).toContain('Keep existing question <id>s unchanged');
    expect(prompt).toContain('@startuml');
    expect(prompt).toContain('@enduml');
    expect(prompt).toContain('media=<https_url>');
  });

  it('round-trips promptMedia Drive links and landscape rotation attributes cleanly through PUML', () => {
    const draft = createEmptyBuilderDraft();
    draft.questions[0]!.promptMedia = {
      url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
      kind: 'embed',
      orientation: 'portrait',
      autoRotate: false,
      autoPlayAfterAudio: false,
    };

    const puml = draftToPuml(draft);
    expect(puml).toContain('media=https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view');
    expect(puml).toContain('mediaKind=embed');
    expect(puml).toContain('mediaOrient=portrait');
    expect(puml).toContain('mediaRotate=false');
    expect(puml).toContain('mediaAutoPlay=false');

    const parsed = parsePumlStrict(puml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.questions[0]?.promptMedia).toEqual({
      url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
      kind: 'embed',
      orientation: 'portrait',
      autoRotate: false,
      autoPlayAfterAudio: false,
    });
  });
});
