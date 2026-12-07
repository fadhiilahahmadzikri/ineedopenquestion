import type { ReactNode } from 'react';

export function RespondentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-4">{children}</div>
  );
}
