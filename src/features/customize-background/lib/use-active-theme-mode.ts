'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import type { DitherThemeMode } from '../model/types';

function readDomThemeMode(resolvedTheme: string | undefined): DitherThemeMode {
  if (resolvedTheme === 'light' || resolvedTheme === 'dark') {
    return resolvedTheme;
  }
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  }
  return 'dark';
}

/**
 * Resolves the active `dark` or `light` theme mode synchronously from `next-themes`
 * and `<html class>` mutations so canvas OKLCH tokens match the active shell.
 */
export function useActiveDitherThemeMode(): DitherThemeMode {
  const { resolvedTheme } = useTheme();
  const [domDark, setDomDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true,
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setDomDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  if (resolvedTheme === 'light' || resolvedTheme === 'dark') {
    return resolvedTheme;
  }
  return domDark ? 'dark' : readDomThemeMode(resolvedTheme);
}
