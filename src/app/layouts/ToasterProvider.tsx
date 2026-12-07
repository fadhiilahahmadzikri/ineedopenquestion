'use client';

import { Toaster } from '@/shared/ui/sonner';

export function ToasterProvider() {
  return <Toaster position="top-center" theme="dark" visibleToasts={2} offset={{ top: 60 }} gap={8} />;
}
