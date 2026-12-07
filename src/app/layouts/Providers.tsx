'use client';

import type { ReactNode } from 'react';
import { QueryProvider } from './QueryProvider';
import { ToasterProvider } from './ToasterProvider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      {children}
      <ToasterProvider />
    </QueryProvider>
  );
}
