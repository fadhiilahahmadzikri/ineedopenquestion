'use client';

import { Suspense, type ReactNode } from 'react';
import { NavigationProgressBar } from '@/shared/ui/navigation-progress-bar';
import { QueryProvider } from './QueryProvider';
import { ToasterProvider } from './ToasterProvider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <Suspense fallback={null}>
        <NavigationProgressBar />
      </Suspense>
      {children}
      <ToasterProvider />
    </QueryProvider>
  );
}
