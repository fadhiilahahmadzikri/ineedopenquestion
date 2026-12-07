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
    <div className="flex flex-col items-center gap-3 pb-4">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={cn(
          'relative flex size-20 items-center justify-center rounded-full border border-white/15 bg-[#121826]/90 text-white transition-transform active:scale-95',
          'ring-1 ring-blue-500/35 shadow-[0_0_48px_rgba(37,99,235,0.42)] hover:border-blue-400/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
          'disabled:pointer-events-none disabled:opacity-50',
        )}
      >
        <MicIcon className="size-7" aria-hidden="true" />
      </button>
    </div>
  );
}
