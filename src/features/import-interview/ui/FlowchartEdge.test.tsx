import { Position, ReactFlowProvider } from '@xyflow/react';
import { render, screen } from '@testing-library/react';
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
  it('separates Solid/Dashed stroke patterns from animated rail classes without inline animation overrides', () => {
    const dashedAnimated = renderEdgeSvg({ edgePattern: 'dashed', animateEdges: true });
    expect(
      dashedAnimated.container.querySelector('.oq-edge-dash-animate'),
    ).not.toBeNull();
    expect(
      dashedAnimated.container.querySelector('.oq-edge-rail-pulse'),
    ).not.toBeNull();
    dashedAnimated.unmount();

    const dashedStatic = renderEdgeSvg({ edgePattern: 'dashed', animateEdges: false });
    expect(
      dashedStatic.container.querySelector('.oq-edge-pattern-dashed'),
    ).not.toBeNull();
    expect(
      dashedStatic.container.querySelector('.oq-edge-dash-animate'),
    ).toBeNull();
    expect(dashedStatic.container.querySelector('.oq-edge-rail-pulse')).toBeNull();
    dashedStatic.unmount();

    const solidAnimated = renderEdgeSvg({ edgePattern: 'solid', animateEdges: true });
    expect(solidAnimated.container.querySelector('.oq-edge-pattern-dashed')).toBeNull();
    expect(solidAnimated.container.querySelector('.oq-edge-dash-animate')).toBeNull();
    expect(solidAnimated.container.querySelector('.oq-edge-rail-pulse')).not.toBeNull();
    solidAnimated.unmount();

    const solidStatic = renderEdgeSvg({ edgePattern: 'solid', animateEdges: false });
    expect(solidStatic.container.querySelector('.oq-edge-pattern-dashed')).toBeNull();
    expect(solidStatic.container.querySelector('.oq-edge-rail-pulse')).toBeNull();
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
});
