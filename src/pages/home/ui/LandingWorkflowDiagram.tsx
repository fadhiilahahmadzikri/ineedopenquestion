'use client';

import {
  Controls,
  Handle,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type BuiltInEdge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import {
  CheckCircle2Icon,
  FolderCheckIcon,
  Link2Icon,
  MicIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

type WorkflowStepIconKey = 'link' | 'shield' | 'mic' | 'saved' | 'archive';

interface WorkflowStepNodeData extends Record<string, unknown> {
  stepTitle: string;
  stepSubtitle: string;
  iconKey: WorkflowStepIconKey;
  hasTarget?: boolean;
  hasSource?: boolean;
}

const FLOW_EDGE_STYLE = {
  stroke: '#3b82f6',
  strokeWidth: 2,
} as const;

const FLOW_PATH_OPTIONS = {
  borderRadius: 16,
} as const;

function renderNodeIcon(key: WorkflowStepIconKey) {
  switch (key) {
    case 'link':
      return <Link2Icon className="size-3.5" aria-hidden="true" />;
    case 'shield':
      return <ShieldCheckIcon className="size-3.5" aria-hidden="true" />;
    case 'mic':
      return <MicIcon className="size-3.5" aria-hidden="true" />;
    case 'saved':
      return <CheckCircle2Icon className="size-3.5" aria-hidden="true" />;
    case 'archive':
      return <FolderCheckIcon className="size-3.5" aria-hidden="true" />;
  }
}

function WorkflowStepNode({ data }: NodeProps<Node<WorkflowStepNodeData>>) {
  const showTarget = data.hasTarget !== false;
  const showSource = data.hasSource !== false;

  return (
    <div className="w-[224px] rounded-xl bg-surface-tray p-1 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] transition-shadow hover:ring-sky-400/35">
      {showTarget ? (
        <Handle
          type="target"
          position={Position.Left}
          className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
        />
      ) : null}
      <div className="flex min-h-[60px] items-center justify-between gap-2.5 rounded-[10px] bg-card px-3 py-2.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <SkeuomorphicShelter size="sm" tone="sky">
            {renderNodeIcon(data.iconKey)}
          </SkeuomorphicShelter>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">{data.stepTitle}</p>
            <p className="truncate text-[11px] text-muted-foreground">{data.stepSubtitle}</p>
          </div>
        </div>
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-sky-400" />
      </div>
      {showSource ? (
        <Handle
          type="source"
          position={Position.Right}
          className="!size-2.5 !border-2 !border-[#070a12] !bg-sky-400"
        />
      ) : null}
    </div>
  );
}

const NODE_TYPES = {
  workflowStep: WorkflowStepNode,
};

const WORKFLOW_NODES: Node<WorkflowStepNodeData>[] = [
  {
    id: 'open-link',
    type: 'workflowStep',
    position: { x: 0, y: 120 },
    data: {
      stepTitle: 'Buka Tautan',
      stepSubtitle: 'Langsung tanpa buat akun',
      iconKey: 'link',
      hasTarget: false,
      hasSource: true,
    },
  },
  {
    id: 'consent-notice',
    type: 'workflowStep',
    position: { x: 308, y: 120 },
    data: {
      stepTitle: 'Baca & Setujui',
      stepSubtitle: 'Pemberitahuan izin suara',
      iconKey: 'shield',
      hasTarget: true,
      hasSource: true,
    },
  },
  {
    id: 'voice-answer',
    type: 'workflowStep',
    position: { x: 616, y: 24 },
    data: {
      stepTitle: 'Jawab Lewat Suara',
      stepSubtitle: 'Cerita senyamannya',
      iconKey: 'mic',
      hasTarget: true,
      hasSource: true,
    },
  },
  {
    id: 'summary-ready',
    type: 'workflowStep',
    position: { x: 616, y: 216 },
    data: {
      stepTitle: 'Ringkasan Rapi',
      stepSubtitle: 'Catatan jawaban otomatis',
      iconKey: 'archive',
      hasTarget: true,
      hasSource: true,
    },
  },
  {
    id: 'saved-cleanly',
    type: 'workflowStep',
    position: { x: 924, y: 120 },
    data: {
      stepTitle: 'Rekaman Tersimpan',
      stepSubtitle: 'Siap didengar pembuat',
      iconKey: 'saved',
      hasTarget: true,
      hasSource: false,
    },
  },
];

const WORKFLOW_EDGES: BuiltInEdge[] = (
  [
    ['e-link-consent', 'open-link', 'consent-notice'],
    ['e-consent-voice', 'consent-notice', 'voice-answer'],
    ['e-consent-summary', 'consent-notice', 'summary-ready'],
    ['e-voice-saved', 'voice-answer', 'saved-cleanly'],
    ['e-summary-saved', 'summary-ready', 'saved-cleanly'],
  ] as const
).map(([id, source, target]) => ({
  id,
  source,
  target,
  type: 'smoothstep',
  pathOptions: FLOW_PATH_OPTIONS,
  animated: true,
  style: FLOW_EDGE_STYLE,
}));

export function LandingWorkflowDiagram() {
  const [nodes, , onNodesChange] = useNodesState(WORKFLOW_NODES);
  const [edges, , onEdgesChange] = useEdgesState(WORKFLOW_EDGES);

  return (
    <div
      className="oq-workflow-flow relative h-[320px] w-full overflow-hidden rounded-2xl bg-[#070a12] ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] sm:h-[360px]"
      aria-label="Diagram alur wawancara suara"
    >
      <div
        aria-hidden="true"
        className="oq-flow-animated-dots pointer-events-none absolute inset-0"
      />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.22}
        maxZoom={1.5}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        zoomOnScroll={false}
        panOnScroll={false}
        preventScrolling={false}
        proOptions={{ hideAttribution: true }}
      >
        <Controls position="bottom-left" showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
