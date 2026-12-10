import { Position, ReactFlowProvider } from '@xyflow/react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import { FlowchartCanvasContextMenu } from './FlowchartCanvasContextMenu';
import { FlowchartQuestionEdge } from './FlowchartEdge';
import { FLOWCHART_NODE_TYPES } from './FlowchartQuestionNode';

function renderEdgeSvg(props: {
  edgePattern: 'solid' | 'dashed';
  animateEdges: boolean;
}) {
  return render(
    <ReactFlowProvider>
      <svg>
        <FlowchartQuestionEdge
          id="edge:p1:next"
          source="p1"
          target="p2"
          sourceX={0}
          sourceY={40}
          targetX={220}
          targetY={40}
          sourcePosition={Position.Right}
          targetPosition={Position.Left}
          animated={props.animateEdges}
          data={{
            sourceHandleKind: 'next',
            strokeColor: '#38bdf8',
            orientation: 'horizontal',
            arrowStyle: 'orthogonal',
            edgePattern: props.edgePattern,
            animateEdges: props.animateEdges,
          }}
        />
      </svg>
    </ReactFlowProvider>,
  );
}

describe('FlowchartEdge rail patterns and animation + edge context menu', () => {
  it('renders shooting beam ONLY on Solid animated edges and single-layer marching dashes ONLY on Dashed animated edges', () => {
    const dashedAnimated = renderEdgeSvg({ edgePattern: 'dashed', animateEdges: true });
    expect(
      dashedAnimated.container.querySelector('.oq-edge-dash-animate'),
    ).not.toBeNull();
    expect(dashedAnimated.container.querySelector('.oq-edge-beam-glow')).toBeNull();
    expect(dashedAnimated.container.querySelector('.oq-edge-beam-core')).toBeNull();
    dashedAnimated.unmount();

    const dashedStatic = renderEdgeSvg({ edgePattern: 'dashed', animateEdges: false });
    expect(
      dashedStatic.container.querySelector('.oq-edge-pattern-dashed'),
    ).not.toBeNull();
    expect(
      dashedStatic.container.querySelector('.oq-edge-dash-animate'),
    ).toBeNull();
    expect(dashedStatic.container.querySelector('.oq-edge-beam-core')).toBeNull();
    dashedStatic.unmount();

    const solidAnimated = renderEdgeSvg({ edgePattern: 'solid', animateEdges: true });
    expect(
      solidAnimated.container.querySelector('.oq-edge-pattern-solid'),
    ).not.toBeNull();
    expect(solidAnimated.container.querySelector('.oq-edge-pattern-dashed')).toBeNull();
    expect(solidAnimated.container.querySelector('.oq-edge-dash-animate')).toBeNull();
    expect(solidAnimated.container.querySelector('.oq-edge-beam-glow')).not.toBeNull();
    const beamCore = solidAnimated.container.querySelector('.oq-edge-beam-core');
    expect(beamCore).not.toBeNull();
    expect(beamCore).toHaveAttribute('pathLength', '100');
    solidAnimated.unmount();

    const solidStatic = renderEdgeSvg({ edgePattern: 'solid', animateEdges: false });
    expect(
      solidStatic.container.querySelector('.oq-edge-pattern-solid'),
    ).not.toBeNull();
    expect(solidStatic.container.querySelector('.oq-edge-pattern-dashed')).toBeNull();
    expect(solidStatic.container.querySelector('.oq-edge-beam-glow')).toBeNull();
    expect(solidStatic.container.querySelector('.oq-edge-beam-core')).toBeNull();
  });

  it('triggers Hapus Jalur on edge right-click context menu without deleting adjacent nodes', async () => {
    const user = userEvent.setup();
    const onDetachSingleEdge = vi.fn();
    const onDismissContext = vi.fn();

    render(
      <FlowchartCanvasContextMenu
        swapMenu={null}
        contextMenu={{
          kind: 'edge',
          edgeId: 'edge:p1:next',
          sourceId: 'p1',
          sourceHandle: 'next',
          labelSummary: 'p1 -> p2',
          x: 120,
          y: 90,
        }}
        isFlowPlaying={false}
        onConfirmSwap={vi.fn()}
        onDismissSwap={vi.fn()}
        onDismissContext={onDismissContext}
        onDetachSingleEdge={onDetachSingleEdge}
        onDetachNodeOutgoing={vi.fn()}
        onSetStartQuestion={vi.fn()}
        onEditQuestion={vi.fn()}
        onOpenColorPicker={vi.fn()}
        onDeleteQuestion={vi.fn()}
        onToggleFlowIt={vi.fn()}
      />,
    );

    const detachItem = screen.getByRole('menuitem', { name: /Hapus Jalur/i });
    await user.click(detachItem);
    expect(onDetachSingleEdge).toHaveBeenCalledWith('p1', 'next', 'p1 -> p2');
    expect(onDismissContext).toHaveBeenCalledTimes(1);
  });

  it('invokes onChooseBranch with source node ID and branch polarity when clicking a pending branch arrow path directly', () => {
    const onChooseBranch = vi.fn();
    const { container, rerender } = render(
      <ReactFlowProvider>
        <svg>
          <FlowchartQuestionEdge
            id="edge:q_bin:positiveNext"
            source="q_bin"
            target="q_yes"
            sourceX={0}
            sourceY={30}
            targetX={240}
            targetY={10}
            sourcePosition={Position.Right}
            targetPosition={Position.Left}
            animated={false}
            data={{
              sourceHandleKind: 'positiveNext',
              strokeColor: '#34d399',
              orientation: 'horizontal',
              arrowStyle: 'orthogonal',
              edgePattern: 'dashed',
              isBranchChoicePending: true,
              onChooseBranch,
            }}
          />
        </svg>
      </ReactFlowProvider>,
    );

    const posHitPath = container.querySelector('.react-flow__edge-interaction.cursor-pointer');
    expect(posHitPath).not.toBeNull();
    fireEvent.click(posHitPath!);
    expect(onChooseBranch).toHaveBeenCalledWith('q_bin', 'positive');

    rerender(
      <ReactFlowProvider>
        <svg>
          <FlowchartQuestionEdge
            id="edge:q_bin:negativeNext"
            source="q_bin"
            target="q_no"
            sourceX={0}
            sourceY={70}
            targetX={240}
            targetY={90}
            sourcePosition={Position.Right}
            targetPosition={Position.Left}
            animated={false}
            data={{
              sourceHandleKind: 'negativeNext',
              strokeColor: '#fb923c',
              orientation: 'horizontal',
              arrowStyle: 'orthogonal',
              edgePattern: 'dashed',
              isBranchChoicePending: true,
              onChooseBranch,
            }}
          />
        </svg>
      </ReactFlowProvider>,
    );

    const negHitPath = container.querySelector('.react-flow__edge-interaction.cursor-pointer');
    expect(negHitPath).not.toBeNull();
    fireEvent.click(negHitPath!);
    expect(onChooseBranch).toHaveBeenCalledWith('q_bin', 'negative');
  });

  it('renders razor-thin default highlight halo and scales halo stroke cleanly with global highlightWidth', () => {
    const defaultHover = render(
      <ReactFlowProvider>
        <svg>
          <FlowchartQuestionEdge
            id="edge:q1:next"
            source="q1"
            target="q2"
            sourceX={0}
            sourceY={40}
            targetX={220}
            targetY={40}
            sourcePosition={Position.Right}
            targetPosition={Position.Left}
            animated={false}
            data={{
              sourceHandleKind: 'next',
              strokeColor: '#38bdf8',
              orientation: 'horizontal',
              arrowStyle: 'orthogonal',
              edgePattern: 'solid',
              isHovered: true,
            }}
          />
        </svg>
      </ReactFlowProvider>,
    );

    const thinHalo = defaultHover.container.querySelector('.oq-edge-halo');
    expect(thinHalo).toHaveAttribute('stroke-width', '3.6');
    defaultHover.unmount();

    const thickHover = render(
      <ReactFlowProvider>
        <svg>
          <FlowchartQuestionEdge
            id="edge:q1:next"
            source="q1"
            target="q2"
            sourceX={0}
            sourceY={40}
            targetX={220}
            targetY={40}
            sourcePosition={Position.Right}
            targetPosition={Position.Left}
            animated={false}
            data={{
              sourceHandleKind: 'next',
              strokeColor: '#38bdf8',
              orientation: 'horizontal',
              arrowStyle: 'orthogonal',
              edgePattern: 'solid',
              highlightWidth: 6,
              isHovered: true,
            }}
          />
        </svg>
      </ReactFlowProvider>,
    );

    const wideHalo = thickHover.container.querySelector('.oq-edge-halo');
    expect(wideHalo).toHaveAttribute('stroke-width', '6.8');
  });

  it('scales edge core and halo stroke widths uniformly across isFlowHighlighted and isBranchHighlighted states', () => {
    const branchView = render(
      <ReactFlowProvider>
        <svg>
          <FlowchartQuestionEdge
            id="edge:q1:next"
            source="q1"
            target="q2"
            sourceX={0}
            sourceY={40}
            targetX={220}
            targetY={40}
            sourcePosition={Position.Right}
            targetPosition={Position.Left}
            animated={false}
            data={{
              sourceHandleKind: 'next',
              strokeColor: '#38bdf8',
              orientation: 'horizontal',
              arrowStyle: 'orthogonal',
              edgePattern: 'solid',
              highlightWidth: 6,
              isBranchHighlighted: true,
            }}
          />
        </svg>
      </ReactFlowProvider>,
    );

    expect(branchView.container.querySelector('.oq-edge-halo')).toHaveAttribute('stroke-width', '6.8');
    const branchPath = branchView.container.querySelector('.react-flow__edge-path') as SVGPathElement;
    expect(Number.parseFloat(branchPath.style.strokeWidth)).toBeCloseTo(3.9, 2);
    branchView.unmount();

    const flowView = render(
      <ReactFlowProvider>
        <svg>
          <FlowchartQuestionEdge
            id="edge:q1:next"
            source="q1"
            target="q2"
            sourceX={0}
            sourceY={40}
            targetX={220}
            targetY={40}
            sourcePosition={Position.Right}
            targetPosition={Position.Left}
            animated={false}
            data={{
              sourceHandleKind: 'next',
              strokeColor: '#38bdf8',
              orientation: 'horizontal',
              arrowStyle: 'orthogonal',
              edgePattern: 'solid',
              highlightWidth: 6,
              isFlowHighlighted: true,
            }}
          />
        </svg>
      </ReactFlowProvider>,
    );

    expect(flowView.container.querySelector('.oq-edge-halo')).toHaveAttribute('stroke-width', '6.8');
    const flowPath = flowView.container.querySelector('.react-flow__edge-path') as SVGPathElement;
    expect(Number.parseFloat(flowPath.style.strokeWidth)).toBeCloseTo(3.9, 2);
  });

  it('scales question and boundary node rings and outer glow cleanly with global highlightWidth', () => {
    const QuestionNode = FLOWCHART_NODE_TYPES.question;
    const BoundaryNode = FLOWCHART_NODE_TYPES.boundary;

    const { container } = render(
      <TooltipProvider>
        <ReactFlowProvider>
          <QuestionNode
            id="q1"
            type="question"
            dragging={false}
            zIndex={1}
            selectable
            deletable
            selected={false}
            draggable
            isConnectable
            positionAbsoluteX={0}
            positionAbsoluteY={0}
            data={{
              question: {
                id: 'q1',
                type: 'open',
                prompt: 'Ceritakan pengalaman Anda',
                helper: '',
                promptAudioUrl: '',
                optional: false,
                maxAnswerSeconds: 60,
                next: 'q2',
              },
              orderNumber: 1,
              promptPreview: 'Ceritakan pengalaman Anda',
              targetSummary: 'Lanjut ke #2',
              unreachable: false,
              isBranchHighlighted: true,
              highlightWidth: 6,
            }}
          />
          <BoundaryNode
            id="__flowchart_start__"
            type="boundary"
            dragging={false}
            zIndex={1}
            selectable={false}
            deletable={false}
            selected={false}
            draggable={false}
            isConnectable
            positionAbsoluteX={-200}
            positionAbsoluteY={0}
            data={{
              kind: 'start',
              label: 'Start Flow',
              subtitle: 'Mulai alur',
              isFlowVisited: true,
              highlightWidth: 6,
            }}
          />
        </ReactFlowProvider>
      </TooltipProvider>,
    );

    const questionCard = container.querySelector('[data-testid="flowchart-node-q1"]') as HTMLElement;
    expect(questionCard).toHaveAttribute('data-highlight-width', '6');
    expect(questionCard.style.boxShadow).toContain('3.4px');
    expect(questionCard.style.boxShadow).toContain('12.3px');

    const startCard = container.querySelector(
      '[data-testid="flowchart-boundary-start"] [data-highlight-width="6"]',
    ) as HTMLElement | null;
    expect(startCard).not.toBeNull();
    expect(startCard!.style.boxShadow).toContain('3.4px');
    expect(startCard!.style.boxShadow).toContain('12.3px');
  });
});
