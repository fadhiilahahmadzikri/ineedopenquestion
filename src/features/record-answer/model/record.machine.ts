import { assign, setup } from 'xstate';
import type { CaptureStrategy, MicPermission } from '@/shared/lib/voice';
import type { RecordErrorReason, RecordedDraft } from './types';

export interface RecordMachineContext {
  permission: MicPermission;
  strategy: CaptureStrategy;
  errorReason: RecordErrorReason | null;
  bars: number[];
  caption: string;
  elapsedMs: number;
  silenceHint: boolean;
  degradedReason: string | null;
  draft: RecordedDraft | null;
}

export type RecordMachineEvent =
  | { type: 'TAP_MIC' }
  | { type: 'PERM_RESOLVED'; permission: MicPermission; inAppBrowser: boolean }
  | { type: 'ALLOW_MIC' }
  | { type: 'STREAM_GRANTED'; strategy: CaptureStrategy }
  | { type: 'STREAM_FAILED'; reason: RecordErrorReason }
  | { type: 'LEVELS'; bars: number[] }
  | { type: 'CAPTION'; text: string }
  | { type: 'ELAPSED'; elapsedMs: number }
  | { type: 'SILENCE_HINT' }
  | { type: 'DEGRADED'; reason: string }
  | { type: 'FINISH' }
  | { type: 'CANCEL' }
  | { type: 'RECORD_DONE'; draft: RecordedDraft }
  | { type: 'TOO_SHORT' }
  | { type: 'RESET' };

export const recordMachine = setup({
  types: {
    context: {} as RecordMachineContext,
    events: {} as RecordMachineEvent,
  },
}).createMachine({
  id: 'recordAnswer',
  initial: 'idle',
  context: {
    permission: 'unknown',
    strategy: 'audio_only',
    errorReason: null,
    bars: [],
    caption: '',
    elapsedMs: 0,
    silenceHint: false,
    degradedReason: null,
    draft: null,
  },
  states: {
    idle: {
      on: {
        TAP_MIC: {
          target: 'checkingMic',
          actions: assign({
            strategy: 'audio_only',
            errorReason: null,
            bars: [],
            caption: '',
            elapsedMs: 0,
            silenceHint: false,
            degradedReason: null,
            draft: null,
          }),
        },
      },
    },
    checkingMic: {
      on: {
        PERM_RESOLVED: [
          {
            guard: ({ event }) => event.inAppBrowser,
            target: 'blocked',
            actions: assign({ errorReason: 'in-app' }),
          },
          {
            guard: ({ event }) =>
              event.permission === 'insecure' ||
              event.permission === 'unsupported' ||
              event.permission === 'denied',
            target: 'blocked',
            actions: assign({
              permission: ({ event }) => event.permission,
              errorReason: ({ event }) =>
                event.permission === 'insecure'
                  ? 'insecure'
                  : event.permission === 'unsupported'
                    ? 'unsupported'
                    : 'denied',
            }),
          },
          {
            guard: ({ event }) => event.permission === 'granted',
            target: 'requesting',
            actions: assign({ permission: 'granted' }),
          },
          {
            target: 'primer',
            actions: assign({ permission: ({ event }) => event.permission }),
          },
        ],
      },
    },
    primer: {
      on: {
        ALLOW_MIC: 'requesting',
        CANCEL: 'idle',
      },
    },
    requesting: {
      on: {
        STREAM_GRANTED: {
          target: 'recording',
          actions: assign({ strategy: ({ event }) => event.strategy }),
        },
        STREAM_FAILED: {
          target: 'blocked',
          actions: assign({ errorReason: ({ event }) => event.reason }),
        },
      },
    },
    recording: {
      on: {
        LEVELS: { actions: assign({ bars: ({ event }) => event.bars }) },
        CAPTION: { actions: assign({ caption: ({ event }) => event.text }) },
        ELAPSED: { actions: assign({ elapsedMs: ({ event }) => event.elapsedMs }) },
        SILENCE_HINT: { actions: assign({ silenceHint: true }) },
        DEGRADED: {
          actions: assign({
            strategy: 'audio_only',
            degradedReason: ({ event }) => event.reason,
          }),
        },
        FINISH: 'finalizing',
        CANCEL: 'idle',
        RECORD_DONE: {
          target: 'done',
          actions: assign({ draft: ({ event }) => event.draft }),
        },
      },
    },
    finalizing: {
      on: {
        RECORD_DONE: {
          target: 'done',
          actions: assign({ draft: ({ event }) => event.draft }),
        },
        TOO_SHORT: {
          target: 'blocked',
          actions: assign({ errorReason: 'too-short' }),
        },
      },
    },
    blocked: {
      on: {
        TAP_MIC: 'checkingMic',
        RESET: 'idle',
      },
    },
    done: {
      on: {
        RESET: 'idle',
      },
    },
  },
});
