import type {
  FlowchartArrowStyle,
  FlowchartEdgePattern,
  FlowchartNodePositions,
  FlowchartOrientation,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import {
  END_NODE_ID,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import {
  buildBuilderUnsavedChangesReport,
  type BuilderUnsavedChangeDetail,
  type BuilderUnsavedChangesReport,
} from './builder-unsaved-diff';
import { FLOWCHART_START_NODE_ID } from './flowchart-layout-engine';

export interface FlowchartWorkspaceSnapshot {
  draft: InterviewBuilderDraft;
  positions: FlowchartNodePositions;
  orientation: FlowchartOrientation;
  arrowStyle: FlowchartArrowStyle;
  edgePattern: FlowchartEdgePattern;
  animateEdges: boolean;
  highlightWidth: number;
}

export interface FlowchartHistoryActionMeta {
  actionLabel: string;
  kind: 'move' | 'layout' | 'edge' | 'question' | 'style' | 'workspace';
}

export interface FlowchartDiffResult {
  movedNodeIds: ReadonlySet<string>;
  addedNodeIds: ReadonlySet<string>;
  removedNodeIds: ReadonlySet<string>;
  modifiedQuestionIds: ReadonlySet<string>;
  modifiedEdgeIds: ReadonlySet<string>;
  highlightedNodeIds: ReadonlySet<string>;
  layoutChanged: boolean;
  orientationChanged: boolean;
  arrowStyleChanged: boolean;
  changeSummary: string[];
}

function getPositionDistance(
  a?: { x: number; y: number },
  b?: { x: number; y: number },
): number {
  if (!a && !b) return 0;
  if (!a || !b) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const WORKSPACE_MANAGED_DRAFT_KEYS = new Set([
  'flowchartOrientation',
  'flowchartArrowStyle',
  'flowchartEdgePattern',
  'flowchartAnimateEdges',
  'flowchartHighlightWidth',
  'flowchartPositions',
]);

function stripWorkspaceSnapshotManagedFields(draft: InterviewBuilderDraft): InterviewBuilderDraft {
  const rest = Object.fromEntries(
    Object.entries(draft).filter(([key]) => !WORKSPACE_MANAGED_DRAFT_KEYS.has(key)),
  ) as unknown as InterviewBuilderDraft;
  return {
    ...rest,
    questions: draft.questions.map((q) => {
      if (!('promptAudioCacheKey' in q) || q.promptAudioCacheKey === undefined) return q;
      return Object.fromEntries(
        Object.entries(q).filter(([key]) => key !== 'promptAudioCacheKey'),
      ) as unknown as BuilderQuestion;
    }),
  };
}

const ARROW_STYLE_LABELS: Record<FlowchartArrowStyle, string> = {
  orthogonal: 'Siku lurus',
  curved: 'Melengkung halus',
  straight: 'Garis lurus',
};

/**
 * Produces an itemized, human-friendly Indonesian change report comparing baseline
 * and active flowchart snapshots across questions, colors, branches, canvas style,
 * and node positions. Single source of truth for close confirmation badge + chevron.
 */
export function buildFlowchartUnsavedChangesReport(
  baseline: FlowchartWorkspaceSnapshot,
  current: FlowchartWorkspaceSnapshot,
): BuilderUnsavedChangesReport {
  const baseReport = buildBuilderUnsavedChangesReport({
    baselineDraft: stripWorkspaceSnapshotManagedFields(baseline.draft),
    currentDraft: stripWorkspaceSnapshotManagedFields(current.draft),
    baselineDestIds: [],
    currentDestIds: [],
  });

  const groups = baseReport.groups.map((group) => ({ ...group, items: [...group.items] }));
  const canvasDetails: BuilderUnsavedChangeDetail[] = [];
  const pushCanvas = (id: string, fieldLabel: string, changeSummary: string) => {
    canvasDetails.push({ id, fieldLabel, changeSummary, target: { kind: 'flowchart_studio' } });
  };

  if (baseline.orientation !== current.orientation) {
    pushCanvas(
      'flowchart:orientation',
      'Orientasi diagram',
      current.orientation === 'vertical'
        ? 'Diubah menjadi menurun (vertikal)'
        : 'Diubah menjadi mendatar (horizontal)',
    );
  }
  if (baseline.arrowStyle !== current.arrowStyle) {
    pushCanvas(
      'flowchart:arrowStyle',
      'Gaya panah alur',
      `Diubah menjadi ${ARROW_STYLE_LABELS[current.arrowStyle] ?? current.arrowStyle}`,
    );
  }
  if (baseline.edgePattern !== current.edgePattern) {
    pushCanvas(
      'flowchart:edgePattern',
      'Pola garis alur',
      current.edgePattern === 'solid'
        ? 'Diubah menjadi garis penuh (solid)'
        : 'Diubah menjadi garis putus-putus',
    );
  }
  if (baseline.animateEdges !== current.animateEdges) {
    pushCanvas(
      'flowchart:animateEdges',
      'Animasi aliran garis',
      current.animateEdges ? 'Animasi aliran diaktifkan' : 'Animasi aliran dimatikan',
    );
  }
  if (baseline.highlightWidth !== current.highlightWidth) {
    pushCanvas(
      'flowchart:highlightWidth',
      'Ketebalan sorotan simulasi',
      `Diubah dari ${baseline.highlightWidth} px menjadi ${current.highlightWidth} px`,
    );
  }

  const baseQuestionIds = new Set(baseline.draft.questions.map((q) => q.id));
  const currQuestionIds = new Set(current.draft.questions.map((q) => q.id));
  const currOrderById = new Map(current.draft.questions.map((q, idx) => [q.id, idx + 1] as const));
  const baseOrderById = new Map(baseline.draft.questions.map((q, idx) => [q.id, idx + 1] as const));
  const allPosIds = new Set([
    FLOWCHART_START_NODE_ID,
    END_NODE_ID,
    ...Object.keys(baseline.positions),
    ...Object.keys(current.positions),
  ]);

  for (const id of allPosIds) {
    const isAddedOrRemovedQuestion =
      (currQuestionIds.has(id) && !baseQuestionIds.has(id)) ||
      (baseQuestionIds.has(id) && !currQuestionIds.has(id));
    if (isAddedOrRemovedQuestion) continue;
    if (
      getPositionDistance(baseline.positions[id], current.positions[id]) >
      FLOWCHART_SIMULATION_CONFIG.POSITION_DIFF_THRESHOLD_PX
    ) {
      const nodeLabel =
        id === FLOWCHART_START_NODE_ID
          ? 'Posisi node Mulai'
          : id === END_NODE_ID
            ? 'Posisi node Selesai'
            : `Posisi Pertanyaan #${currOrderById.get(id) ?? baseOrderById.get(id) ?? id}`;
      pushCanvas(`flowchart:pos:${id}`, nodeLabel, 'Letak node di kanvas digeser');
    }
  }

  if (canvasDetails.length > 0) {
    const existingIdx = groups.findIndex((g) => g.id === 'section:flowchart');
    if (existingIdx >= 0) {
      const existing = groups[existingIdx]!;
      const merged = [...existing.items, ...canvasDetails];
      groups[existingIdx] = {
        ...existing,
        title: 'Pengaturan & Tampilan Kanvas',
        items: merged,
        changeCount: merged.length,
      };
    } else {
      groups.push({
        id: 'section:flowchart',
        title: 'Pengaturan & Tampilan Kanvas',
        changeCount: canvasDetails.length,
        items: canvasDetails,
      });
    }
  }

  const totalCount = groups.reduce((acc, group) => acc + group.changeCount, 0);
  return { totalCount, groups };
}

/**
 * Counts agnostic net differences between the baseline and active flowchart snapshots
 * across question fields, audio/SRT, routing, styling, layout options, and moved positions.
 */
export function countFlowchartUnsavedChanges(
  baseline: FlowchartWorkspaceSnapshot,
  current: FlowchartWorkspaceSnapshot,
): number {
  return buildFlowchartUnsavedChangesReport(baseline, current).totalCount;
}

/**
 * Computes structural, spatial, and routing differences between a previewed snapshot
 * and the current working snapshot for Git-style hover preview cognition.
 */
export function computeFlowchartSnapshotDiff(
  preview: FlowchartWorkspaceSnapshot,
  current: FlowchartWorkspaceSnapshot,
): FlowchartDiffResult {
  const movedNodeIds = new Set<string>();
  const addedNodeIds = new Set<string>();
  const removedNodeIds = new Set<string>();
  const modifiedQuestionIds = new Set<string>();
  const modifiedEdgeIds = new Set<string>();
  const highlightedNodeIds = new Set<string>();
  const changeSummary: string[] = [];

  const orientationChanged = preview.orientation !== current.orientation;
  const arrowStyleChanged = preview.arrowStyle !== current.arrowStyle;
  const edgePatternChanged = preview.edgePattern !== current.edgePattern;
  const animateEdgesChanged = preview.animateEdges !== current.animateEdges;
  const highlightWidthChanged = preview.highlightWidth !== current.highlightWidth;
  if (orientationChanged) {
    changeSummary.push(
      `Orientasi: ${preview.orientation === 'vertical' ? 'Vertikal' : 'Horizontal'}`,
    );
  }
  if (arrowStyleChanged) {
    changeSummary.push(`Gaya panah: ${preview.arrowStyle}`);
  }
  if (edgePatternChanged) {
    changeSummary.push(
      `Pola garis: ${preview.edgePattern === 'solid' ? 'Solid' : 'Putus-putus'}`,
    );
  }
  if (animateEdgesChanged) {
    changeSummary.push(`Animasi garis: ${preview.animateEdges ? 'Hidup' : 'Mati'}`);
  }
  if (highlightWidthChanged) {
    changeSummary.push(`Ketebalan highlight: ${preview.highlightWidth} px`);
  }

  const allNodeIds = new Set([
    FLOWCHART_START_NODE_ID,
    END_NODE_ID,
    ...Object.keys(preview.positions),
    ...Object.keys(current.positions),
  ]);
  for (const id of allNodeIds) {
    if (
      getPositionDistance(preview.positions[id], current.positions[id]) >
      FLOWCHART_SIMULATION_CONFIG.POSITION_DIFF_THRESHOLD_PX
    ) {
      movedNodeIds.add(id);
      highlightedNodeIds.add(id);
    }
  }

  const prevStartId = resolveDraftStartId(preview.draft);
  const currStartId = resolveDraftStartId(current.draft);
  if (prevStartId !== currStartId) {
    modifiedEdgeIds.add(`edge:${FLOWCHART_START_NODE_ID}:start`);
    highlightedNodeIds.add(FLOWCHART_START_NODE_ID);
    if (prevStartId) highlightedNodeIds.add(prevStartId);
    changeSummary.push('Titik mulai berubah');
  }

  const previewById = new Map(preview.draft.questions.map((q, idx) => [q.id, { q, idx }] as const));
  const currentById = new Map(current.draft.questions.map((q, idx) => [q.id, { q, idx }] as const));

  for (const [id, entry] of previewById.entries()) {
    const currEntry = currentById.get(id);
    if (!currEntry) {
      removedNodeIds.add(id);
      highlightedNodeIds.add(id);
      continue;
    }

    const prevQ = entry.q;
    const currQ = currEntry.q;
    const qContentChanged =
      prevQ.type !== currQ.type ||
      prevQ.prompt !== currQ.prompt ||
      prevQ.helper !== currQ.helper ||
      prevQ.promptAudioUrl !== currQ.promptAudioUrl ||
      (prevQ.promptAudioSrt ?? '') !== (currQ.promptAudioSrt ?? '') ||
      (prevQ.promptAudioCacheKey ?? '') !== (currQ.promptAudioCacheKey ?? '') ||
      Boolean(prevQ.disabled) !== Boolean(currQ.disabled) ||
      prevQ.nodeColor !== currQ.nodeColor ||
      prevQ.nodeShape !== currQ.nodeShape ||
      (prevQ.type === 'open' &&
        currQ.type === 'open' &&
        (prevQ.optional !== currQ.optional ||
          Boolean(prevQ.skepticismEnabled) !== Boolean(currQ.skepticismEnabled) ||
          prevQ.maxAnswerSeconds !== currQ.maxAnswerSeconds)) ||
      (prevQ.type === 'binary' &&
        currQ.type === 'binary' &&
        (prevQ.positiveLabel !== currQ.positiveLabel ||
          prevQ.negativeLabel !== currQ.negativeLabel)) ||
      entry.idx !== currEntry.idx;

    if (qContentChanged) {
      modifiedQuestionIds.add(id);
      highlightedNodeIds.add(id);
    }

    if (prevQ.type === 'open' && currQ.type === 'open') {
      if (prevQ.next !== currQ.next) {
        modifiedEdgeIds.add(`edge:${id}:next`);
        highlightedNodeIds.add(id);
        changeSummary.push(`Jalur #${entry.idx + 1} diubah`);
      }
    } else if (prevQ.type === 'binary' && currQ.type === 'binary') {
      if (
        prevQ.positiveNext !== currQ.positiveNext ||
        prevQ.positiveLabel !== currQ.positiveLabel
      ) {
        modifiedEdgeIds.add(`edge:${id}:positiveNext`);
        highlightedNodeIds.add(id);
        changeSummary.push(`Cabang #${entry.idx + 1} (${prevQ.positiveLabel}) diubah`);
      }
      if (
        prevQ.negativeNext !== currQ.negativeNext ||
        prevQ.negativeLabel !== currQ.negativeLabel
      ) {
        modifiedEdgeIds.add(`edge:${id}:negativeNext`);
        highlightedNodeIds.add(id);
        changeSummary.push(`Cabang #${entry.idx + 1} (${prevQ.negativeLabel}) diubah`);
      }
    } else if (prevQ.type !== currQ.type) {
      modifiedEdgeIds.add(`edge:${id}:next`);
      modifiedEdgeIds.add(`edge:${id}:positiveNext`);
      modifiedEdgeIds.add(`edge:${id}:negativeNext`);
      highlightedNodeIds.add(id);
    }
  }

  for (const id of currentById.keys()) {
    if (!previewById.has(id)) {
      addedNodeIds.add(id);
    }
  }

  if (movedNodeIds.size > 0 && changeSummary.length === 0) {
    changeSummary.push(`${movedNodeIds.size} posisi node bergeser`);
  }

  return {
    movedNodeIds,
    addedNodeIds,
    removedNodeIds,
    modifiedQuestionIds,
    modifiedEdgeIds,
    highlightedNodeIds,
    layoutChanged: movedNodeIds.size > 0 || orientationChanged,
    orientationChanged,
    arrowStyleChanged,
    changeSummary,
  };
}

/**
 * Computes root-to-end branch isolation sets (prefix from Mulai into branch source +
 * the chosen branch edge only + forward reachable suffix toward Selesai).
 */
export function computeBranchPathIsolation(
  draft: InterviewBuilderDraft,
  focusEdge: { source: string; sourceHandle?: string | null; target: string },
): {
  activeNodeIds: ReadonlySet<string>;
  activeEdgeIds: ReadonlySet<string>;
} {
  const byId = new Map(draft.questions.map((q) => [q.id, q] as const));
  const startId = resolveDraftStartId(draft);
  const activeNodeIds = new Set<string>();
  const activeEdgeIds = new Set<string>();

  const forwardAdj = new Map<string, Array<{ edgeId: string; target: string }>>();
  const reverseAdj = new Map<string, Array<{ edgeId: string; source: string }>>();

  const registerEdge = (source: string, edgeId: string, target: string) => {
    const out = forwardAdj.get(source) ?? [];
    out.push({ edgeId, target });
    forwardAdj.set(source, out);
    const inc = reverseAdj.get(target) ?? [];
    inc.push({ edgeId, source });
    reverseAdj.set(target, inc);
  };

  if (startId && (byId.has(startId) || startId === END_NODE_ID)) {
    registerEdge(FLOWCHART_START_NODE_ID, `edge:${FLOWCHART_START_NODE_ID}:start`, startId);
  }
  for (const q of draft.questions) {
    if (q.type === 'open') {
      if (q.next === END_NODE_ID || byId.has(q.next)) {
        registerEdge(q.id, `edge:${q.id}:next`, q.next);
      }
      continue;
    }
    if (q.positiveNext === END_NODE_ID || byId.has(q.positiveNext)) {
      registerEdge(q.id, `edge:${q.id}:positiveNext`, q.positiveNext);
    }
    if (q.negativeNext === END_NODE_ID || byId.has(q.negativeNext)) {
      registerEdge(q.id, `edge:${q.id}:negativeNext`, q.negativeNext);
    }
  }

  // Forward reachability from Mulai defines valid upstream vertices.
  const reachableFromStart = new Set<string>([FLOWCHART_START_NODE_ID]);
  const fQueue: string[] = [FLOWCHART_START_NODE_ID];
  while (fQueue.length > 0) {
    const cur = fQueue.shift()!;
    for (const next of forwardAdj.get(cur) ?? []) {
      if (!reachableFromStart.has(next.target)) {
        reachableFromStart.add(next.target);
        fQueue.push(next.target);
      }
    }
  }

  // Walk backwards from focusEdge.source through reachable ancestors back to Mulai.
  activeNodeIds.add(focusEdge.source);
  const revQueue: string[] = [focusEdge.source];
  const revVisited = new Set<string>([focusEdge.source]);
  while (revQueue.length > 0) {
    const cur = revQueue.shift()!;
    for (const inc of reverseAdj.get(cur) ?? []) {
      if (!reachableFromStart.has(inc.source)) continue;
      activeEdgeIds.add(inc.edgeId);
      activeNodeIds.add(inc.source);
      if (!revVisited.has(inc.source)) {
        revVisited.add(inc.source);
        revQueue.push(inc.source);
      }
    }
  }

  // Activate ONLY the focused outgoing branch from focusEdge.source.
  const focusEdgeId = focusEdge.sourceHandle
    ? `edge:${focusEdge.source}:${focusEdge.sourceHandle}`
    : '';
  if (focusEdgeId) {
    activeEdgeIds.add(focusEdgeId);
  }

  // Walk forward strictly starting from focusEdge.target so sibling branches stay isolated off.
  if (focusEdge.target) {
    activeNodeIds.add(focusEdge.target);
    const downQueue: string[] = [focusEdge.target];
    const downVisited = new Set<string>([focusEdge.target]);
    while (downQueue.length > 0) {
      const cur = downQueue.shift()!;
      for (const next of forwardAdj.get(cur) ?? []) {
        activeEdgeIds.add(next.edgeId);
        activeNodeIds.add(next.target);
        if (!downVisited.has(next.target)) {
          downVisited.add(next.target);
          downQueue.push(next.target);
        }
      }
    }
  }

  return { activeNodeIds, activeEdgeIds };
}
