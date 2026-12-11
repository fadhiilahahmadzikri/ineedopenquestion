'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionStyle,
} from 'motion/react';
import { cn } from '@/shared/lib/utils';

export type ScrubFieldSize = 'sm' | 'md' | 'lg';

export interface ScrubFieldProps {
  id?: string;
  label?: string;
  suffix?: string;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  size?: ScrubFieldSize;
  sensitivity?: number;
  rubberReach?: number;
  returnDuration?: number;
  coarseMultiplier?: number;
  fineMultiplier?: number;
  showDelta?: boolean;
  showDirty?: boolean;
  showFill?: boolean;
  accent?: string;
  chipColor?: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange?: (value: number) => void;
  onCommit?: (value: number) => void;
  onBlur?: () => void;
  className?: string;
}

interface DragState {
  id: number;
  x: number;
  raw: number;
  mult: number;
  moved: boolean;
  before: number;
  slack: number;
  left: number;
}

type Modifiers = { shiftKey: boolean; altKey: boolean };

const SPRING_UI = { type: 'spring' as const, duration: 0.3, bounce: 0 };
const LEAN = 4;
const SIZES: Record<ScrubFieldSize, { height: number; font: number; radius: number; width: number }> = {
  sm: { height: 32, font: 12, radius: 6, width: 104 },
  md: { height: 40, font: 13, radius: 6, width: 144 },
  lg: { height: 44, font: 15, radius: 8, width: 168 },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const decimalsOf = (n: number) => {
  const s = String(n);
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
};

const formatScrubValue = (value: number, baseDecimals: number, fineDecimals: number) => {
  const scaled = value * 10 ** baseDecimals;
  return value.toFixed(Math.abs(scaled - Math.round(scaled)) < 1e-6 ? baseDecimals : fineDecimals);
};

const resolveGhostInk = (accent?: string) => {
  if (!accent || !accent.startsWith('#')) return 'var(--primary-foreground)';
  const raw = accent.slice(1);
  const full = raw.length === 3 ? [...raw].map((ch) => ch + ch).join('') : raw.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return 'var(--primary-foreground)';
  const yiq = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
  return yiq >= 128 ? '#111111' : '#ffffff';
};

/**
 * Interactive horizontal scrubbable numeric field with embedded label, unit suffix,
 * proportional range fill, modifier-key precision, and inline keyboard/text entry.
 */
export function ScrubField({
  id: idProp,
  label = 'Nilai',
  suffix = '',
  value: valueProp,
  defaultValue = 0,
  min = 0,
  max = 100,
  step = 1,
  size = 'md',
  sensitivity = 2,
  rubberReach = 8,
  returnDuration = 300,
  coarseMultiplier = 10,
  fineMultiplier = 0.1,
  showDelta = true,
  showDirty = false,
  showFill = true,
  accent,
  chipColor,
  disabled = false,
  invalid = false,
  onChange,
  onCommit,
  onBlur,
  className,
}: ScrubFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const reduce = useReducedMotion();
  const controlled = valueProp !== undefined;
  const resolveSafe = useCallback(
    (candidate: number | undefined) =>
      clamp(Number.isFinite(candidate) ? (candidate as number) : defaultValue, min, max),
    [defaultValue, max, min],
  );

  const [value, setValue] = useState<number>(() =>
    resolveSafe(controlled ? valueProp : defaultValue),
  );
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const display = useMotionValue(value);
  const chipRef = useRef<HTMLDivElement>(null);
  const fillBarRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const [initialFillStyle] = useState<React.CSSProperties>(() => ({
    transform: `scaleX(${(clamp(value, min, max) - min) / Math.max(max - min, Number.EPSILON)})`,
  }));
  const drag = useRef<DragState | null>(null);
  const valueRef = useRef(value);
  const typingRef = useRef(false);
  const movedRef = useRef(false);
  const commitRafRef = useRef<number | null>(null);
  const pendingCommitRef = useRef<number | null>(null);
  const endRef = useRef<(cancel?: boolean) => void>(() => {});
  const escRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  const mounted = useRef(false);

  const baseDecimals = decimalsOf(step);
  const fineDecimals = Math.min(6, baseDecimals + decimalsOf(fineMultiplier));
  const preset = SIZES[size] || SIZES.md;

  const fmt = useCallback(
    (v: number) => formatScrubValue(v, baseDecimals, fineDecimals),
    [baseDecimals, fineDecimals],
  );
  const signed = (d: number) => (d < 0 ? '−' : '+') + fmt(Math.abs(d));

  const reach = (rubberReach / 100) * Math.max(max - min, Number.EPSILON);
  const bend = (raw: number) =>
    reach ? Math.sign(raw) * reach * Math.log1p(Math.abs(raw) / reach) : 0;
  const unbend = (over: number) =>
    reach ? Math.sign(over) * reach * Math.expm1(Math.abs(over) / reach) : 0;
  const toShown = (raw: number) => {
    const c = clamp(raw, min, max);
    return c + bend(raw - c);
  };
  const toRaw = (shown: number) => {
    const c = clamp(shown, min, max);
    return c + unbend(shown - c);
  };
  const multiplierOf = (e: Modifiers) =>
    e.shiftKey ? coarseMultiplier : e.altKey ? fineMultiplier : 1;

  const flushPendingCommit = useCallback(() => {
    if (commitRafRef.current !== null) {
      window.cancelAnimationFrame(commitRafRef.current);
      commitRafRef.current = null;
    }
    const pending = pendingCommitRef.current;
    if (pending === null) return;
    pendingCommitRef.current = null;
    if (pending === valueRef.current) return;
    valueRef.current = pending;
    setValue(pending);
    onChange?.(pending);
  }, [onChange]);

  const commit = useCallback(
    (next: number, options?: { coalesceFrame?: boolean }) => {
      const rounded = clamp(Number(next.toFixed(fineDecimals)), min, max);
      if (options?.coalesceFrame && typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
        pendingCommitRef.current = rounded;
        if (commitRafRef.current === null) {
          commitRafRef.current = window.requestAnimationFrame(() => {
            commitRafRef.current = null;
            flushPendingCommit();
          });
        }
        return;
      }
      pendingCommitRef.current = null;
      if (commitRafRef.current !== null) {
        window.cancelAnimationFrame(commitRafRef.current);
        commitRafRef.current = null;
      }
      if (rounded === valueRef.current) return;
      valueRef.current = rounded;
      setValue(rounded);
      onChange?.(rounded);
    },
    [fineDecimals, flushPendingCommit, max, min, onChange],
  );

  const syncFillBar = useCallback(
    (d: number) => {
      if (!fillBarRef.current) return;
      const ratio = (clamp(d, min, max) - min) / Math.max(max - min, Number.EPSILON);
      fillBarRef.current.style.transform = `scaleX(${ratio})`;
    },
    [max, min],
  );

  useMotionValueEvent(display, 'change', (d) => {
    if (!typingRef.current && inputRef.current) inputRef.current.value = fmt(d);
    syncFillBar(d);
    if (chipRef.current) chipRef.current.dataset.over = d < min || d > max ? 'true' : 'false';
  });

  const lean = useTransform(display, (d) =>
    reduce || !reach ? 0 : clamp((d - clamp(d, min, max)) / reach, -1, 1) * LEAN,
  );
  const chipTransform = useMotionTemplate`translateX(${lean}px)`;

  const adopt = useCallback(
    (next: number) => {
      valueRef.current = next;
      setValue(next);
      display.jump(next);
      syncFillBar(next);
      if (!typingRef.current && inputRef.current) inputRef.current.value = fmt(next);
    },
    [display, fmt, syncFillBar],
  );

  useEffect(() => {
    if (controlled && !drag.current && valueProp !== undefined) {
      const next = resolveSafe(valueProp);
      if (next !== valueRef.current) adopt(next);
    }
  }, [adopt, controlled, resolveSafe, valueProp]);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (!controlled && !drag.current) adopt(resolveSafe(defaultValue));
  }, [adopt, controlled, defaultValue, resolveSafe]);

  useEffect(() => {
    if (!typingRef.current && inputRef.current) inputRef.current.value = fmt(valueRef.current);
  }, [fmt]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || drag.current || e.button !== 0 || typingRef.current) return;
    if (e.pointerType !== 'touch') e.preventDefault();
    display.stop();
    movedRef.current = false;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      raw: toRaw(display.get()),
      mult: multiplierOf(e),
      moved: false,
      before: valueRef.current,
      slack: e.pointerType === 'touch' ? 8 : 3,
      left: chipRef.current ? chipRef.current.getBoundingClientRect().left : 0,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // jsdom / detached targets may not support pointer capture
    }
    escRef.current = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') endRef.current(true);
    };
    window.addEventListener('keydown', escRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || e.pointerId !== g.id) return;
    if (!g.moved) {
      if (Math.abs(e.clientX - g.x) < g.slack) return;
      g.moved = true;
      movedRef.current = true;
      g.x = e.clientX;
      setDragging(true);
      document.documentElement.style.cursor = 'ew-resize';
    }
    const m = multiplierOf(e);
    if (m !== g.mult) {
      g.mult = m;
      g.raw = toRaw(display.get());
      g.x = e.clientX;
    }
    const raw = g.raw + Math.round((e.clientX - g.x) / sensitivity) * step * m;
    const shown = toShown(raw);
    display.set(shown);
    const liveRounded = clamp(Number(raw.toFixed(fineDecimals)), min, max);
    if (!typingRef.current && inputRef.current) {
      inputRef.current.value = fmt(liveRounded);
    }
    commit(raw, { coalesceFrame: true });
    if (ghostRef.current) {
      const currentLeft = chipRef.current ? chipRef.current.getBoundingClientRect().left : g.left;
      const offsetX = e.clientX - currentLeft;
      ghostRef.current.style.transform = `translate3d(${offsetX}px, -100%, 0) translateX(-50%)`;
      ghostRef.current.textContent = signed(shown - g.before);
    }
  };

  const end = (cancel = false) => {
    const g = drag.current;
    if (!g) return;
    drag.current = null;
    setDragging(false);
    document.documentElement.style.cursor = '';
    if (escRef.current) {
      window.removeEventListener('keydown', escRef.current);
      escRef.current = null;
    }
    if (cancel) {
      pendingCommitRef.current = null;
      if (commitRafRef.current !== null) {
        window.cancelAnimationFrame(commitRafRef.current);
        commitRafRef.current = null;
      }
      commit(g.before);
      display.jump(g.before);
      return;
    }
    if (!g.moved) {
      inputRef.current?.focus();
      return;
    }
    flushPendingCommit();
    const bound = clamp(display.get(), min, max);
    if (display.get() !== bound) {
      if (reduce) display.jump(bound);
      else animate(display, bound, { ...SPRING_UI, duration: returnDuration / 1000 });
    }
    if (g.moved && valueRef.current !== g.before) onCommit?.(valueRef.current);
  };

  useEffect(() => {
    endRef.current = end;
  });

  const leaveTyping = () => {
    typingRef.current = false;
    setDraft(null);
    if (inputRef.current) inputRef.current.value = fmt(valueRef.current);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const typedNumber = draft !== null && draft.trim() !== '' ? Number(draft) : NaN;
    const from = Number.isNaN(typedNumber) ? valueRef.current : typedNumber;
    const deltas: Record<string, number> = {
      ArrowUp: step * multiplierOf(e),
      ArrowDown: -step * multiplierOf(e),
      PageUp: step * coarseMultiplier,
      PageDown: -step * coarseMultiplier,
    };
    const delta = deltas[e.key];
    if (delta !== undefined || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      leaveTyping();
      commit(delta !== undefined ? from + delta : e.key === 'Home' ? min : max);
      display.jump(valueRef.current);
      if (inputRef.current) inputRef.current.value = fmt(valueRef.current);
      onCommit?.(valueRef.current);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      leaveTyping();
      e.currentTarget.blur();
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    typingRef.current = true;
    setDraft(e.target.value);
    e.target.select();
  };

  const handleBlur = () => {
    const n = draft === null ? NaN : parseFloat(draft.replace(/[^\d.-]/g, ''));
    if (!Number.isNaN(n)) {
      commit(n);
      onCommit?.(valueRef.current);
    }
    leaveTyping();
    display.jump(valueRef.current);
    onBlur?.();
  };

  useEffect(
    () => () => {
      if (commitRafRef.current !== null) window.cancelAnimationFrame(commitRafRef.current);
      document.documentElement.style.cursor = '';
      if (escRef.current) window.removeEventListener('keydown', escRef.current);
    },
    [],
  );

  const dirty = showDirty && value !== defaultValue;

  return (
    <motion.div
      ref={chipRef}
      data-slot="scrub-field"
      className={cn(
        'group relative inline-flex h-[var(--sf-h)] w-[var(--sf-w)] items-center gap-1 rounded-[var(--sf-r)] border border-border/75 pl-2.5 pr-3 leading-none text-foreground shadow-[var(--shadow-clerk-btn-secondary)] select-none isolate [font-family:inherit] [font-size:var(--sf-fs)] [background:var(--sf-chip)] cursor-ew-resize touch-pan-y data-[typing=true]:cursor-text data-[disabled=true]:cursor-default [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] [transition:background-color_200ms_ease,box-shadow_200ms_ease] data-[dirty=true]:border-ring data-[dirty=true]:[box-shadow:0_0_0_1px_color-mix(in_srgb,var(--sf-accent)_55%,transparent)] data-[invalid=true]:border-destructive/75 data-[dirty=true]:[transition-duration:0ms] data-[typing=true]:[background:color-mix(in_srgb,currentColor_7%,var(--sf-chip))] data-[disabled=true]:opacity-50',
        className,
      )}
      data-dirty={dirty ? 'true' : 'false'}
      data-dragging={dragging ? 'true' : 'false'}
      data-typing={draft !== null ? 'true' : 'false'}
      data-disabled={disabled ? 'true' : 'false'}
      data-invalid={invalid ? 'true' : undefined}
      aria-disabled={disabled || undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => end()}
      onPointerCancel={() => end(true)}
      onLostPointerCapture={() => end()}
      style={
        {
          '--sf-accent': accent ?? 'var(--primary)',
          '--sf-chip': chipColor ?? 'var(--input-surface)',
          '--sf-ghost-ink': resolveGhostInk(accent),
          '--sf-h': `${preset.height}px`,
          '--sf-fs': `${preset.font}px`,
          '--sf-r': `${preset.radius}px`,
          '--sf-w': `${preset.width}px`,
          '--sf-ease-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
          transform: chipTransform,
        } as MotionStyle
      }
    >
      {showFill ? (
        <span
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
          aria-hidden="true"
        >
          <span
            ref={fillBarRef}
            className="absolute inset-0 origin-left will-change-transform [background:color-mix(in_srgb,var(--sf-accent)_16%,transparent)]"
            style={initialFillStyle}
          />
        </span>
      ) : null}
        <label
          htmlFor={id}
          className="inline-flex h-full cursor-[inherit] items-center whitespace-nowrap rounded-[calc(var(--sf-r)-2px)] font-medium text-muted-foreground [transition:color_120ms_ease,transform_160ms_var(--sf-ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-data-[disabled=false]:group-hover:text-foreground group-data-[disabled=false]:group-data-[typing=false]:group-active:[transform:scale(0.96)] group-data-[disabled=false]:group-data-[typing=false]:group-active:text-foreground group-data-[dragging=true]:[transform:scale(0.96)] group-data-[dragging=true]:text-foreground motion-reduce:[transition:color_120ms_ease] motion-reduce:group-data-[dragging=true]:[transform:none] motion-reduce:group-data-[disabled=false]:group-data-[typing=false]:group-active:[transform:none]"
          onClick={(e) => {
            if (movedRef.current) e.preventDefault();
          }}
        >
          {label}
        </label>
      <input
        ref={inputRef}
        id={id}
        className="m-0 w-full min-w-0 flex-1 cursor-[inherit] border-0 bg-transparent p-0 text-right font-medium tabular-nums outline-0 [color:inherit] [font-family:inherit] [font-size:inherit] [transition:color_120ms_ease] group-data-[typing=false]:pointer-events-none group-data-[typing=false]:select-none group-data-[typing=true]:cursor-text group-data-[over=true]:[color:color-mix(in_srgb,currentColor_55%,transparent)]"
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-invalid={invalid || undefined}
        aria-valuetext={`${fmt(value)}${suffix ? ` ${suffix}` : ''}`}
        defaultValue={fmt(value)}
        disabled={disabled}
        onFocus={handleFocus}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
      />
      {suffix ? (
        <span
          className="pointer-events-none font-medium text-muted-foreground"
          aria-hidden="true"
        >
          {suffix}
        </span>
      ) : null}
      {showDelta ? (
        <span
          ref={ghostRef}
          className="pointer-events-none absolute -top-1.5 left-0 origin-bottom will-change-transform whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] leading-[1.4] font-semibold tabular-nums opacity-0 [color:var(--sf-ghost-ink)] [background:var(--sf-accent)] [transition:opacity_125ms_var(--sf-ease-out)] group-data-[dragging=true]:opacity-100 motion-reduce:[transition:opacity_200ms_ease]"
          aria-hidden="true"
        />
      ) : null}
    </motion.div>
  );
}
