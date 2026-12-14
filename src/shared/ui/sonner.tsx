'use client';

import type { CSSProperties } from 'react';
import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from 'lucide-react';

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'dark' } = useTheme();
  const resolvedTheme = (theme === 'system' ? 'dark' : theme) as ToasterProps['theme'];

  return (
    <Sonner
      theme={resolvedTheme}
      className="toaster group z-[90]"
      icons={{
        success: <CircleCheckIcon className="size-4 text-emerald-400" />,
        info: <InfoIcon className="size-4 text-[#7D8EFF]" />,
        warning: <TriangleAlertIcon className="size-4 text-amber-300" />,
        error: <OctagonXIcon className="size-4 text-rose-400" />,
        loading: <Loader2Icon className="size-4 animate-spin text-white/80" />,
      }}
      style={
        {
          '--normal-bg': 'rgba(25, 26, 30, 0.92)',
          '--normal-text': '#ECEEF3',
          '--normal-border': 'rgba(255, 255, 255, 0.12)',
          '--border-radius': '16px',
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            'cn-toast backdrop-blur-md shadow-[0_14px_32px_-12px_rgba(0,0,0,0.75)] text-[13px] font-medium leading-snug',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
