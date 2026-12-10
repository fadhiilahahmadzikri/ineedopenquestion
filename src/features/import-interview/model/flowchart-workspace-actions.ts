import {
  CreateBlankWorkspaceUseCase,
  DetachFlowchartEdgeUseCase,
  PatchFlowchartQuestionUseCase,
  RearrangeFlowchartUseCase,
  RemoveFlowchartNodesBatchUseCase,
  RemoveFlowchartNodeUseCase,
  SetFlowchartStartNodeUseCase,
  SpawnOrphanNodeUseCase,
  SwapFlowchartQuestionsUseCase,
  UpdateVisualNodeUseCase,
  type CreateVisualNodeInput,
} from './flowchart-workspace.use-case';

export type { CreateVisualNodeInput };

export const createBlankWorkspaceUseCase = new CreateBlankWorkspaceUseCase();
export const rearrangeFlowchartUseCase = new RearrangeFlowchartUseCase();
export const spawnOrphanNodeUseCase = new SpawnOrphanNodeUseCase();
export const updateVisualNodeUseCase = new UpdateVisualNodeUseCase();
export const removeFlowchartNodeUseCase = new RemoveFlowchartNodeUseCase();
export const removeFlowchartNodesBatchUseCase = new RemoveFlowchartNodesBatchUseCase();
export const detachFlowchartEdgeUseCase = new DetachFlowchartEdgeUseCase();
export const setFlowchartStartNodeUseCase = new SetFlowchartStartNodeUseCase();
export const patchFlowchartQuestionUseCase = new PatchFlowchartQuestionUseCase();
export const swapFlowchartQuestionsUseCase = new SwapFlowchartQuestionsUseCase();
