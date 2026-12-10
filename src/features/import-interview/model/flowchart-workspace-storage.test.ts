import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyBuilderDraft } from './builder';
import {
  buildFlowchartStorageKey,
  computeDraftFingerprint,
  hydrateInitialFlowchartWorkspace,
  loadFlowchartWorkspaceFromStorage,
  markFlowchartStorageSynced,
  saveFlowchartWorkspaceToStorage,
} from './flowchart-workspace-storage';

describe('flowchart-workspace-storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('builds scoped keys and persists client layout + draft across refreshes when baseline matches', () => {
    const interviewId = 'int_123';
    expect(buildFlowchartStorageKey(interviewId)).toContain('int_123');
    expect(buildFlowchartStorageKey()).toContain('new');

    const initialDraft = createEmptyBuilderDraft();
    const baselineFingerprint = computeDraftFingerprint(initialDraft);
    const modifiedDraft = {
      ...initialDraft,
      title: 'Draft Belum Tersimpan',
    };

    saveFlowchartWorkspaceToStorage(interviewId, {
      orientation: 'vertical',
      arrowStyle: 'curved',
      edgePattern: 'solid',
      animatedEdges: false,
      positions: { q1: { x: 140, y: 260 } },
      baselineFingerprint,
      draft: modifiedDraft,
    });

    const hydrated = hydrateInitialFlowchartWorkspace({
      interviewId,
      initialDraft,
    });

    expect(hydrated.orientation).toBe('vertical');
    expect(hydrated.arrowStyle).toBe('curved');
    expect(hydrated.edgePattern).toBe('solid');
    expect(hydrated.animatedEdges).toBe(false);
    expect(hydrated.positions).toEqual({ q1: { x: 140, y: 260 } });
    expect(hydrated.draft.title).toBe('Draft Belum Tersimpan');
  });

  it('retains saved layout preferences while ignoring stale cached draft when server DB changed', () => {
    const interviewId = 'int_456';
    const olderServerDraft = createEmptyBuilderDraft();
    const cachedDraft = { ...olderServerDraft, title: 'Cache Lama' };

    saveFlowchartWorkspaceToStorage(interviewId, {
      orientation: 'horizontal',
      arrowStyle: 'straight',
      animatedEdges: true,
      positions: { q1: { x: 320, y: 110 } },
      baselineFingerprint: computeDraftFingerprint(olderServerDraft),
      draft: cachedDraft,
    });

    const newerServerDraft = { ...olderServerDraft, title: 'Judul Terbaru Server' };
    const hydrated = hydrateInitialFlowchartWorkspace({
      interviewId,
      initialDraft: newerServerDraft,
    });

    expect(hydrated.draft.title).toBe('Judul Terbaru Server');
    expect(hydrated.arrowStyle).toBe('straight');
    expect(hydrated.positions).toEqual({ q1: { x: 320, y: 110 } });
  });

  it('clears unsaved draft copy on markFlowchartStorageSynced and tolerates corrupt storage JSON', () => {
    const interviewId = 'int_789';
    const draft = createEmptyBuilderDraft();
    draft.flowchartOrientation = 'vertical';
    draft.flowchartArrowStyle = 'curved';
    draft.flowchartEdgePattern = 'solid';
    draft.flowchartAnimateEdges = false;
    draft.flowchartHighlightWidth = 5;
    draft.flowchartPositions = { q1: { x: 50, y: 80 } };

    saveFlowchartWorkspaceToStorage(interviewId, {
      orientation: 'vertical',
      arrowStyle: 'curved',
      edgePattern: 'solid',
      animatedEdges: false,
      highlightWidth: 5,
      positions: { q1: { x: 50, y: 80 } },
      baselineFingerprint: computeDraftFingerprint(draft),
      draft: { ...draft, title: 'Diedit' },
    });

    markFlowchartStorageSynced(interviewId, draft);
    const loaded = loadFlowchartWorkspaceFromStorage(interviewId);
    expect(loaded?.draft).toBeUndefined();
    expect(loaded?.orientation).toBe('vertical');
    expect(loaded?.edgePattern).toBe('solid');
    expect(loaded?.animatedEdges).toBe(false);
    expect(loaded?.highlightWidth).toBe(5);
    expect(loaded?.positions).toEqual({ q1: { x: 50, y: 80 } });

    window.localStorage.setItem(buildFlowchartStorageKey('corrupt'), '{bad json');
    expect(loadFlowchartWorkspaceFromStorage('corrupt')).toBeNull();
  });
});
