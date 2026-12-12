'use client';

import { createContext, useContext, type RefObject } from 'react';

export type ModalPortalContainerRef = RefObject<HTMLDivElement | null>;

const ActiveModalPortalContext = createContext<ModalPortalContainerRef | null>(null);

export const ActiveModalPortalProvider = ActiveModalPortalContext.Provider;

/**
 * Exposes the active modal Dialog/Drawer portal container ref so non-blocking
 * stacked Toppers stay inside Base UI's portal tree without triggering modal inertness.
 */
export function useActiveModalPortalContainer(): ModalPortalContainerRef | null {
  return useContext(ActiveModalPortalContext);
}
