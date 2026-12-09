import { assign, setup } from 'xstate';
import type { CameraBlockedReason, CameraFacingMode } from '../lib/camera-permission';

export interface SelfieCameraContext {
  facingMode: CameraFacingMode;
  canFlip: boolean;
  blockedReason: CameraBlockedReason | null;
  captureError: string | null;
}

export type SelfieCameraEvent =
  | { type: 'OPEN' }
  | { type: 'CLOSE' }
  | { type: 'STREAM_READY'; canFlip: boolean }
  | { type: 'STREAM_FAILED'; reason: CameraBlockedReason }
  | { type: 'FLIP' }
  | { type: 'RETRY' }
  | { type: 'CAPTURE_OK' }
  | { type: 'CAPTURE_FAILED'; message: string }
  | { type: 'RETAKE' };

export const selfieCameraMachine = setup({
  types: {
    context: {} as SelfieCameraContext,
    events: {} as SelfieCameraEvent,
  },
}).createMachine({
  id: 'selfieCamera',
  initial: 'idle',
  context: {
    facingMode: 'user',
    canFlip: false,
    blockedReason: null,
    captureError: null,
  },
  states: {
    idle: {
      on: {
        OPEN: {
          target: 'starting',
          actions: assign({
            blockedReason: null,
            captureError: null,
          }),
        },
      },
    },
    starting: {
      on: {
        STREAM_READY: {
          target: 'live',
          actions: assign({
            canFlip: ({ event }) => event.canFlip,
            blockedReason: null,
            captureError: null,
          }),
        },
        STREAM_FAILED: {
          target: 'blocked',
          actions: assign({
            blockedReason: ({ event }) => event.reason,
          }),
        },
        CLOSE: {
          target: 'idle',
          actions: assign({ blockedReason: null, captureError: null }),
        },
      },
    },
    live: {
      on: {
        CAPTURE_OK: {
          target: 'preview',
          actions: assign({ captureError: null }),
        },
        CAPTURE_FAILED: {
          actions: assign({
            captureError: ({ event }) => event.message,
          }),
        },
        FLIP: {
          target: 'starting',
          actions: assign({
            facingMode: ({ context }) =>
              context.facingMode === 'user' ? 'environment' : 'user',
            captureError: null,
          }),
        },
        CLOSE: {
          target: 'idle',
          actions: assign({ captureError: null }),
        },
      },
    },
    preview: {
      on: {
        RETAKE: {
          target: 'starting',
          actions: assign({ captureError: null }),
        },
        CLOSE: {
          target: 'idle',
          actions: assign({ captureError: null }),
        },
      },
    },
    blocked: {
      on: {
        RETRY: {
          target: 'starting',
          actions: assign({ blockedReason: null, captureError: null }),
        },
        CLOSE: {
          target: 'idle',
          actions: assign({ blockedReason: null, captureError: null }),
        },
      },
    },
  },
});
