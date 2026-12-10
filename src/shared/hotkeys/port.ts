export type FlowchartNodeViewMode = 'standard' | 'simple';
export type FlowchartCanvasChromeMode = 'full' | 'clean';
export type FlowchartViewPreset = 'standard' | 'simple' | 'clean';

export interface EditorSelection {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
}

export interface EditorApi {
  getSelection(): EditorSelection;
  hasSelection(): boolean;
  selectAll(): void;
  clearSelection(): void;
  copy(): void;
  cut(): void;
  paste(): void;
  duplicate(): void;
  canPaste(): boolean;
  deleteSelection(): void;
  nudgeSelection(dx: number, dy: number): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  zoomIn(): void;
  zoomOut(): void;
  zoomToFit(): void;
  zoomToActual(): void;
  setTool?(tool: 'select' | 'hand'): void;
  save?(): void;
  isCleanViewActive?(): boolean;
  toggleMinimap?(): void;
  toggleSimpleView?(): void;
  toggleCleanView?(): void;
  exitCleanView?(): void;
  openShortcuts?(): void;
  openSearch?(): void;
}
