import {
  CreateBlankWorkspaceUseCase,
  DetachFlowchartEdgeUseCase,
  PatchFlowchartQuestionUseCase,
  RearrangeFlowchartUseCase,
  RemoveFlowchartNodeUseCase,
  SetFlowchartStartNodeUseCase,
  SpawnOrphanNodeUseCase,
  UpdateVisualNodeUseCase,
  type CreateVisualNodeInput,
} from './flowchart-workspace.use-case';

export type { CreateVisualNodeInput };

export const createBlankWorkspaceUseCase = new CreateBlankWorkspaceUseCase();
export const rearrangeFlowchartUseCase = new RearrangeFlowchartUseCase();
export const spawnOrphanNodeUseCase = new SpawnOrphanNodeUseCase();
export const updateVisualNodeUseCase = new UpdateVisualNodeUseCase();
export const removeFlowchartNodeUseCase = new RemoveFlowchartNodeUseCase();
export const detachFlowchartEdgeUseCase = new DetachFlowchartEdgeUseCase();
export const setFlowchartStartNodeUseCase = new SetFlowchartStartNodeUseCase();
export const patchFlowchartQuestionUseCase = new PatchFlowchartQuestionUseCase();
