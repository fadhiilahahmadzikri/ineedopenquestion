import { Position, ReactFlowProvider } from '@xyflow/react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FlowchartCanvasContextMenu } from './FlowchartCanvasContextMenu';
import { FlowchartQuestionEdge } from './FlowchartEdge';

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
});
