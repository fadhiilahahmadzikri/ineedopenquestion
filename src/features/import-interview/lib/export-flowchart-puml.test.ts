import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from '../model/builder';
import { buildFlowchartPlantUmlString } from './export-flowchart-puml';

describe('export-flowchart-puml', () => {
  it('generates valid visual PlantUML with left-to-right orientation, <<choice>> diamonds, colors, and safe quotes', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Alur "Pasien" <IGD>';
    draft.startId = 'p1_cek';
    draft.flowchartOrientation = 'horizontal';
    draft.flowchartEdgeColors = {
      start: '#64748b',
      next: '#38bdf8',
      positiveNext: '#10b981',
      negativeNext: '#f43f5e',
    };
    draft.questions = [
      {
        id: 'p1_cek',
        type: 'binary',
        prompt: 'Apakah kondisi pasien "darurat"?',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Ya: Segera',
        positiveNext: 'p2_cerita',
        negativeLabel: 'Tidak',
        negativeNext: END_NODE_ID,
        nodeColor: '#0ea5e9',
      },
      {
        id: 'p2_cerita',
        type: 'open',
        prompt: 'Ceritakan keluhan utama pasien secara singkat',
        helper: '',
        promptAudioUrl: '',
        optional: true,
        maxAnswerSeconds: 90,
        next: END_NODE_ID,
      },
      {
        id: 'p3_lepas',
        type: 'open',
        prompt: 'Pertanyaan belum tersambung',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: '',
      },
    ];

    const puml = buildFlowchartPlantUmlString(draft, {
      orientation: 'horizontal',
      edgePattern: 'dashed',
    });

    expect(puml.startsWith('@startuml')).toBe(true);
    expect(puml.trim().endsWith('@enduml')).toBe(true);
    expect(puml).toContain('left to right direction');
    expect(puml).toContain('hide empty description');
    // Quotes replaced typographically instead of invalid backslash escapes
    expect(puml).not.toContain('\\"');
    expect(puml).toContain('state p1_cek_choice <<choice>>');
    expect(puml).toContain('p1_cek -[#38bdf8,dashed]-> p1_cek_choice');
    expect(puml).toContain('p1_cek_choice -[#10b981,dashed]-> p2_cerita : Ya - Segera');
    expect(puml).toContain('p1_cek_choice -[#f43f5e,dashed]-> [*] : Tidak');
    // Unconnected orphan node renders cleanly without dangling edge syntax
    expect(puml).toContain('Belum terhubung');
    expect(puml).not.toContain('p3_lepas -[#38bdf8,dashed]-> \n');
  });

  it('handles vertical orientation, solid arrows, and empty drafts safely', () => {
    const emptyDraft = createEmptyBuilderDraft();
    emptyDraft.questions = [];
    const emptyPuml = buildFlowchartPlantUmlString(emptyDraft, {
      orientation: 'vertical',
      edgePattern: 'solid',
    });

    expect(emptyPuml).not.toContain('left to right direction');
    expect(emptyPuml).toContain('Belum ada pertanyaan pada alur ini.');
    expect(emptyPuml).toContain('@enduml');
  });
});
