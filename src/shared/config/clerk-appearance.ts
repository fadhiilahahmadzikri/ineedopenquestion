import type { ComponentProps } from 'react';
import type { ClerkProvider } from '@clerk/nextjs';

export const CLERK_DARK_APPEARANCE: ComponentProps<typeof ClerkProvider>['appearance'] = {
  variables: {
    colorPrimary: '#fafafa',
    colorPrimaryForeground: '#09090b',
    colorBackground: '#12151f',
    colorInput: '#181c29',
    colorInputForeground: '#fafafa',
    colorForeground: '#fafafa',
    colorNeutral: '#ffffff',
    colorMutedForeground: '#a1a1aa',
    colorMuted: '#1c202e',
    colorDanger: '#ef4444',
    borderRadius: '0.625rem',
  },
  elements: {
    card: 'border border-border bg-card shadow-xl',
    socialButtonsBlockButton: {
      borderColor: 'rgba(255, 255, 255, 0.16)',
      backgroundColor: 'rgba(255, 255, 255, 0.04)',
      color: '#fafafa',
    },
    socialButtonsBlockButtonText: {
      color: '#fafafa',
    },
    organizationSwitcherTrigger:
      'w-full justify-between rounded-md border border-sidebar-border bg-sidebar-accent/40 px-2.5 py-2 text-xs text-sidebar-foreground hover:bg-sidebar-accent',
  },
};
