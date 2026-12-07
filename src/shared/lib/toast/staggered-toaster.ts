import { toast } from 'sonner';

export type StaggeredToastKind = 'info' | 'warning' | 'error' | 'success';

export interface StaggeredToastOptions {
  id: string;
  scope: string;
  message: string;
  kind?: StaggeredToastKind;
  durationMs?: number;
  cooldownMs?: number;
}

const DEFAULT_STAGGER_MS = 280;
const DEFAULT_DURATION_MS = 5000;
const DEFAULT_COOLDOWN_MS = 4000;

/**
 * Sequential FIFO Sonner scheduler that staggers concurrent contextual hints
 * and cancels scoped timers when the respondent advances or exits a step.
 */
export class StaggeredToastService {
  private readonly staggerMs: number;
  private nextAvailableAt = 0;
  private lastShownAt = new Map<string, number>();
  private scopeTimers = new Map<string, Set<ReturnType<typeof setTimeout>>>();
  private scopeToastIds = new Map<string, Set<string>>();

  constructor(staggerMs: number = DEFAULT_STAGGER_MS) {
    this.staggerMs = staggerMs;
  }

  enqueue({
    id,
    scope,
    message,
    kind = 'info',
    durationMs = DEFAULT_DURATION_MS,
    cooldownMs = DEFAULT_COOLDOWN_MS,
  }: StaggeredToastOptions): void {
    const trimmed = message.trim();
    if (!trimmed) return;

    const now = Date.now();
    const last = this.lastShownAt.get(id);
    if (last !== undefined && now - last < cooldownMs) {
      return;
    }
    this.lastShownAt.set(id, now);

    const fireAt = Math.max(now, this.nextAvailableAt);
    this.nextAvailableAt = fireAt + this.staggerMs;
    const delayMs = fireAt - now;

    const toastIds = this.scopeToastIds.get(scope) ?? new Set<string>();
    toastIds.add(id);
    this.scopeToastIds.set(scope, toastIds);

    const showToast = () => {
      const fn =
        kind === 'warning'
          ? toast.warning
          : kind === 'error'
            ? toast.error
            : kind === 'success'
              ? toast.success
              : toast.info;
      fn(trimmed, { id, duration: durationMs });
    };

    if (delayMs <= 0) {
      showToast();
      return;
    }

    const timers = this.scopeTimers.get(scope) ?? new Set<ReturnType<typeof setTimeout>>();
    const timer = setTimeout(() => {
      timers.delete(timer);
      showToast();
    }, delayMs);
    timers.add(timer);
    this.scopeTimers.set(scope, timers);
  }

  dismissScope(scope: string): void {
    const timers = this.scopeTimers.get(scope);
    if (timers) {
      for (const timer of timers) {
        clearTimeout(timer);
      }
      this.scopeTimers.delete(scope);
    }

    const toastIds = this.scopeToastIds.get(scope);
    if (toastIds) {
      for (const id of toastIds) {
        this.lastShownAt.delete(id);
        toast.dismiss(id);
      }
      this.scopeToastIds.delete(scope);
    }
  }
}

export const staggeredToast = new StaggeredToastService();
