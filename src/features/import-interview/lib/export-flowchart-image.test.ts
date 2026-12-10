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
    expect(svg).toContain('Start Flow');
    expect(svg).toContain('End Flow');
    expect(svg).toContain('Apakah Anda memakai BPJS');
    expect(svg).toContain('<path ');
    // Borderless pastel branch pills without stroke border
    expect(svg).toContain('rx="11" fill="#12392b"');
    expect(svg).toContain('rx="11" fill="#3b2d10"');
    expect(svg).not.toContain('rx="11" fill="#12392b" stroke=');
    // Custom nodeColor applied to node card instead of default blue/amber card
    expect(svg).not.toContain('fill="#131926" stroke="#ffffff"');

    // Custom flowchartEdgeColors produce matching arrow markers, path strokes, and harmonized branch pill fills
    draft.flowchartEdgeColors = {
      positiveNext: '#8b5cf6',
      negativeNext: '#f43f5e',
    };
    const customGraph = buildFlowchartGraph(draft);
    const customSvg = buildFlowchartSvgString(customGraph.nodes, customGraph.edges, {
      title: draft.title,
    });
    expect(customSvg).toContain('id="arrow-8b5cf6"');
    expect(customSvg).toContain('id="arrow-f43f5e"');
    expect(customSvg).toContain('stroke="#8b5cf6"');
    expect(customSvg).toContain('stroke="#f43f5e"');
    expect(customSvg).not.toContain('rx="11" fill="#12392b"');
  });

  it('supports vertical orientation and curved or straight arrow SVG connector paths', () => {
    const draft = createEmptyBuilderDraft();
    draft.flowchartOrientation = 'vertical';

    const curvedGraph = buildFlowchartGraph(draft, undefined, {
      orientation: 'vertical',
      arrowStyle: 'curved',
    });
    const curvedSvg = buildFlowchartSvgString(curvedGraph.nodes, curvedGraph.edges, {
      title: 'Vertikal Curved',
    });
    expect(curvedSvg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(curvedSvg).toContain('C');

    const straightGraph = buildFlowchartGraph(draft, undefined, {
      orientation: 'vertical',
      arrowStyle: 'straight',
    });
    const straightSvg = buildFlowchartSvgString(straightGraph.nodes, straightGraph.edges, {
      title: 'Vertikal Straight',
    });
    expect(straightSvg).toContain('<path d="M ');
    expect(straightSvg).not.toContain(' C ');
  });

  it('exports unwrapped full scientific prompt without order badge or Suara label in simple view mode', () => {
    const longPrompt =
      'Bagaimana evaluasi Bapak/Ibu terhadap alur pendaftaran layanan rawat jalan terpadu di puskesmas kecamatan sepanjang enam bulan terakhir?';
    const draft = createEmptyBuilderDraft();
    draft.startId = 'q_sci';
    draft.questions = [
      {
        id: 'q_sci',
        type: 'open',
        prompt: longPrompt,
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 120,
        next: END_NODE_ID,
      },
    ];

    const simpleGraph = buildFlowchartGraph(draft, undefined, { nodeViewMode: 'simple' });
    const simpleSvg = buildFlowchartSvgString(simpleGraph.nodes, simpleGraph.edges, {
      title: 'Versi Ilmiah',
    });

    expect(simpleSvg).toContain('Bagaimana evaluasi Bapak/Ibu');
    expect(simpleSvg).toContain('sepanjang enam bulan');
    expect(simpleSvg).toContain('terakhir?');
    expect(simpleSvg).not.toContain('Suara');
    expect(simpleSvg).not.toContain('>1</text>');
    expect(simpleSvg).not.toContain('…');
  });
});
