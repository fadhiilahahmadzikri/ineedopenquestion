import {
  FLOWCHART_ARROW_STYLES,
  FLOWCHART_EDGE_PATTERNS,
  FLOWCHART_ORIENTATIONS,
  type FlowchartArrowStyle,
  type FlowchartEdgePattern,
  type FlowchartNodePositions,
  type FlowchartOrientation,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import type {
  FlowchartCanvasChromeMode,
  FlowchartNodeViewMode,
} from '@/shared/hotkeys';
import type { InterviewBuilderDraft } from './builder';

export interface PersistedFlowchartWorkspaceState {
  version: 1;
  interviewKey: string;
  orientation: FlowchartOrientation;
  arrowStyle: FlowchartArrowStyle;
  edgePattern: FlowchartEdgePattern;
  animatedEdges: boolean;
  highlightWidth?: number;
  positions: FlowchartNodePositions;
  nodeViewMode?: FlowchartNodeViewMode;
  canvasChromeMode?: FlowchartCanvasChromeMode;
  minimapOpen?: boolean;
  baselineFingerprint?: string;
  draft?: InterviewBuilderDraft;
  updatedAt: number;
}

const VALID_ORIENTATIONS = new Set<string>(FLOWCHART_ORIENTATIONS);
const VALID_ARROW_STYLES = new Set<string>(FLOWCHART_ARROW_STYLES);
const VALID_EDGE_PATTERNS = new Set<string>(FLOWCHART_EDGE_PATTERNS);
const VALID_NODE_VIEW_MODES = new Set<string>(['standard', 'simple']);
const VALID_CANVAS_CHROME_MODES = new Set<string>(['full', 'clean']);

export function buildFlowchartStorageKey(interviewId?: string): string {
  const scope = interviewId?.trim() || 'new';
  return `${FLOWCHART_SIMULATION_CONFIG.WORKSPACE_STORAGE_KEY_PREFIX}${scope}`;
}

/**
 * Clamps and snaps an arbitrary edge highlight thickness into configured global bounds.
 */
export function normalizeFlowchartHighlightWidth(raw: unknown): number {
  const fallback = FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_DEFAULT_PX;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  const { HIGHLIGHT_WIDTH_MIN_PX, HIGHLIGHT_WIDTH_MAX_PX, HIGHLIGHT_WIDTH_STEP_PX } =
    FLOWCHART_SIMULATION_CONFIG;
  const clamped = Math.max(HIGHLIGHT_WIDTH_MIN_PX, Math.min(HIGHLIGHT_WIDTH_MAX_PX, raw));
  return Math.round(clamped / HIGHLIGHT_WIDTH_STEP_PX) * HIGHLIGHT_WIDTH_STEP_PX;
}

export function sanitizePositionsRecord(raw: unknown): FlowchartNodePositions {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cleaned: FlowchartNodePositions = {};
  for (const [id, point] of Object.entries(raw)) {
    const key = id.trim();
    if (!key || !point || typeof point !== 'object') continue;
    const x = (point as { x?: unknown }).x;
    const y = (point as { y?: unknown }).y;
    if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)) {
      cleaned[key] = {
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
      };
    }
  }
  return cleaned;
}

export function computeDraftFingerprint(draft: InterviewBuilderDraft): string {
  const compact = {
    slug: draft.slug,
    title: draft.title,
    startId: draft.startId,
    endId: draft.endId,
    endTitle: draft.endTitle,
    endMessage: draft.endMessage,
    endAudioUrl: draft.endAudioUrl,
    endAudioSrt: draft.endAudioSrt ?? '',
    endAudioCacheKey: draft.endAudioCacheKey ?? '',
    flowchartEdgeColors: draft.flowchartEdgeColors ?? null,
    flowchartHighlightWidth: draft.flowchartHighlightWidth ?? null,
    questions: draft.questions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      helper: q.helper,
      promptAudioUrl: q.promptAudioUrl,
      promptAudioSrt: q.promptAudioSrt ?? '',
      promptAudioCacheKey: q.promptAudioCacheKey ?? '',
      disabled: Boolean(q.disabled),
      nodeColor: q.nodeColor ?? null,
      nodeShape: q.nodeShape ?? null,
      promptMedia: q.promptMedia ?? null,
      ...(q.type === 'open'
        ? {
            next: q.next,
            optional: q.optional,
            skepticismEnabled: Boolean(q.skepticismEnabled),
            maxAnswerSeconds: q.maxAnswerSeconds,
          }
        : {
            positiveLabel: q.positiveLabel,
            positiveNext: q.positiveNext,
            negativeLabel: q.negativeLabel,
            negativeNext: q.negativeNext,
          }),
    })),
  };
  return JSON.stringify(compact);
}

function isValidDraftCandidate(raw: unknown): raw is InterviewBuilderDraft {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const candidate = raw as Partial<InterviewBuilderDraft>;
  return (
    typeof candidate.title === 'string' &&
    typeof candidate.slug === 'string' &&
    Array.isArray(candidate.questions) &&
    candidate.questions.length > 0 &&
    candidate.questions.every(
      (q) => q && typeof q.id === 'string' && (q.type === 'open' || q.type === 'binary'),
    )
  );
}

function canAccessStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadFlowchartWorkspaceFromStorage(
  interviewId?: string,
): PersistedFlowchartWorkspaceState | null {
  if (!canAccessStorage()) return null;
  try {
    const raw = window.localStorage.getItem(buildFlowchartStorageKey(interviewId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedFlowchartWorkspaceState>;
    if (!parsed || parsed.version !== 1) return null;

    const orientation: FlowchartOrientation =
      typeof parsed.orientation === 'string' && VALID_ORIENTATIONS.has(parsed.orientation)
        ? (parsed.orientation as FlowchartOrientation)
        : 'horizontal';
    const arrowStyle: FlowchartArrowStyle =
      typeof parsed.arrowStyle === 'string' && VALID_ARROW_STYLES.has(parsed.arrowStyle)
        ? (parsed.arrowStyle as FlowchartArrowStyle)
        : 'orthogonal';
    const edgePattern: FlowchartEdgePattern =
      typeof parsed.edgePattern === 'string' && VALID_EDGE_PATTERNS.has(parsed.edgePattern)
        ? (parsed.edgePattern as FlowchartEdgePattern)
        : 'dashed';
    const nodeViewMode: FlowchartNodeViewMode =
      typeof parsed.nodeViewMode === 'string' && VALID_NODE_VIEW_MODES.has(parsed.nodeViewMode)
        ? (parsed.nodeViewMode as FlowchartNodeViewMode)
        : 'standard';
    const canvasChromeMode: FlowchartCanvasChromeMode =
      typeof parsed.canvasChromeMode === 'string' &&
      VALID_CANVAS_CHROME_MODES.has(parsed.canvasChromeMode)
        ? (parsed.canvasChromeMode as FlowchartCanvasChromeMode)
        : 'full';
    const minimapOpen = typeof parsed.minimapOpen === 'boolean' ? parsed.minimapOpen : true;
    const highlightWidth = normalizeFlowchartHighlightWidth(parsed.highlightWidth);

    return {
      version: 1,
      interviewKey: typeof parsed.interviewKey === 'string' ? parsed.interviewKey : interviewId?.trim() || 'new',
      orientation,
      arrowStyle,
      edgePattern,
      animatedEdges: typeof parsed.animatedEdges === 'boolean' ? parsed.animatedEdges : true,
      highlightWidth,
      positions: sanitizePositionsRecord(parsed.positions),
      nodeViewMode,
      canvasChromeMode,
      minimapOpen,
      ...(typeof parsed.baselineFingerprint === 'string'
        ? { baselineFingerprint: parsed.baselineFingerprint }
        : {}),
      ...(isValidDraftCandidate(parsed.draft) ? { draft: parsed.draft } : {}),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveFlowchartWorkspaceToStorage(
  interviewId: string | undefined,
  payload: {
    orientation: FlowchartOrientation;
    arrowStyle: FlowchartArrowStyle;
    edgePattern?: FlowchartEdgePattern;
    animatedEdges: boolean;
    highlightWidth?: number;
    positions: FlowchartNodePositions;
    nodeViewMode?: FlowchartNodeViewMode;
    canvasChromeMode?: FlowchartCanvasChromeMode;
    minimapOpen?: boolean;
    baselineFingerprint?: string;
    draft?: InterviewBuilderDraft;
  },
): void {
  if (!canAccessStorage()) return;
  try {
    const key = buildFlowchartStorageKey(interviewId);
    const serialized: PersistedFlowchartWorkspaceState = {
      version: 1,
      interviewKey: interviewId?.trim() || 'new',
      orientation: payload.orientation,
      arrowStyle: payload.arrowStyle,
      edgePattern: payload.edgePattern ?? 'dashed',
      animatedEdges: payload.animatedEdges,
      highlightWidth: normalizeFlowchartHighlightWidth(payload.highlightWidth),
      positions: sanitizePositionsRecord(payload.positions),
      ...(payload.nodeViewMode ? { nodeViewMode: payload.nodeViewMode } : {}),
      ...(payload.canvasChromeMode ? { canvasChromeMode: payload.canvasChromeMode } : {}),
      ...(typeof payload.minimapOpen === 'boolean' ? { minimapOpen: payload.minimapOpen } : {}),
      ...(payload.baselineFingerprint ? { baselineFingerprint: payload.baselineFingerprint } : {}),
      ...(payload.draft ? { draft: payload.draft } : {}),
      updatedAt: Date.now(),
    };
    const encoded = JSON.stringify(serialized);
    if (encoded.length > FLOWCHART_SIMULATION_CONFIG.WORKSPACE_STORAGE_MAX_BYTES) {
      const compactFallback = JSON.stringify({
        ...serialized,
        draft: undefined,
      });
      if (compactFallback.length <= FLOWCHART_SIMULATION_CONFIG.WORKSPACE_STORAGE_MAX_BYTES) {
        window.localStorage.setItem(key, compactFallback);
      }
      return;
    }
    window.localStorage.setItem(key, encoded);
  } catch {
    // Ignore browser quota or private-mode storage restrictions cleanly.
  }
}

export function markFlowchartStorageSynced(
  interviewId: string | undefined,
  syncedDraft: InterviewBuilderDraft,
): void {
  const existing = loadFlowchartWorkspaceFromStorage(interviewId);
  if (
    !existing &&
    !syncedDraft.flowchartPositions &&
    !syncedDraft.flowchartOrientation &&
    !syncedDraft.flowchartArrowStyle &&
    !syncedDraft.flowchartEdgePattern &&
    syncedDraft.flowchartAnimateEdges === undefined &&
    syncedDraft.flowchartHighlightWidth === undefined
  ) {
    return;
  }
  saveFlowchartWorkspaceToStorage(interviewId, {
    orientation: syncedDraft.flowchartOrientation ?? existing?.orientation ?? 'horizontal',
    arrowStyle: syncedDraft.flowchartArrowStyle ?? existing?.arrowStyle ?? 'orthogonal',
    edgePattern: syncedDraft.flowchartEdgePattern ?? existing?.edgePattern ?? 'dashed',
    animatedEdges: syncedDraft.flowchartAnimateEdges ?? existing?.animatedEdges ?? true,
    highlightWidth: normalizeFlowchartHighlightWidth(
      syncedDraft.flowchartHighlightWidth ?? existing?.highlightWidth,
    ),
    positions: syncedDraft.flowchartPositions ?? existing?.positions ?? {},
    nodeViewMode: existing?.nodeViewMode ?? 'standard',
    canvasChromeMode: existing?.canvasChromeMode ?? 'full',
    minimapOpen: existing?.minimapOpen ?? true,
    baselineFingerprint: computeDraftFingerprint(syncedDraft),
  });
}

export function hydrateInitialFlowchartWorkspace(params: {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
}): {
  draft: InterviewBuilderDraft;
  positions: FlowchartNodePositions;
  orientation: FlowchartOrientation;
  arrowStyle: FlowchartArrowStyle;
  edgePattern: FlowchartEdgePattern;
  animatedEdges: boolean;
  highlightWidth: number;
  nodeViewMode: FlowchartNodeViewMode;
  canvasChromeMode: FlowchartCanvasChromeMode;
  minimapOpen: boolean;
  baselineFingerprint: string;
} {
  const { interviewId, initialDraft } = params;
  const baselineFingerprint = computeDraftFingerprint(initialDraft);
  const stored = loadFlowchartWorkspaceFromStorage(interviewId);

  const dbOrientation = initialDraft.flowchartOrientation ?? 'horizontal';
  const dbArrowStyle = initialDraft.flowchartArrowStyle ?? 'orthogonal';
  const dbEdgePattern = initialDraft.flowchartEdgePattern ?? 'dashed';
  const dbAnimateEdges = initialDraft.flowchartAnimateEdges ?? true;
  const dbHighlightWidth = normalizeFlowchartHighlightWidth(initialDraft.flowchartHighlightWidth);
  const dbPositions = sanitizePositionsRecord(initialDraft.flowchartPositions);

  if (!stored) {
    return {
      draft: initialDraft,
      positions: dbPositions,
      orientation: dbOrientation,
      arrowStyle: dbArrowStyle,
      edgePattern: dbEdgePattern,
      animatedEdges: dbAnimateEdges,
      highlightWidth: dbHighlightWidth,
      nodeViewMode: 'standard',
      canvasChromeMode: 'full',
      minimapOpen: true,
      baselineFingerprint,
    };
  }

  const shouldRestoreDraft =
    Boolean(stored.draft) &&
    stored.baselineFingerprint === baselineFingerprint &&
    computeDraftFingerprint(stored.draft!) !== baselineFingerprint;

  const resolvedDraft = shouldRestoreDraft ? stored.draft! : initialDraft;
  const resolvedPositions =
    Object.keys(stored.positions).length > 0 ? stored.positions : dbPositions;
  const resolvedHighlightWidth = normalizeFlowchartHighlightWidth(
    stored.highlightWidth ?? initialDraft.flowchartHighlightWidth,
  );

  return {
    draft: {
      ...resolvedDraft,
      flowchartOrientation: stored.orientation,
      flowchartArrowStyle: stored.arrowStyle,
      flowchartEdgePattern: stored.edgePattern,
      flowchartAnimateEdges: stored.animatedEdges,
      flowchartHighlightWidth: resolvedHighlightWidth,
      ...(Object.keys(resolvedPositions).length > 0
        ? { flowchartPositions: resolvedPositions }
        : {}),
    },
    positions: resolvedPositions,
    orientation: stored.orientation,
    arrowStyle: stored.arrowStyle,
    edgePattern: stored.edgePattern,
    animatedEdges: stored.animatedEdges,
    highlightWidth: resolvedHighlightWidth,
    nodeViewMode: stored.nodeViewMode ?? 'standard',
    canvasChromeMode: stored.canvasChromeMode ?? 'full',
    minimapOpen: stored.minimapOpen ?? true,
    baselineFingerprint,
  };
}
