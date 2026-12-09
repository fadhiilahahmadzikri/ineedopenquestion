import type { ExternalGhostBubble, RetroBubbleMeta, RetroGhostPositioning } from './constants';

export function resolveGhostRenderBubbleMeta(
  extBubble: ExternalGhostBubble | null | undefined,
  idleBubbleMeta: RetroBubbleMeta | null,
): RetroBubbleMeta | null {
  if (extBubble === undefined) return idleBubbleMeta;
  if (!extBubble) return null;
  return {
    id: extBubble.id,
    text: extBubble.text,
    variant: 'subtitle',
    tailSide: 'center',
    cueStartSec: extBubble.cueStartSec,
    cueEndSec: extBubble.cueEndSec,
    words: extBubble.words,
    currentTimeSec: extBubble.currentTimeSec,
  };
}

export function attachGhostVisibilityObservers(params: {
  positioning: RetroGhostPositioning;
  containerEl?: HTMLElement | null;
  onVisibilityChange: (visible: boolean) => void;
}): () => void {
  const { positioning, containerEl, onVisibilityChange } = params;
  let inViewport = true;
  let pageVisible = typeof document === 'undefined' || !document.hidden;

  const notify = () => {
    onVisibilityChange(inViewport && pageVisible);
  };

  const intersectionObserver =
    positioning === 'container' && containerEl && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            inViewport = entry.isIntersecting;
            notify();
          },
          { threshold: 0.02 },
        )
      : null;

  if (containerEl) intersectionObserver?.observe(containerEl);

  const handleVisibilityChange = () => {
    pageVisible = typeof document === 'undefined' || !document.hidden;
    notify();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}
