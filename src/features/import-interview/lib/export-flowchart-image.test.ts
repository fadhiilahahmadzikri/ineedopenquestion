import { describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft, END_NODE_ID } from '../model/builder';
import { buildFlowchartGraph } from '../model/interview-flowchart';
import { buildFlowchartSvgString } from './export-flowchart-image';

describe('export-flowchart-image', () => {
  it('serializes a valid SVG containing subtle dot grid, edges, and XML-escaped labels', () => {
    const draft = createEmptyBuilderDraft();
    draft.title = 'Uji <Flow> & Arsip';
    draft.startId = 'q1';
    draft.questions = [
      {
        id: 'q1',
        type: 'binary',
        prompt: 'Apakah Anda memakai BPJS & JKN?',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Ya',
        positiveNext: END_NODE_ID,
        negativeLabel: 'Tidak',
        negativeNext: END_NODE_ID,
        nodeColor: '#e11d48',
      },
    ];

    const { nodes, edges } = buildFlowchartGraph(draft);
    const svg = buildFlowchartSvgString(nodes, edges, { title: draft.title });

    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('<title>Uji &lt;Flow&gt; &amp; Arsip</title>');
    expect(svg).toContain('rgba(165, 180, 212, 0.14)');
    expect(svg).toContain('Mulai');
    expect(svg).toContain('Selesai');
    expect(svg).toContain('Apakah Anda memakai BPJS');
    expect(svg).toContain('<path ');
    // Borderless pastel branch pills without stroke border
    expect(svg).toContain('rx="11" fill="#12392b"');
    expect(svg).toContain('rx="11" fill="#3b2d10"');
    expect(svg).not.toContain('rx="11" fill="#12392b" stroke=');
    // Custom nodeColor applied to node card instead of default blue/amber card
    expect(svg).not.toContain('fill="#131926" stroke="#ffffff"');
  });
});
