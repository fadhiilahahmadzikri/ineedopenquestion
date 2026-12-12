'use client';

import type { ReactNode } from 'react';
import { BuilderDestinationsProvider } from './BuilderDestinationsContext';
import { BuilderMediaCaptureProvider } from './BuilderMediaCaptureContext';
import type { SelectableWebhookDestination } from './InterviewDestinationsSection';

export function BuilderSessionProviders({
  destinations,
  children,
}: {
  destinations: readonly SelectableWebhookDestination[];
  children: ReactNode;
}) {
  return (
    <BuilderDestinationsProvider destinations={destinations}>
      <BuilderMediaCaptureProvider>{children}</BuilderMediaCaptureProvider>
    </BuilderDestinationsProvider>
  );
}
