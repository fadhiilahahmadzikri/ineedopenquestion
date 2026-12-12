import { cn } from '@/shared/lib/utils';
import type { QuestionModalFieldKey } from '../model/builder-unsaved-diff';

export function buildSearchTargetDomProps(
  anchorId: string,
  highlightedAnchorId: string | null | undefined,
  extraClassName?: string,
) {
  const isHighlighted = highlightedAnchorId === anchorId;
  return {
    'data-search-target': anchorId,
    'data-search-highlighted': isHighlighted ? ('true' as const) : undefined,
    className: cn(
      'scroll-mt-32',
      isHighlighted && 'skeleton-shimmer oq-search-jump-shimmer',
      extraClassName,
    ),
  };
}

export function buildModalFieldTargetDomProps(
  fieldKey: QuestionModalFieldKey,
  highlightedFieldKey: QuestionModalFieldKey | null | undefined,
  extraClassName?: string,
) {
  const isHighlighted = highlightedFieldKey === fieldKey;
  return {
    'data-modal-field-target': fieldKey,
    'data-search-highlighted': isHighlighted ? ('true' as const) : undefined,
    className: cn(
      'scroll-mt-6 rounded-lg',
      isHighlighted && 'skeleton-shimmer oq-search-jump-shimmer',
      extraClassName,
    ),
  };
}
