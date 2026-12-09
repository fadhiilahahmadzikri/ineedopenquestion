import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  classifyCameraError,
  requestCameraStream,
  type CameraBlockedReason,
} from '@/shared/lib/voice';
import type { SelfieAspectRatio } from '@/entities/interview';

export type PreviewCameraStage = 'starting' | 'live' | 'blocked';
export type FrameAnchorEdge = 'top' | 'right' | 'bottom' | 'left';

export const STUDIO_FRAME_MAX_WIDTH = 336;
export const STUDIO_FRAME_MAX_HEIGHT = 224;
const STUDIO_FRAME_MIN_SIZE = 56;
const STUDIO_RATIO_UNIT_PX = 14;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return Math.max(1, x);
}

/**
 * Maps studio frame pixel dimensions into clean integer aspect ratios inside [1..100]
 * so dragging any edge anchor knob synchronizes smoothly with `ScrubField` width/height.
 */
export function quantizeStudioDimensionsToRatio(
  widthPx: number,
  heightPx: number,
): { width: number; height: number } {
  const scaledW = Math.max(1, Math.min(100, Math.round(widthPx / STUDIO_RATIO_UNIT_PX)));
  const scaledH = Math.max(1, Math.min(100, Math.round(heightPx / STUDIO_RATIO_UNIT_PX)));
  const divisor = gcd(scaledW, scaledH);
  return {
    width: Math.max(1, Math.min(100, Math.round(scaledW / divisor))),
    height: Math.max(1, Math.min(100, Math.round(scaledH / divisor))),
  };
}

export function resolveStudioFramePixelSize(
  ratioValue: number,
  maxWidth = STUDIO_FRAME_MAX_WIDTH,
  maxHeight = STUDIO_FRAME_MAX_HEIGHT,
): { widthPx: number; heightPx: number } {
  const safeRatio = Number.isFinite(ratioValue) && ratioValue > 0 ? ratioValue : 1;
  if (safeRatio >= maxWidth / maxHeight) {
    const widthPx = maxWidth;
    const heightPx = Math.max(STUDIO_FRAME_MIN_SIZE, Math.round(widthPx / safeRatio));
    return { widthPx, heightPx };
  }
  const heightPx = maxHeight;
  const widthPx = Math.max(STUDIO_FRAME_MIN_SIZE, Math.round(heightPx * safeRatio));
  return { widthPx, heightPx };
}

interface UseSelfieFrameStudioOptions {
  open: boolean;
  ratioValue: number;
  customWidth: number;
  customHeight: number;
  onChange: (patch: {
    selfieAspectRatio?: SelfieAspectRatio;
    selfieCustomWidth?: number;
    selfieCustomHeight?: number;
  }) => void;
}

interface EdgeDragSession {
  edge: FrameAnchorEdge;
  pointerId: number;
  startX: number;
  startY: number;
  startWidthPx: number;
  startHeightPx: number;
}

export function useSelfieFrameStudio({
  open,
  ratioValue,
  customWidth,
  customHeight,
  onChange,
}: UseSelfieFrameStudioOptions) {
  const [cameraStage, setCameraStage] = useState<PreviewCameraStage>('starting');
  const [blockedReason, setBlockedReason] = useState<CameraBlockedReason>('denied');
  const [retrySeq, setRetrySeq] = useState(0);
  const [draggingEdge, setDraggingEdge] = useState<FrameAnchorEdge | null>(null);

  const studioStageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestGenRef = useRef(0);
  const dragRef = useRef<EdgeDragSession | null>(null);

  const getStudioMaxWidth = useCallback(() => {
    const measured = studioStageRef.current?.clientWidth ?? 0;
    return measured > 32 ? Math.max(200, Math.min(420, measured - 32)) : STUDIO_FRAME_MAX_WIDTH;
  }, []);

  const stopCameraTracks = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      requestGenRef.current += 1;
      stopCameraTracks();
      return;
    }

    const gen = requestGenRef.current + 1;
    requestGenRef.current = gen;

    void requestCameraStream('user')
      .then((stream) => {
        if (requestGenRef.current !== gen) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        stopCameraTracks();
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void Promise.resolve(videoRef.current.play()).catch(() => {});
        }
        setCameraStage('live');
      })
      .catch((err) => {
        if (requestGenRef.current !== gen) return;
        setBlockedReason(classifyCameraError(err));
        setCameraStage('blocked');
      });

    return () => {
      requestGenRef.current += 1;
      stopCameraTracks();
    };
  }, [open, retrySeq, stopCameraTracks]);

  const { widthPx, heightPx } = resolveStudioFramePixelSize(
    ratioValue,
    STUDIO_FRAME_MAX_WIDTH,
    STUDIO_FRAME_MAX_HEIGHT,
  );

  function handleRetryCamera() {
    setCameraStage('starting');
    setRetrySeq((n) => n + 1);
  }

  function resetCameraState() {
    requestGenRef.current += 1;
    stopCameraTracks();
    setDraggingEdge(null);
    dragRef.current = null;
    setCameraStage('starting');
  }

  function emitPixelDimensions(nextWidthPx: number, nextHeightPx: number) {
    const clampedW = Math.max(STUDIO_FRAME_MIN_SIZE, Math.min(getStudioMaxWidth(), nextWidthPx));
    const clampedH = Math.max(STUDIO_FRAME_MIN_SIZE, Math.min(STUDIO_FRAME_MAX_HEIGHT, nextHeightPx));
    const quantized = quantizeStudioDimensionsToRatio(clampedW, clampedH);
    onChange({
      selfieAspectRatio: 'custom',
      selfieCustomWidth: quantized.width,
      selfieCustomHeight: quantized.height,
    });
  }

  function getAnchorKnobProps(edge: FrameAnchorEdge) {
    const isHorizontal = edge === 'left' || edge === 'right';
    return {
      role: 'slider' as const,
      'aria-orientation': (isHorizontal ? 'horizontal' : 'vertical') as 'horizontal' | 'vertical',
      'aria-valuemin': 1,
      'aria-valuemax': 100,
      'aria-valuenow': isHorizontal ? customWidth : customHeight,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        dragRef.current = {
          edge,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startWidthPx: widthPx,
          startHeightPx: heightPx,
        };
        setDraggingEdge(edge);
        if (typeof e.currentTarget.setPointerCapture === 'function') {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic pointer events in tests may not map to an active capture pointer.
          }
        }
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const session = dragRef.current;
        if (!session || session.edge !== edge || session.pointerId !== e.pointerId) return;
        const dx = e.clientX - session.startX;
        const dy = e.clientY - session.startY;
        const nextW =
          edge === 'right'
            ? session.startWidthPx + dx * 2
            : edge === 'left'
              ? session.startWidthPx - dx * 2
              : session.startWidthPx;
        const nextH =
          edge === 'bottom'
            ? session.startHeightPx + dy * 2
            : edge === 'top'
              ? session.startHeightPx - dy * 2
              : session.startHeightPx;
        emitPixelDimensions(nextW, nextH);
      },
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
        const session = dragRef.current;
        if (!session || session.edge !== edge) return;
        dragRef.current = null;
        setDraggingEdge(null);
        if (
          typeof e.currentTarget.hasPointerCapture === 'function' &&
          e.currentTarget.hasPointerCapture(e.pointerId)
        ) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      },
      onPointerCancel: () => {
        dragRef.current = null;
        setDraggingEdge(null);
      },
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        const step = e.shiftKey ? 5 : 1;
        if (isHorizontal && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
          e.preventDefault();
          const delta =
            (e.key === 'ArrowRight' ? 1 : -1) * (edge === 'left' ? -step : step);
          onChange({
            selfieAspectRatio: 'custom',
            selfieCustomWidth: Math.max(1, Math.min(100, customWidth + delta)),
            selfieCustomHeight: customHeight,
          });
        } else if (!isHorizontal && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault();
          const delta =
            (e.key === 'ArrowDown' ? 1 : -1) * (edge === 'top' ? -step : step);
          onChange({
            selfieAspectRatio: 'custom',
            selfieCustomWidth: customWidth,
            selfieCustomHeight: Math.max(1, Math.min(100, customHeight + delta)),
          });
        }
      },
    };
  }

  return {
    studioStageRef,
    videoRef,
    cameraStage,
    blockedReason,
    draggingEdge,
    handleRetryCamera,
    resetCameraState,
    getAnchorKnobProps,
  };
}
