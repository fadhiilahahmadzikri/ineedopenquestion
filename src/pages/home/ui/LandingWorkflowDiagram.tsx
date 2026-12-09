'use client';

import { useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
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
  tone: 'neutral' | 'active';
  detailLabel?: string;
}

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
  const isActiveTone = data.tone === 'active';

  return (
    <div className="min-w-[205px] max-w-[235px] rounded-xl bg-surface-tray p-1 ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)]">
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2 !border-border !bg-muted-foreground"
      />
      <div className="flex flex-col gap-2 rounded-[10px] bg-card px-3 py-2.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <SkeuomorphicShelter size="sm" tone={isActiveTone ? 'success' : 'neutral'}>
              {renderNodeIcon(data.iconKey)}
            </SkeuomorphicShelter>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{data.stepTitle}</p>
              <p className="truncate text-[11px] text-muted-foreground">{data.stepSubtitle}</p>
            </div>
          </div>
          <span
            aria-hidden="true"
            className={
              isActiveTone
                ? 'size-2.5 shrink-0 rounded-full bg-emerald-400'
                : 'size-2 shrink-0 rounded-full bg-muted-foreground/45'
            }
          />
        </div>
        {data.detailLabel ? (
          <div className="rounded-lg bg-surface-tray px-2.5 py-1.5 text-[11px] text-muted-foreground">
            {data.detailLabel}
          </div>
        ) : null}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!size-2 !border-border !bg-muted-foreground"
      />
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
    position: { x: 24, y: 112 },
    data: {
      stepTitle: 'Buka Tautan',
      stepSubtitle: 'Langsung dari browser',
      iconKey: 'link',
      tone: 'active',
      detailLabel: 'Tanpa perlu buat akun',
    },
  },
  {
    id: 'consent-notice',
    type: 'workflowStep',
    position: { x: 292, y: 112 },
    data: {
      stepTitle: 'Baca & Setujui',
      stepSubtitle: 'Pemberitahuan izin suara',
      iconKey: 'shield',
      tone: 'active',
    },
  },
  {
    id: 'voice-answer',
    type: 'workflowStep',
    position: { x: 556, y: 42 },
    data: {
      stepTitle: 'Jawab Lewat Suara',
      stepSubtitle: 'Cerita senyamannya',
      iconKey: 'mic',
      tone: 'active',
    },
  },
  {
    id: 'saved-cleanly',
    type: 'workflowStep',
    position: { x: 822, y: 42 },
    data: {
      stepTitle: 'Rekaman Tersimpan',
      stepSubtitle: 'Siap didengar pembuat',
      iconKey: 'saved',
      tone: 'active',
    },
  },
  {
    id: 'summary-ready',
    type: 'workflowStep',
    position: { x: 556, y: 194 },
    data: {
      stepTitle: 'Ringkasan Rapi',
      stepSubtitle: 'Catatan jawaban otomatis',
      iconKey: 'archive',
      tone: 'neutral',
    },
  },
];

const WORKFLOW_EDGES: Edge[] = [
  {
    id: 'e-link-consent',
    source: 'open-link',
    target: 'consent-notice',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#10b981', strokeWidth: 2 },
  },
  {
    id: 'e-consent-voice',
    source: 'consent-notice',
    target: 'voice-answer',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#10b981', strokeWidth: 2 },
  },
  {
    id: 'e-voice-saved',
    source: 'voice-answer',
    target: 'saved-cleanly',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#10b981', strokeWidth: 2 },
  },
  {
    id: 'e-consent-summary',
    source: 'consent-notice',
    target: 'summary-ready',
    type: 'smoothstep',
    style: { stroke: 'oklch(0.55 0.015 258 / 55%)', strokeWidth: 1.5, strokeDasharray: '5 5' },
  },
];

export function LandingWorkflowDiagram() {
  const nodes = useMemo(() => WORKFLOW_NODES, []);
  const edges = useMemo(() => WORKFLOW_EDGES, []);

  return (
    <div
      className="oq-workflow-flow relative h-[320px] w-full overflow-hidden rounded-2xl bg-[#070a12] ring-1 ring-border/80 shadow-[var(--shadow-clerk-tray)] sm:h-[360px]"
      aria-label="Diagram alur wawancara suara"
    >
      <div aria-hidden="true" className="oq-flow-animated-dots pointer-events-none absolute inset-0" />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        zoomOnScroll={false}
        panOnScroll={false}
        preventScrolling={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.1} color="transparent" />
        <Controls position="bottom-left" showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
