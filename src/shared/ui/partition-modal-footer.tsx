import {
  Children,
  Fragment,
  isValidElement,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';

interface PartitionResult {
  bodyNodes: ReactNode[];
  footerNodes: ReactNode[];
}

function flattenFragments(children: ReactNode): ReactNode[] {
  const result: ReactNode[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === Fragment) {
      const props = child.props as { children?: ReactNode };
      result.push(...flattenFragments(props.children));
    } else if (child !== null && child !== undefined && typeof child !== 'boolean') {
      result.push(child);
    }
  });
  return result;
}

export function partitionModalFooter<TProps>(
  children: ReactNode,
  FooterComponent: ComponentType<TProps>,
): PartitionResult {
  const flat = flattenFragments(children);
  const bodyNodes: ReactNode[] = [];
  const footerNodes: ReactNode[] = [];

  for (const node of flat) {
    if (isValidElement(node) && node.type === FooterComponent) {
      footerNodes.push(node);
    } else {
      bodyNodes.push(node);
    }
  }

  return { bodyNodes, footerNodes };
}

export function extractSingleFormElement(nodes: ReactNode[]): ReactElement<{
  children?: ReactNode;
  className?: string;
}> | null {
  if (nodes.length !== 1) return null;
  const only = nodes[0];
  if (isValidElement(only) && only.type === 'form') {
    return only as ReactElement<{ children?: ReactNode; className?: string }>;
  }
  return null;
}
