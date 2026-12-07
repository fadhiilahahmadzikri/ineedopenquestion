import type { ReactNode } from 'react';

export function RespondentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#060911] text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[55dvh] bg-[radial-gradient(ellipse_75%_65%_at_50%_100%,rgba(37,99,235,0.28),transparent_72%)]"
      />
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-4">
        {children}
      </div>
    </div>
  );
}
