'use client';

import * as React from 'react';
import type { GlassFolderOpenMode } from './types';

interface UseFolderInteractionsOptions {
  rootRef: React.RefObject<HTMLDivElement | null>;
  filesRef: React.RefObject<HTMLDivElement | null>;
  hitRef: React.RefObject<HTMLElement | null>;
  keyRef: React.RefObject<HTMLButtonElement | null>;
  menuRef: React.RefObject<HTMLDivElement | null>;
  openMode: GlassFolderOpenMode;
  open: boolean;
  setOpen: (next: boolean) => void;
  onHoverOpenChange: (next: boolean) => void;
  menuOpen: boolean;
  setMenuOpen: (next: boolean) => void;
  appear: boolean;
  appearDelay: number;
}

/**
 * Encapsulates pointer spring physics, IntersectionObserver entrance reveal,
 * responsive container width tracking, hover-mode fan tracking, `inert` management,
 * and Escape/outside-pointer dismissal for `GlassFolder`.
 */
export function useFolderInteractions({
  rootRef,
  filesRef,
  hitRef,
  keyRef,
  menuRef,
  openMode,
  open,
  setOpen,
  onHoverOpenChange,
  menuOpen,
  setMenuOpen,
  appear,
  appearDelay,
}: UseFolderInteractionsOptions): number | null {
  const [containerMaxWidth, setContainerMaxWidth] = React.useState<number | null>(null);

  React.useEffect(() => {
    const parent = rootRef.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      const measured = entry?.contentRect.width ?? parent.clientWidth;
      if (measured > 0) {
        setContainerMaxWidth(measured);
      }
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, [rootRef]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!appear || typeof IntersectionObserver === 'undefined') {
      el.setAttribute('data-entered', 'true');
      return;
    }
    let timerId = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        timerId = window.setTimeout(() => {
          el.setAttribute('data-entered', 'true');
        }, appearDelay);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timerId);
    };
  }, [rootRef, appear, appearDelay]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    let vx = 0;
    let vy = 0;

    const stiffness = 0.085;
    const damping = 0.78;

    const tick = () => {
      vx = (vx + (tx - px) * stiffness) * damping;
      vy = (vy + (ty - py) * stiffness) * damping;
      px += vx;
      py += vy;

      el.style.setProperty('--gf-px', px.toFixed(4));
      el.style.setProperty('--gf-py', py.toFixed(4));

      const moving =
        Math.abs(tx - px) > 0.0005 ||
        Math.abs(ty - py) > 0.0005 ||
        Math.abs(vx) > 0.0005 ||
        Math.abs(vy) > 0.0005;

      if (moving) {
        raf = requestAnimationFrame(tick);
      } else {
        px = tx;
        py = ty;
        vx = 0;
        vy = 0;
        el.style.setProperty('--gf-px', px.toFixed(4));
        el.style.setProperty('--gf-py', py.toFixed(4));
        raf = 0;
      }
    };

    const start = () => {
      if (!raf && typeof requestAnimationFrame === 'function') {
        raf = requestAnimationFrame(tick);
      }
    };

    const enter = () => {
      if (openMode === 'hover') {
        onHoverOpenChange(true);
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      start();
    };
    const leave = () => {
      tx = 0;
      ty = 0;
      start();
      if (openMode === 'hover') {
        onHoverOpenChange(false);
      }
    };
    const focusIn = () => {
      if (openMode === 'hover') {
        onHoverOpenChange(true);
      }
    };
    const focusOut = (e: FocusEvent) => {
      if (openMode === 'hover' && !el.contains(e.relatedTarget as Node | null)) {
        onHoverOpenChange(false);
      }
    };

    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focusin', focusIn);
    el.addEventListener('focusout', focusOut);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('focusin', focusIn);
      el.removeEventListener('focusout', focusOut);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [rootRef, openMode, onHoverOpenChange]);

  React.useEffect(() => {
    filesRef.current?.toggleAttribute('inert', openMode === 'click' ? !open : false);
  }, [filesRef, open, openMode]);

  React.useEffect(() => {
    menuRef.current?.toggleAttribute('inert', !menuOpen);
  }, [menuRef, menuOpen]);

  React.useEffect(() => {
    if (!open && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) {
        setMenuOpen(false);
        keyRef.current?.focus();
      } else {
        setOpen(false);
        onHoverOpenChange(false);
        hitRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const targetNode = e.target as Node;
      if (menuOpen && !menuRef.current?.contains(targetNode) && !keyRef.current?.contains(targetNode)) {
        setMenuOpen(false);
      }
      if (open && !menuOpen && !rootRef.current?.contains(targetNode)) {
        setOpen(false);
        onHoverOpenChange(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [rootRef, hitRef, keyRef, menuRef, open, menuOpen, setOpen, setMenuOpen, onHoverOpenChange]);

  React.useEffect(() => {
    if (menuOpen) {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    }
  }, [menuRef, menuOpen]);

  return containerMaxWidth;
}
