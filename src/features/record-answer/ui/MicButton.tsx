'use client';

import { MicIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

interface MicButtonProps {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

export function MicButton({ label, disabled, onClick }: MicButtonProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={cn(
          'relative flex size-20 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-transform active:scale-95',
          'shadow-[0_0_44px_var(--glow)] hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
          'disabled:pointer-events-none disabled:opacity-50',
        )}
      >
        <MicIcon className="size-7" aria-hidden="true" />
      </button>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
