import type { ReactNode } from 'react';
import { FluidAmbientWave } from '@/shared/ui/fluid-ambient-wave';

export function RespondentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#060911] text-foreground">
      <FluidAmbientWave />
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-4">
        {children}
      </div>
    </div>
  );
}
