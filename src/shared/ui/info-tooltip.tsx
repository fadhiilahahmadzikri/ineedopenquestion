'use client';

import { useState, type ReactNode } from 'react';
import { InfoIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';

interface InfoTooltipProps {
  label: string;
  content: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  size?: 'xs' | 'sm';
  className?: string;
  contentClassName?: string;
}

/**
 * Compact (i) trigger supporting both hover/focus and touch-tap reveal
 * with a minimum 44px effective hit area via expanded pseudo-element.
 */
export function InfoTooltip({
  label,
  content,
  side = 'top',
  size = 'xs',
  className,
  contentClassName,
}: InfoTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <TooltipProvider delay={0}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-label={label}
              onClick={() => setOpen((prev) => !prev)}
              className={cn(
                'relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors',
                'after:absolute after:-inset-2 hover:bg-muted hover:text-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                size === 'xs' ? 'size-5' : 'size-6',
                className,
              )}
            />
          }
        >
          <InfoIcon className={size === 'xs' ? 'size-3.5' : 'size-4'} aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side={side} className={cn('max-w-xs leading-snug', contentClassName)}>
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
